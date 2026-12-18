import { z } from "zod";
import {
  categories,
  description,
  kinds,
  ofType,
  starter,
  type Row,
} from "../lib/model.ts";
import { getChatGPTUser } from "../app/chatgpt-auth.ts";

const month = z.string().regex(/^(20\d\d|2100)-(0[1-9]|1[0-2])$/);
const date = z
  .string()
  .date()
  .refine((s) => month.safeParse(s.slice(0, 7)).success);
const cents = z.number().int().min(0).max(9_999_999_999);
const name = z.string().trim().min(1).max(42);
const cat = z.string().max(60);
const object = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("entry"),
      kind: z.enum(kinds),
      cents: cents.positive(),
      date,
      category: cat,
      note: z.string().trim().max(120),
      deleted: z.boolean(),
    })
    .strict(),
  z
    .object({ type: z.literal("plan"), month, limit: cents, reserve: cents })
    .strict(),
  z
    .object({
      type: z.literal("goal"),
      month,
      name,
      category: cat,
      target: cents.positive(),
      allocated: cents,
    })
    .strict(),
  z
    .object({
      type: z.literal("profile"),
      name: z.string().trim().max(36),
      sound: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("category"),
      name,
      parent: cat,
      icon: z.enum([
        "food",
        "dining",
        "groceries",
        "ride",
        "home",
        "shop",
        "bills",
        "fun",
        "health",
        "other",
        "travel",
        "coffee",
        "pets",
        "gift",
      ]),
      hidden: z.boolean(),
    })
    .strict(),
]);
const change = z
  .object({
    id: z.string().min(1).max(60),
    version: z.string().uuid().nullable(),
    body: object.nullable(),
  })
  .strict();
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const respond = (value: unknown, status = 200) =>
  Response.json(value, { status, headers });
const error = (message: string, status = 400) => respond({ message }, status);
const conflict = () =>
  error("Your wallet changed. Refresh before trying again.", 409);

async function accountTag(id: string) {
  // Bind open forms to their original account across sign-out and tab changes.
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("wallie/account/" + id),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function csv(rows: Row[], m: string) {
  const cats = categories(rows);
  const quote = (s: string) =>
    '"' +
    (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : "") +
    s.replaceAll('"', '""') +
    '"';
  const lines = ofType(rows, "entry")
    .filter((r) => !r.body.deleted && r.body.date.startsWith(m))
    .map(({ body: e }) =>
      [
        e.date,
        e.kind,
        quote(description(e, cats)),
        quote(e.note),
        (e.cents / 100).toFixed(2),
      ].join(","),
    );
  return new Response(
    ["Date,Type,Category,Note,Amount SGD", ...lines].join("\r\n"),
    {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="Wallie-' + m + '.csv"',
      },
    },
  );
}
export async function handle(req: Request, db: D1Database) {
  const user = getChatGPTUser(req);
  if (!user) return error("Sign in with ChatGPT to open your wallet.", 401);
  const url = new URL(req.url);
  if (
    req.headers.get("sec-fetch-site") &&
    req.headers.get("sec-fetch-site") !== "same-origin"
  )
    return error("Open Wallie directly.", 403);
  if (!["GET", "POST"].includes(req.method))
    return error("Method unavailable.", 405);
  const session = await accountTag(user);
  const tag = req.headers.get("x-wallie-session");
  const exporting = url.search.length > 0;
  if ((tag || req.method === "POST" || exporting) && tag !== session)
    return error("Your account changed. Reopen Wallie.", 403);
  if (
    req.method === "POST" &&
    (req.headers.get("origin") !== url.origin ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json")
  )
    return error("Request blocked.", 403);
  const m = url.searchParams.get("export");
  if (
    exporting &&
    (req.method !== "GET" ||
      url.searchParams.size !== 1 ||
      !month.safeParse(m).success)
  )
    return error("Invalid export.");
  try {
    const result = await db
      .prepare(
        "SELECT id,version,body FROM records WHERE principal=? ORDER BY rowid DESC",
      )
      .bind(user)
      .all<{ id: string; version: string; body: string }>();
    const rows: Row[] = result.results.map((r) => ({
      ...r,
      body: JSON.parse(r.body),
    }));
    if (req.method === "GET")
      return m ? csv(rows, m) : respond({ session, rows });
    if (Number(req.headers.get("content-length")) > 4096)
      return error("Request too large.", 413);
    const raw = await req.text();
    if (raw.length > 4096) return error("Request too large.", 413);
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      return error("Invalid JSON.");
    }
    const parsed = change.safeParse(value);
    if (!parsed.success) return error("Check your details and try again.");
    const { id, version, body } = parsed.data;
    const old = rows.find((r) => r.id === id);
    if ((old?.version ?? null) !== version) return conflict();
    if (body === null) {
      if (!old || !version) return conflict();
      if (
        old.body.type === "category" ||
        (old.body.type === "entry" && !old.body.deleted)
      )
        return error("Archive it first.");
      const result = await db
        .prepare("DELETE FROM records WHERE principal=? AND id=? AND version=?")
        .bind(user, id, version)
        .run();
      return result.meta.changes === 1 ? respond({ removed: id }) : conflict();
    }
    const keyOK =
      body.type === "profile"
        ? id === "profile"
        : body.type === "plan"
          ? id === "plan:" + body.month
          : (body.type === "category" && starter.some((r) => r.id === id)) ||
            (id.startsWith(body.type + ":") &&
              z.string().uuid().safeParse(id.split(":")[1]).success &&
              id.split(":").length === 2);
    if (!keyOK || (old && old.body.type !== body.type))
      return error("Invalid record.");
    const cats = categories(rows);
    if (
      body.type === "entry" &&
      (body.kind === "Expense"
        ? !cats.some((c) => c.id === body.category)
        : !!body.category)
    )
      return error("Select a category.");
    if (
      body.type === "goal" &&
      body.category &&
      (!cats.some((c) => c.id === body.category) || body.allocated)
    )
      return error("Invalid category goal.");
    if (body.type === "category") {
      if (
        body.parent &&
        (body.parent === id ||
          !cats.some((c) => c.id === body.parent && !c.body.parent) ||
          cats.some((c) => c.body.parent === id))
      )
        return error("Choose a top-level category.");
      if (
        !body.hidden &&
        cats.some(
          (c) =>
            c.id !== id &&
            !c.body.hidden &&
            c.body.parent === body.parent &&
            c.body.name.toLowerCase() === body.name.toLowerCase(),
        )
      )
        return error("That name is already in use.");
    }
    const next = crypto.randomUUID(),
      json = JSON.stringify(body);
    const stmt = version
      ? db
          .prepare(
            "UPDATE records SET version=?, body=? WHERE principal=? AND id=? AND version=?",
          )
          .bind(next, json, user, id, version)
      : db
          .prepare(
            "INSERT INTO records (principal,id,version,body) VALUES (?,?,?,?) ON CONFLICT (principal,id) DO NOTHING",
          )
          .bind(user, id, next, json);
    const saved = await stmt.run();
    return saved.meta.changes === 1
      ? respond({ id, body, version: next })
      : conflict();
  } catch {
    return error(
      "Couldn’t reach your wallet. Check your connection and try again.",
      503,
    );
  }
}

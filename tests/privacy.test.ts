import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { Miniflare } from "miniflare";
import type { Change, Row, Wallet } from "../lib/model.ts";

test("release Worker + fresh D1, dispatch boundary simulated with two synthetic principals", async (t) => {
  const mf = new Miniflare({
    modulesRoot: "dist/server",
    modules: [
      "index.js",
      ...readdirSync("dist/server", {
        recursive: true,
        encoding: "utf8",
      }).filter((f) => f !== "index.js" && f.endsWith(".js")),
    ].map((f) => ({ type: "ESModule", path: "dist/server/" + f })),
    compatibilityFlags: ["nodejs_compat"],
    compatibilityDate: "2026-05-01",
    d1Databases: ["DB"],
  });
  t.after(async () => await mf.dispose());
  const db = await mf.getD1Database("DB");
  for (const f of readdirSync("dist/drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    for (const sql of readFileSync("dist/drizzle/" + f, "utf8").split(
      "--> statement-breakpoint",
    ))
      await db.prepare(sql).run();
  }
  const site = "https://wallie.example";
  await t.test(
    "actual / Worker HTML references packaged assets and contains no finances or fixtures",
    async () => {
      const root = await mf.dispatchFetch(site + "/");
      const html = await root.text();
      assert.equal(root.status, 200);
      assert.match(html, /Opening your wallet/);
      assert.doesNotMatch(
        html,
        /Iced kopi|Kyoto trip|synthetic-owner|Money in/,
      );
      assert.deepEqual(
        readFileSync("dist/client/harbour.png"),
        readFileSync("public/harbour.png"),
      );
      const assets = [
        ...html.matchAll(/(?:href|src)="(\/_next\/[^"]+\.(?:js|css))"/g),
      ];
      assert.ok(assets.length >= 2);
      for (const [, path] of assets)
        assert.ok(existsSync("dist/client" + path), path);
    },
  );
  const api = (
    actor: string,
    tag = "",
    body?: unknown,
    path = "",
    extra: Record<string, string> = {},
  ) =>
    mf.dispatchFetch(site + "/api/wallet" + path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(actor
          ? {
              "oai-authenticated-user-id": actor,
              "oai-authenticated-user-email": "same@synthetic.invalid",
            }
          : {}),
        ...(tag ? { "x-wallie-session": tag } : {}),
        origin: site,
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const load = async (actor: string) => {
    const res = await api(actor);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control")!, /no-store/);
    return (await res.json()) as Wallet;
  };
  const a = "synthetic-owner",
    b = "synthetic-viewer";
  const { session: A, rows } = await load(a),
    { session: B } = await load(b);
  assert.deepEqual(rows, []);
  assert.notEqual(A, B);
  const put = async (actor: string, session: string, data: Change) => {
    const res = await api(actor, session, data);
    assert.equal(res.status, 200);
    return (await res.json()) as Row;
  };
  const entry = (note: string): Change => ({
    id: "entry:" + crypto.randomUUID(),
    version: null,
    body: {
      type: "entry",
      kind: "Expense",
      category: "food",
      note,
      date: "2026-06-04",
      cents: 1300,
      deleted: false,
    },
  });
  const mine = entry("owner-synthetic"),
    theirs = entry("viewer-synthetic");
  await t.test(
    "anonymous, missing ID, missing email, forged role and email-only requests disclose nothing",
    async () => {
      for (const req of [
        api(""),
        api("", A, mine),
        api("", A, undefined, "?export=2026-06"),
        api("", A, undefined, "", {
          "oai-authenticated-user-email": "x@invalid",
          "x-owner": "true",
        }),
        api("", A, undefined, "", { "oai-authenticated-user-id": a }),
      ]) {
        const r = await req;
        assert.equal(r.status, 401);
        assert.ok(!(await r.text()).includes("rows"));
      }
    },
  );
  const x = await put(a, A, mine),
    y = await put(b, B, theirs);
  await t.test(
    "lists, counts, private search inputs and CSV scoped both ways even with matching email",
    async () => {
      for (const [who, tag, own, other] of [
        [a, A, x, y],
        [b, B, y, x],
      ] as const) {
        const ledger = await load(who);
        assert.deepEqual(ledger.rows, [own]);
        const exportRes = await api(who, tag, undefined, "?export=2026-06");
        assert.equal(exportRes.status, 200);
        const csv = await exportRes.text();
        assert.ok(csv.includes((own.body as any).note));
        assert.ok(!csv.includes((other.body as any).note));
        for (const q of [
          "?owner=other",
          "?export=2026-06&user=other",
          "?search=other",
          "?count=all",
          "?id=" + other.id,
        ]) {
          assert.equal((await api(who, tag, undefined, q)).status, 400);
        }
      }
    },
  );
  await t.test(
    "owner and friend cannot edit, delete or infer the other's row, even with its correct key and version",
    async () => {
      for (const [who, tag, other] of [
        [a, A, y],
        [b, B, x],
      ] as const) {
        for (const body of [null, { ...other.body, deleted: true }]) {
          const real = await api(who, tag, { ...other, body });
          const absent = await api(who, tag, {
            ...other,
            id: entry("").id,
            body,
          });
          assert.equal(real.status, 409);
          assert.equal(absent.status, 409);
          assert.equal(await real.text(), await absent.text());
        }
      }
      assert.deepEqual((await load(a)).rows, [x]);
      assert.deepEqual((await load(b)).rows, [y]);
    },
  );
  await t.test(
    "explicit ownership, cross-origin writes, switched accounts, nested fields and replay fail closed",
    async () => {
      for (const mutation of [
        { ...mine, owner: b },
        { ...mine, body: { ...mine.body, principal: b } },
        { ...mine, body: { ...mine.body, cents: -2 } },
      ])
        assert.equal((await api(a, A, mutation)).status, 400);
      assert.equal((await api(b, A, mine)).status, 403);
      assert.equal((await api(a, B, undefined, "?export=2026-06")).status, 403);
      assert.equal(
        (await api(a, A, mine, "", { origin: "https://foreign.example" }))
          .status,
        403,
      );
      assert.equal((await api(a, A, mine)).status, 409);
    },
  );
  await t.test(
    "same local keys are independent for entries, profiles, targets, categories and goals",
    async () => {
      const colliding = await put(a, A, { ...entry("separate"), id: y.id });
      assert.deepEqual((await load(b)).rows, [y]);
      const changes: Change[] = [
        {
          id: "profile",
          version: null,
          body: { type: "profile", sound: true, name: "Owner" },
        },
        {
          id: "plan:2026-06",
          version: null,
          body: { type: "plan", month: "2026-06", limit: 40000, reserve: 5000 },
        },
        {
          id: "goal:" + crypto.randomUUID(),
          version: null,
          body: {
            type: "goal",
            month: "2026-06",
            name: "Fund",
            category: "",
            target: 1500,
            allocated: 800,
          },
        },
        {
          id: "food",
          version: null,
          body: {
            type: "category",
            name: "Treats",
            icon: "food",
            hidden: false,
            parent: "",
          },
        },
      ];
      for (const change of changes) {
        const before = (await load(b)).rows;
        const row = await put(a, A, change);
        assert.equal((await api(b, B, { ...row, body: null })).status, 409);
        assert.deepEqual((await load(b)).rows, before);
        const other = await put(b, B, change);
        assert.notEqual(row.version, other.version);
        assert.equal((await api(a, A, other)).status, 409);
      }
      assert.equal((await api(a, A, { ...y, body: null })).status, 409);
      const trash = await put(a, A, {
        ...colliding,
        body: { ...colliding.body, deleted: true } as any,
      });
      assert.equal((await api(a, A, { ...trash, body: null })).status, 200);
      assert.ok((await load(b)).rows.some((r) => r.version === y.version));
    },
  );
  await t.test(
    "concurrent edit has one winner and exports neutralize spreadsheet formulae",
    async () => {
      const data = { ...x, body: { ...x.body, note: "=1+2" } };
      const pair = await Promise.all([api(a, A, data), api(a, A, data)]);
      assert.deepEqual(pair.map((r) => r.status).sort(), [200, 409]);
      assert.match(
        await (await api(a, A, undefined, "?export=2026-06")).text(),
        /"'=1\+2"/,
      );
    },
  );
});

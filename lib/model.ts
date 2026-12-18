export const kinds = ["Expense", "Income", "Payout", "Interest"] as const;
export type Kind = (typeof kinds)[number];
export interface Entry {
  type: "entry";
  kind: Kind;
  cents: number;
  date: string;
  category: string;
  note: string;
  deleted: boolean;
}
export interface Category {
  type: "category";
  name: string;
  parent: string;
  icon: string;
  hidden: boolean;
}
export interface Plan {
  type: "plan";
  month: string;
  limit: number;
  reserve: number;
}
export interface Goal {
  type: "goal";
  month: string;
  name: string;
  category: string;
  target: number;
  allocated: number;
}
export interface Profile {
  type: "profile";
  name: string;
  sound: boolean;
}
export type Item = Entry | Category | Plan | Goal | Profile;
export type Row<T extends Item = Item> = {
  id: string;
  version: string;
  body: T;
};
export type Change = { id: string; version: string | null; body: Item | null };
export type Wallet = { session: string; rows: Row[] };
export const newKey = (type: Item["type"]) => type + ":" + crypto.randomUUID();
export const money = (cents: number) =>
  new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency: "SGD",
    currencyDisplay: "narrowSymbol",
  }).format(cents / 100);
export function amount(text: string, optional = false) {
  const s = text.trim();
  if (!s && optional) return 0;
  if (!/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s))
    throw Error("Use up to 8 digits and 2 decimal places.");
  const [whole, part = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  if (!cents && !optional) throw Error("Enter an amount above zero.");
  return cents;
}
export const inputValue = (n: number) => (n ? (n / 100).toFixed(2) : "");
export const dateSG = (now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Singapore" }).format(now);
export const monthName = (m: string, short = false) =>
  new Date(m + "-01T12:00:00Z").toLocaleDateString("en-GB", {
    month: short ? "short" : "long",
    year: "numeric",
    timeZone: "UTC",
  });
export const dayName = (d: string) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const shift = (m: string, n: number) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1))
    .toISOString()
    .slice(0, 7);
export const days = (m: string) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
export const add = (rows: Row<Entry>[]) =>
  rows.reduce((n, r) => n + r.body.cents, 0);
export function summary(rows: Row<Entry>[], plan: Plan, today: string) {
  const entries = rows.filter(
    (r) => r.body.date.startsWith(plan.month) && !r.body.deleted,
  );
  const spent = add(entries.filter((r) => r.body.kind === "Expense"));
  const income = add(entries) - spent;
  const saved = income - spent;
  const spendable = Math.min(income - plan.reserve, plan.limit || Infinity);
  const left = spendable - spent;
  const now = today.slice(0, 7);
  const remaining =
    plan.month < now
      ? 0
      : days(plan.month) -
        (plan.month === now ? Number(today.slice(-2)) - 1 : 0);
  return {
    entries,
    spent,
    income,
    saved,
    left,
    spendable,
    remaining,
    daily: remaining ? Math.floor(Math.max(left, 0) / remaining) : 0,
  };
}
export function ofType<T extends Item["type"]>(rows: Row[], type: T) {
  return rows.filter((r) => r.body.type === type) as Row<
    Extract<Item, { type: T }>
  >[];
}
export const starter: Row<Category>[] = [
  ["food", "Food", "food"],
  ["dining", "Eating out", "dining", "food"],
  ["groceries", "Groceries", "groceries", "food"],
  ["ride", "Transport", "ride"],
  ["home", "Home", "home"],
  ["shop", "Shopping", "shop"],
  ["bills", "Bills", "bills"],
  ["fun", "Little joys", "fun"],
  ["health", "Health", "health"],
  ["other", "Other", "other"],
].map(([id, name, icon, parent = ""]) => ({
  id,
  version: "",
  body: { type: "category", name, parent, icon, hidden: false },
}));
export function categories(rows: Row[]) {
  const edits = ofType(rows, "category");
  return [
    ...starter.filter((a) => !edits.some((b) => a.id === b.id)),
    ...edits,
  ];
}
export const label = (cats: Row<Category>[], id: string) =>
  cats.find((c) => c.id === id)?.body.name || "Other";
export const belongs = (cats: Row<Category>[], id: string, parent: string) =>
  id === parent || cats.some((c) => c.id === id && c.body.parent === parent);
export const description = (e: Entry, cats: Row<Category>[]) =>
  e.kind === "Expense"
    ? label(cats, e.category)
    : e.kind === "Payout"
      ? "Investment payout"
      : e.kind === "Interest"
        ? "Bank interest"
        : "Income";

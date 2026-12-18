// Preview-only state for exercising the real UI without a visitor session or server access.
import { type Store } from "../app/client";
import { dateSG, shift, type Entry, type Row, type Item } from "../lib/model";
export const today = dateSG(),
  current = today.slice(0, 7);
export function sample() {
  const day = Number(today.slice(-2)),
    rows: Row[] = [];
  function push(body: Item, id = body.type + ":" + crypto.randomUUID()) {
    rows.push({ id, body, version: crypto.randomUUID() });
  }
  function entry(
    ago: number,
    note: string,
    cents: number,
    cat: string,
    kind: Entry["kind"] = "Expense",
    deleted = false,
  ) {
    push({
      type: "entry",
      kind,
      date: current + "-" + String(Math.max(1, day - ago)).padStart(2, "0"),
      note,
      cents,
      category: cat,
      deleted,
    });
  }
  entry(0, "Iced kopi", 350, "dining");
  entry(0, "Train top-up", 2000, "ride");
  entry(1, "Weekend market", 4620, "groceries");
  entry(1, "Savings interest", 1850, "", "Interest");
  entry(2, "Hawker dinner", 1450, "dining");
  entry(2, "Mobile plan", 2800, "bills");
  entry(3, "Running shoes", 12600, "shop");
  entry(4, "Dividend", 11500, "", "Payout");
  entry(5, "Lunch with Mei", 5780, "dining");
  entry(6, "Groceries", 6980, "groceries");
  entry(7, "Rent", 92000, "home");
  entry(9, "Cinema", 1920, "fun");
  entry(10, "Commuter pass", 11200, "ride");
  entry(11, "Payday", 460000, "", "Income");
  entry(2, "Notebook", 800, "shop", "Expense", true);
  push(
    { type: "plan", month: current, limit: 265000, reserve: 180000 },
    "plan:" + current,
  );
  push({
    type: "goal",
    name: "Kyoto trip",
    month: current,
    category: "",
    target: 160000,
    allocated: 94000,
  });
  push({
    type: "goal",
    name: "Dining out",
    month: current,
    category: "dining",
    target: 22000,
    allocated: 0,
  });
  for (let i = 1; i <= 11; i++) {
    const m = shift(current, -i);
    for (const [n, c, cat, d] of [
      ["Payday", 430000 + (i % 3) * 15500, "", 2],
      ["Rent", 92000, "home", 3],
      ["Train pass", 11200, "ride", 8],
      ["Groceries", 34500 + i * 150, "groceries", 13],
      ["Home repairs", 13000 + (i % 3) * 12500, "home", 17],
      ["Weekend away", 25300 + (i % 4) * 15000, "fun", 22],
    ] as const)
      push({
        type: "entry",
        kind: cat ? "Expense" : "Income",
        date: m + "-" + String(d).padStart(2, "0"),
        note: n,
        cents: c,
        category: cat,
        deleted: false,
      });
  }
  return rows;
}

export function fixture(): Store {
  const state = document.body.hasAttribute("data-empty") ? [] : sample();
  return {
    load: async () => ({ session: "example", rows: [...state] }),
    save: async (_, c) => {
      const i = state.findIndex((r) => r.id === c.id);
      if (i >= 0) state.splice(i, 1);
      if (!c.body) return { removed: c.id };
      const r = { id: c.id, version: crypto.randomUUID(), body: c.body };
      state.unshift(r);
      return r;
    },
    download: async () => new Blob(["Synthetic preview only"]),
  };
}

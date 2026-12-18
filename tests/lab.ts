// Preview-only state for exercising the real UI without a visitor session or server access.
import { type Store } from "../app/client";
import { dateSG, type Entry, type Item, type Row } from "../lib/model";
export function fixture(): Store {
  const month = dateSG().slice(0, 7),
    today = Number(dateSG().slice(-2));
  const state: Row[] = [];
  const add = (body: Item, id: string = crypto.randomUUID()) =>
    state.push({ body, id, version: crypto.randomUUID() });
  if (!document.body.hasAttribute("data-empty")) {
    const examples: [string, Entry["kind"], number, string, number][] = [
      ["Matcha latte", "Expense", 650, "dining", 0],
      ["Train top-up", "Expense", 3000, "ride", 0],
      ["Fresh produce", "Expense", 4890, "groceries", 1],
      ["Savings interest", "Interest", 1820, "", 1],
      ["Cinema tickets", "Expense", 2600, "fun", 2],
      ["Phone plan", "Expense", 3000, "bills", 2],
      ["New running shoes", "Expense", 12800, "shop", 3],
      ["Rent", "Expense", 110000, "home", 5],
      ["Payday", "Income", 480000, "", 6],
    ];
    for (const [note, kind, cents, category, ago] of examples)
      add({
        type: "entry",
        date: month + "-" + String(Math.max(1, today - ago)).padStart(2, "0"),
        kind,
        cents,
        note,
        category,
        deleted: false,
      });
    add(
      { type: "plan", limit: 300000, reserve: 180000, month },
      "plan:" + month,
    );
    add({
      type: "goal",
      name: "Summer trip",
      category: "",
      month,
      target: 150000,
      allocated: 85000,
    });
  }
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

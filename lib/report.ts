import {
  categories,
  description,
  monthName,
  money,
  ofType,
  summary,
  type Row,
} from "./model.ts";

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function htmlReport(rows: Row[], month: string, today: string) {
  const cats = categories(rows);
  const plan = ofType(rows, "plan").find((r) => r.body.month === month)
    ?.body || { month, type: "plan" as const, limit: 0, reserve: 0 };
  const s = summary(ofType(rows, "entry"), plan, today);
  const table = s.entries
    .sort((a, b) => b.body.date.localeCompare(a.body.date))
    .map(
      ({ body: e }) =>
        "<tr>" +
        [
          e.date,
          e.kind,
          description(e, cats),
          e.note,
          (e.kind === "Expense" ? "−" : "+") + money(e.cents),
        ]
          .map((v) => "<td>" + escape(v) + "</td>")
          .join("") +
        "</tr>",
    )
    .join("");
  return [
    '<!doctype html><html lang="en"><meta charset="utf-8">',
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">",
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Wallie monthly report</title>',
    "<style>body{font:16px/1.45 system-ui;color:#173734;padding:3%;max-width:960px;margin:auto}section{overflow:auto}table{width:100%;border-collapse:collapse}td,th{padding:.7em;text-align:left;border-bottom:1px solid #ccd9d8;overflow-wrap:anywhere}td:last-child,td:first-child{white-space:nowrap}td:last-child,th:last-child{text-align:right}</style>",
    "<h1>Wallie · " +
      escape(monthName(month)) +
      "</h1><p>Singapore dollars · Income " +
      money(s.income) +
      " · Expenses " +
      money(s.spent) +
      " · Saved " +
      money(s.saved) +
      "</p>",
    "<section><table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Note</th><th>Amount</th></tr></thead><tbody>" +
      table +
      "</tbody></table></section></html>",
  ].join("");
}

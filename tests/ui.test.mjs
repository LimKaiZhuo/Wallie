import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { build } from "esbuild";
import { writeFileSync } from "node:fs";
import { getByRole, getByLabelText, findByRole } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
const code = (
  await build({
    entryPoints: ["tests/preview.tsx"],
    bundle: true,
    write: false,
    jsx: "automatic",
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  })
).outputFiles[0].text;
function record(doc, id) {
  if (process.env.RENDER_OUT)
    writeFileSync(
      process.env.RENDER_OUT + "/" + id + ".html",
      doc.getElementById("root").innerHTML,
    );
}
async function harness(t, empty = false) {
  const dom = new JSDOM(
    "<!doctype html><body" +
      (empty ? " data-empty" : "") +
      '><div id="root"></div></body>',
    {
      pretendToBeVisual: true,
      runScripts: "outside-only",
      url: "https://demo.invalid/",
    },
  );
  const w = dom.window,
    doc = w.document;
  t.after(() => w.close());
  const traces = [];
  let reduced = false;
  w.matchMedia = (q) => ({ matches: q.includes("reduced-motion") && reduced });
  w.HTMLElement.prototype.animate = function (keys, opts) {
    traces.push(opts);
    return { finished: Promise.resolve(), cancel() {} };
  };
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.scrollTo = () => {};
  w.eval(code);
  await findByRole(doc, "button", { name: "Add transaction" });
  const role = (name, root = doc) => getByRole(root, "button", { name });
  const user = userEvent.setup({ document: doc });
  const click = async (name, root) => user.click(role(name, root));
  return {
    dom,
    w,
    doc,
    role,
    click,
    user,
    traces,
    reduce: () => (reduced = true),
  };
}
test("component flow · resize, focus, validation, save once, category drill, editing, bin, restore, reduce motion", async (t) => {
  const { doc, w, role, click, user, traces, reduce } = await harness(t);
  record(doc, "home");
  await click("Add transaction");
  const dialog = getByRole(doc, "dialog");
  const input = getByLabelText(dialog, "Amount in SGD");
  assert.equal(doc.activeElement, input);
  await click("Save", dialog);
  assert.ok(getByRole(dialog, "alert"));
  await user.type(input, "15.80");
  await user.type(getByLabelText(dialog, "Note"), "Bakery");
  for (const width of [320, 390, 800, 1440]) {
    w.innerWidth = width;
    w.dispatchEvent(new w.Event("resize"));
    assert.equal(input.value, "15.80");
  }
  assert.equal(dialog.querySelector("[role=alert]"), null);
  record(doc, "editor");
  await click("Save", dialog);
  await findByRole(doc, "button", { name: /Bakery/ });
  assert.equal(doc.querySelectorAll(".justSaved").length, 1);
  assert.equal(doc.activeElement, role("Add transaction"));
  assert.deepEqual(
    traces.map((x) => x.direction),
    ["normal", "reverse"],
  );
  await click("Spending by category");
  record(doc, "detail");
  await click(/^Food .*spending/);
  assert.ok(role(/Bakery/));
  await new Promise((resolve) => w.requestAnimationFrame(resolve));
  assert.equal(doc.activeElement, doc.querySelector(".ledger"));
  await click(/Bakery/);
  await click("Move to bin");
  assert.equal(doc.activeElement, doc.querySelector(".confirm .light"));
  await click("Move to bin", doc.querySelector(".confirm"));
  assert.notEqual(doc.activeElement, doc.body);
  await click("Transactions");
  await click("Bin");
  await click(/Bakery/);
  await click("Restore");
  await findByRole(doc, "button", { name: /Bakery/ });
  assert.equal(getByRole(doc, "status").textContent, "Transaction saved");
  reduce();
  const count = traces.length;
  await click("Add transaction");
  await click("Cancel");
  assert.equal(traces.length, count);
});
test("first income, profile, sound preview setting, monthly targets and custom goals", async (t) => {
  const { doc, role, click, user } = await harness(t, true);
  record(doc, "empty");
  await click("Add income");
  const d = getByRole(doc, "dialog");
  await user.type(getByLabelText(d, "Amount in SGD"), "3000");
  record(doc, "income");
  await click("Save", d);
  await findByRole(doc, "button", { name: /Money in/ });
  assert.match(doc.querySelector(".balanceTop").textContent, /3,000.00/);
  await click("Set targets");
  await user.type(getByLabelText(doc, "Spending limit"), "1200");
  await user.type(getByLabelText(doc, "Savings target"), "400");
  await click("Save");
  assert.match(doc.querySelector(".balanceTop").textContent, /1,200.00/);
  await click("Settings");
  await click(/Create your profile/);
  assert.ok(role("Preview income sound").disabled);
  await user.click(getByRole(doc, "switch"));
  assert.ok(!role("Preview income sound").disabled);
  await click("Preview income sound");
  await user.type(getByLabelText(doc, "Display name"), "Jamie");
  await click("Save");
  await findByRole(doc, "button", { name: /sounds On/ });
  await click("Progress");
  await click("New goal");
  await user.type(getByLabelText(doc, "Goal name"), "Travel");
  await user.type(getByLabelText(doc, "Savings goal"), "950");
  await click("Save");
  await findByRole(doc, "button", { name: /Travel/ });
  record(doc, "progress");
});
test("year scale, selected category, draft discard and focus", async (t) => {
  const { doc, w, user, click, role } = await harness(t);
  await click("Progress");
  await click("Year");
  const bars = Array.from(doc.querySelectorAll(".barRow .track i"));
  assert.equal(bars.length, 24);
  assert.ok(bars.some((b) => b.style.width === "100%"));
  await click("Home");
  await click("Spending by category");
  await click(/^Food .*spending/);
  assert.ok(doc.querySelector('.fold [aria-pressed="true"]'));
  const row = role(/Matcha latte/);
  row.dispatchEvent(
    new w.MouseEvent("pointerdown", {
      bubbles: true,
      clientX: 280,
      clientY: 30,
    }),
  );
  await user.click(row);
  await user.type(getByLabelText(doc, "Note"), " draft");
  await click("Cancel");
  assert.ok(role("Discard changes"));
  await click("Discard changes");
  assert.ok(role(/Matcha latte/));
});

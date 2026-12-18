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
test("first-use paths · two actions for an expense, three for income, two for a correction", async (t) => {
  const { doc, w, role, click, user, traces, reduce } = await harness(t, true);
  record(doc, "empty");
  assert.equal(doc.querySelectorAll("nav, .entry, .meter").length, 0);
  assert.equal(doc.querySelectorAll("main button").length, 2);
  await click("Add transaction");
  const d = getByRole(doc, "dialog");
  const field = getByLabelText(d, "Amount in SGD");
  assert.equal(doc.activeElement, field);
  assert.equal(role("Expense", d).getAttribute("aria-pressed"), "true");
  assert.equal(getByLabelText(d, "Category").value, "other");
  await user.keyboard("14.50");
  record(doc, "editor");
  await click("Save", d);
  await findByRole(doc, "button", { name: /Expense.*14.50/ });
  assert.equal(doc.querySelectorAll(".entry").length, 1);
  assert.equal(doc.querySelector(".amount").textContent, "$14.50");
  assert.equal(doc.activeElement, role("Add transaction"));
  assert.deepEqual(
    traces.map((x) => x.direction),
    ["normal", "reverse"],
  );
  await click(/Expense.*14.50/);
  const edit = getByLabelText(doc, "Amount in SGD");
  assert.equal(doc.activeElement, edit);
  assert.equal(edit.selectionEnd - edit.selectionStart, 5);
  await user.keyboard("8.70");
  await click("Save");
  assert.equal(doc.querySelector(".amount").textContent, "$8.70");
  assert.equal(doc.querySelectorAll(".entry").length, 1);
  await click("Add transaction");
  await click("Income");
  assert.equal(doc.activeElement, getByLabelText(doc, "Amount in SGD"));
  await user.keyboard("1000");
  record(doc, "income");
  await click("Save");
  await findByRole(doc, "button", { name: /Income.*1,000.00/ });
  assert.equal(doc.querySelector(".amount").textContent, "$8.70");
  assert.equal(doc.querySelectorAll("dialog").length, 0);
  assert.match(doc.querySelector(".context").textContent, /1,000.00/);
  assert.ok(doc.querySelector(".arrive"));
  const before = traces.length;
  reduce();
  await click("Add transaction");
  await user.keyboard("1,25");
  for (const width of [320, 390, 800, 1280]) {
    w.innerWidth = width;
    w.dispatchEvent(new w.Event("resize"));
    assert.equal(getByLabelText(doc, "Amount in SGD").value, "1.25");
  }
  await user.keyboard("{Enter}");
  await findByRole(doc, "button", { name: /Expense.*1.25/ });
  assert.equal(doc.querySelector(".amount").textContent, "$9.95");
  assert.equal(traces.length, before);
});

test("recent row, optional details, validation, discard, deletion, recovery and older income kinds", async (t) => {
  const { doc, w, click, role, user } = await harness(t);
  record(doc, "home");
  assert.equal(doc.querySelectorAll(".entry").length, 6);
  await click(/Savings interest/);
  assert.equal(getByLabelText(doc, "Income type").value, "Interest");
  await user.keyboard("25");
  await click("Save");
  await findByRole(doc, "button", {
    name: /Savings interest.*Bank interest.*25.00/,
  });
  await click("Add transaction");
  await click("Save");
  assert.ok(getByRole(doc, "alert"));
  await new Promise((resolve) => w.requestAnimationFrame(resolve));
  await user.keyboard("6.80");
  assert.equal(doc.querySelector("[role=alert]"), null);
  await user.selectOptions(getByLabelText(doc, "Category"), "food");
  await user.type(getByLabelText(doc, "Note"), "Bakery");
  await click("Save");
  await click(/Bakery/);
  await user.type(getByLabelText(doc, "Note"), " draft");
  await click("Cancel");
  assert.ok(role("Discard changes"));
  await click("Discard changes");
  assert.doesNotMatch(doc.querySelector(".entries").textContent, /draft/);
  await click(/Bakery/);
  await click("Delete transaction");
  const confirm = doc.querySelector(".confirm");
  assert.equal(doc.activeElement, confirm.querySelector(".light"));
  await click("Keep editing", confirm);
  assert.equal(doc.activeElement, role("Delete transaction"));
  await click("Delete transaction");
  await click("Delete transaction", doc.querySelector(".confirm"));
  assert.notEqual(doc.activeElement, doc.body);
  await click("Settings");
  await click("Recently deleted");
  await click(/Bakery/);
  await click("Restore");
  assert.ok(role(/Bakery/));
  await click("See all");
  const list = getByRole(doc, "dialog");
  await user.type(getByLabelText(list, "Search transactions"), "payday");
  assert.equal(list.querySelectorAll(".entry").length, 1);
  await click("Back");
  assert.equal(doc.querySelectorAll("dialog").length, 0);
});
test("quiet tools · profile, optional sound, plans, goals, exports, month and back navigation", async (t) => {
  const { doc, role, click, user } = await harness(t);
  await click("Settings");
  record(doc, "settings");
  await click("Profile and sound");
  assert.equal(role("Preview income sound").disabled, true);
  await user.click(getByRole(doc, "switch"));
  assert.equal(role("Preview income sound").disabled, false);
  await click("Preview income sound");
  await user.type(getByLabelText(doc, "Display name"), "Jamie");
  await click("Save");
  await findByRole(doc, "button", { name: /Jamie/ });
  await click("Monthly plan");
  await click(/Monthly targets/);
  const limit = getByLabelText(doc, "Spending limit");
  await user.clear(limit);
  await user.type(limit, "1000");
  await click("Save");
  await click("New goal");
  await user.type(getByLabelText(doc, "Goal name"), "Trip");
  await user.type(getByLabelText(doc, "Savings goal"), "250");
  await click("Save");
  assert.ok(role(/Trip/));
  await click("Back");
  await click(/^Export/);
  assert.ok(role("Download CSV"));
  assert.ok(role("Download HTML"));
  assert.ok(role("Print or save PDF"));
  await click("Back");
  await click("Back");
  assert.equal(doc.querySelectorAll("dialog").length, 0);
  await click(/^Choose month/);
  await click("Previous year");
  await click("Jan");
  assert.equal(doc.querySelector(".amount").textContent, "$0.00");
  await click("This month");
  assert.ok(role(/Matcha latte/));
});
test("Escape keeps the draft and its focus, income subtype survives toggles, mobile sheet tracks the keyboard", async (t) => {
  const { w, doc, click, user, role } = await harness(t, true);
  const viewport = new w.EventTarget();
  Object.assign(viewport, { scale: 1, height: 780, offsetTop: 0 });
  Object.defineProperty(w, "visualViewport", { value: viewport });
  w.innerHeight = 780;
  await click("Add transaction");
  const d = getByRole(doc, "dialog");
  const field = getByLabelText(d, "Amount in SGD");
  const resize = (height, scale = 1) => {
    viewport.height = height;
    viewport.scale = scale;
    viewport.dispatchEvent(new w.Event("resize"));
  };
  resize(330);
  assert.equal(d.style.bottom, "450px");
  assert.equal(d.style.getPropertyValue("--sheet-height"), "330px");
  resize(310, 1.5);
  assert.equal(d.style.bottom, "");
  resize(780);
  await user.keyboard("45");
  await click("Income");
  await user.selectOptions(getByLabelText(d, "Income type"), "Interest");
  await click("Expense");
  await click("Income");
  assert.equal(getByLabelText(d, "Income type").value, "Interest");
  const escape = async () => {
    d.dispatchEvent(
      new w.Event("cancel", { bubbles: false, cancelable: true }),
    );
    await new Promise((resolve) => w.requestAnimationFrame(resolve));
  };
  await escape();
  assert.equal(doc.activeElement, role("Keep editing"));
  await escape();
  assert.equal(doc.activeElement, field);
  assert.equal(field.value, "45");
  await user.keyboard("{Enter}");
  await findByRole(doc, "button", { name: /Bank interest.*45.00/ });
  assert.equal(doc.querySelector("dialog"), null);
  assert.equal(doc.activeElement, role("Add transaction"));
});

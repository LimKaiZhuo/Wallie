import { test } from "node:test";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import fs from "node:fs";
import assert from "node:assert/strict";
import { findByRole, getByLabelText, getByRole } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
const source = (
  await build({
    entryPoints: ["tests/preview.tsx"],
    bundle: true,
    jsx: "automatic",
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
    write: false,
  })
).outputFiles[0].text;
async function harness(t, empty = false) {
  const dom = new JSDOM(
      "<body " + (empty ? "data-empty" : "") + '><div id="root"></div></body>',
      {
        url: "https://review.invalid",
        pretendToBeVisual: true,
        runScripts: "outside-only",
      },
    ),
    w = dom.window,
    d = w.document;
  t.after(() => w.close());
  let calls = 0,
    files = [],
    printed = 0;
  w.fetch = () => {
    calls++;
    throw Error("offline");
  };
  w.matchMedia = () => ({ matches: true });
  w.HTMLElement.prototype.scrollTo = () => {};
  w.print = () => {
    printed++;
  };
  w.URL.createObjectURL = (blob) => {
    files.push(blob);
    return "blob:sample";
  };
  w.HTMLAnchorElement.prototype.click = function () {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.eval(source);
  await findByRole(d, "button", { name: "Wallet" });
  const user = userEvent.setup({ document: d });
  const main = () => d.querySelector(".phone"),
    sheet = () =>
      d.querySelector("dialog.editor") || d.querySelector("dialog.sheet");
  const btn = (name, where = main()) => getByRole(where, "button", { name });
  const hit = async (name, where) => user.click(btn(name, where));
  const field = (name) => getByLabelText(sheet() || main(), name);
  const snap = (id) => {
    if (process.env.RENDER_OUT)
      fs.writeFileSync(
        process.env.RENDER_OUT + "/" + id + ".html",
        main().outerHTML,
      );
  };
  const enter = async (v) => user.keyboard(v);
  const fill = async (n, v) => {
    let e = field(n);
    await user.clear(e);
    await user.type(e, v);
  };
  const wait = () => new Promise((r) => w.setTimeout(r, 48));
  return {
    hit,
    enter,
    fill,
    wait,
    field,
    main,
    btn,
    d,
    w,
    snap,
    user,
    sheet,
    files,
    printed: () => printed,
  };
}
test("Activity · drilldown, annual reports, download, printing, scoped search, edit, bin and restore", async (t) => {
  const {
    hit,
    enter,
    fill,
    wait,
    field,
    main,
    btn,
    d,
    w,
    snap,
    user,
    sheet,
    files,
    printed,
  } = await harness(t);
  snap("wallet");
  await hit("Reports");
  snap("reports");
  await hit("Year");
  assert.equal(d.querySelectorAll(".period").length, 12);
  await hit("Export");
  snap("export");
  await hit("Download CSV", sheet());
  await hit("Export");
  await hit("Download HTML", sheet());
  await hit("Export");
  await hit("Print or save PDF", sheet());
  await wait();
  assert.equal(files.length, 2);
  assert.ok(files.every((f) => f.size > 0));
  assert.equal(printed(), 1);
  await hit(/^Food/, d.querySelector(".reports"));
  assert.ok(main().querySelector(".light"));
  await hit("Activity");
  snap("activity");
  await user.type(getByLabelText(main(), "Search transactions"), "kopi");
  await hit("Expenses");
  assert.equal(getByLabelText(main(), "Search transactions").value, "kopi");
  await hit(/Iced kopi/);
  await enter("4.10{Enter}");
  assert.equal(getByLabelText(main(), "Search transactions").value, "kopi");
  await hit("Bin");
  assert.match(main().textContent, /No matching deleted/);
  await hit("Clear filters");
  assert.equal(btn("Bin").getAttribute("aria-pressed"), "true");
  snap("bin");
  await hit(/Notebook/);
  await hit("Restore", sheet());
  assert.ok(btn(/Notebook/));
});
test("Plan and profile · focus, targets, both goal types, subcategories, archive, profile sound and month switching", async (t) => {
  const { hit, enter, fill, wait, field, main, btn, d, w, snap, user, sheet } =
    await harness(t);
  await hit("Plan");
  snap("plan");
  await hit(/^Savings target/);
  assert.equal(d.activeElement, field("Savings target"));
  await hit("Cancel", sheet());
  await hit("Edit targets");
  snap("targets");
  await fill("Spending limit", "2800");
  await hit("Save", sheet());
  assert.match(d.querySelector(".planning").textContent, /2,800.00/);
  await hit("New goal");
  await fill("Goal name", "New lens");
  await fill("Savings goal", "800");
  await hit("Save", sheet());
  assert.ok(btn(/New lens/));
  await hit("New goal");
  await hit("Spending", sheet());
  await fill("Goal name", "Coffee budget");
  await fill("Spending limit", "120");
  await hit("Save", sheet());
  assert.ok(btn(/Coffee budget/));
  await hit(/^Categories/);
  snap("categories");
  await hit("New category", sheet());
  await fill("Category name", "Coffee");
  await user.selectOptions(field("Parent category"), "food");
  await hit("Save", sheet());
  await hit(/^Coffee/, sheet());
  await hit("Archive category", sheet());
  await hit("Archive category", d.querySelector(".confirm"));
  await hit(/Coffee Archived/, sheet());
  await hit("Save", sheet());
  await hit("Close", sheet());
  await hit("Profile and sound");
  await hit(/Transaction sounds/, sheet());
  snap("sound");
  assert.equal(getByRole(sheet(), "switch").checked, false);
  await user.click(getByRole(sheet(), "switch"));
  await hit("Preview income sound", sheet());
  await fill("Display name", "Jamie");
  await hit("Save", sheet());
  await hit("Close", sheet());
  await hit(
    "Choose month, " +
      btn(/^Choose month/)
        .getAttribute("aria-label")
        .split(", ")[1],
  );
  await hit("Previous month", sheet());
  assert.ok(btn("Back to this month"));
  await hit("Back to this month");
  await hit("Profile and sound");
  assert.equal(
    sheet().querySelector("a").getAttribute("href"),
    "/signout-with-chatgpt?return_to=%2F",
  );
});
test("Wallet · new expense, income, correction, delete and restore, interest, payout and responsive draft", async (t) => {
  const { hit, enter, fill, wait, field, main, btn, d, w, snap, user, sheet } =
    await harness(t, true);
  snap("empty");
  assert.equal(d.querySelectorAll(".entry").length, 0);
  await hit("Add transaction");
  assert.equal(d.activeElement, field("Amount in SGD"));
  await hit("Save", sheet());
  assert.ok(getByRole(sheet(), "alert"));
  await wait();
  await enter("12.50");
  for (const width of [320, 390, 800, 1280]) {
    w.innerWidth = width;
    w.dispatchEvent(new w.Event("resize"));
    assert.equal(field("Amount in SGD").value, "12.50");
  }
  const choices = () =>
    [...sheet().querySelectorAll(".choices button")].map((b) => b.textContent);
  const before = choices();
  await hit("Food", sheet());
  assert.deepEqual(choices(), before);
  await fill("Note", "Breakfast");
  snap("add");
  await hit("Save", sheet());
  assert.ok(btn(/Breakfast/));
  assert.match(main().textContent, /Spent this month/);
  assert.doesNotMatch(main().textContent, /Over plan/);
  await hit("Add transaction");
  await hit("Income", sheet());
  await enter("3000");
  snap("income");
  await hit("Save", sheet());
  assert.ok(btn(/Income.*3,000.00/, d.querySelector(".ledger")));
  await hit(/Breakfast/);
  await enter("13.25{Enter}");
  assert.ok(btn(/Breakfast.*13.25/));
  assert.equal(d.querySelectorAll(".entry").length, 2);
  await hit(/Breakfast/);
  await hit("Move to bin", sheet());
  await hit("Move to bin", d.querySelector(".confirm"));
  await hit("Activity");
  await hit("Bin");
  await hit(/Breakfast/);
  await hit("Restore", sheet());
  await hit("Wallet");
  assert.ok(btn(/Breakfast.*13.25/));
  for (const type of ["Interest", "Payout"]) {
    await hit("Add transaction");
    await hit(type, sheet());
    await enter("100{Enter}");
  }
  assert.equal(main().querySelectorAll(".entry").length, 3);
  await hit("View all");
  assert.equal(main().querySelectorAll(".entry").length, 4);
  await hit("Add transaction");
  await enter("2");
  await hit("Cancel", sheet());
  await hit("Keep editing", sheet());
  assert.equal(d.activeElement, field("Amount in SGD"));
  await hit("Cancel", sheet());
  await hit("Discard changes", sheet());
  assert.equal(d.activeElement, btn("Add transaction"));
});

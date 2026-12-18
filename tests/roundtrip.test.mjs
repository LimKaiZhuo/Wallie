import { test } from "node:test";
import { Miniflare } from "miniflare";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { findByRole, getByLabelText } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
test("React client → release Worker → D1 · independent expense, income, correction, plans, bin recovery, reload and anonymous gate", async (t) => {
  const mf = new Miniflare({
    modulesRoot: "dist/server",
    modules: [
      "index.js",
      ...readdirSync("dist/server", {
        recursive: true,
        encoding: "utf8",
      }).filter((f) => f !== "index.js" && f.endsWith(".js")),
    ].map((f) => ({ type: "ESModule", path: "dist/server/" + f })),
    compatibilityDate: "2026-05-01",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"],
  });
  const js = (
    await build({
      stdin: {
        contents:
          'import {createRoot} from "react-dom/client";import Wallie from "./app/wallie";createRoot(document.getElementById("root")).render(<Wallie/>);',
        loader: "tsx",
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      jsx: "automatic",
      format: "iife",
      define: { "process.env.NODE_ENV": '"production"' },
    })
  ).outputFiles[0].text;
  const site = "https://synthetic.invalid";
  let dom;
  async function visit(actor) {
    dom?.window.close();
    dom = new JSDOM('<div id="root"></div>', {
      runScripts: "outside-only",
      url: site,
      pretendToBeVisual: true,
    });
    const w = dom.window,
      d = w.document;
    w.fetch = async (path, opts) => {
      assert.equal(path, "/api/wallet");
      return mf.dispatchFetch(site + path, {
        ...opts,
        signal: undefined,
        headers: {
          ...opts.headers,
          "sec-fetch-site": "same-origin",
          origin: site,
          ...(actor
            ? {
                "oai-authenticated-user-id": actor,
                "oai-authenticated-user-email": "same@example.invalid",
              }
            : {}),
        },
      });
    };
    w.matchMedia = () => ({ matches: true });
    w.scrollTo = () => {};
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    w.eval(js);
    const find = (name) => findByRole(d, "button", { name });
    const user = userEvent.setup({ document: d });
    if (!actor) {
      await find("Retry");
      assert.equal(d.querySelectorAll(".entry").length, 0);
      return;
    }
    await find("Add transaction");
    return { d, find, user };
  }
  async function record(actor, note, amount, income) {
    const { d, find, user } = await visit(actor);
    assert.equal(d.querySelectorAll(".entry").length, 0);
    await user.click(await find("Add transaction"));
    if (income) await user.click(await find("Income"));
    await user.type(getByLabelText(d, "Amount in SGD"), amount);
    await user.type(getByLabelText(d, "Note"), note);
    await user.click(await find("Save"));
    await find(new RegExp(note));
  }
  t.after(async () => {
    dom?.window.close();
    await mf.dispose();
  });
  const db = await mf.getD1Database("DB");
  await db
    .prepare(readFileSync("drizzle/0000_brief_the_leader.sql", "utf8"))
    .run();
  await record("synthetic-owner", "Test One", "50");
  await record("synthetic-viewer", "Test Two", "140", true);
  const owner = await visit("synthetic-owner");
  await owner.user.click(await owner.find(/Test One/));
  await owner.user.keyboard("51.25{Enter}");
  await owner.find(/Test One.*51.25/);
  for (const [actor, note, amount] of [
    ["synthetic-owner", "Test One", "$51.25"],
    ["synthetic-viewer", "Test Two", "$140.00"],
  ]) {
    const { d, find } = await visit(actor);
    await find(new RegExp(note));
    assert.equal(d.querySelectorAll(".entry").length, 1);
    const expense = actor === "synthetic-owner";
    assert.equal(
      d.querySelector(".totals button:nth-child(2) b").textContent,
      expense ? amount : "$0.00",
    );
    assert.equal(
      d.querySelector(".totals button:first-child b").textContent,
      expense ? "$0.00" : amount,
    );
    assert.doesNotMatch(
      d.querySelector(".ledger").textContent,
      expense ? /Test Two/ : /Test One/,
    );
  }
  const a = await visit("synthetic-owner");
  const click = async (name) => a.user.click(await a.find(name));
  const type = async (label, value) =>
    a.user.type(getByLabelText(a.d, label), value);
  await click("Plan");
  await click("Set targets");
  await type("Spending limit", "700");
  await type("Savings target", "50");
  await click("Save");
  await a.find("Edit targets");
  await click("New goal");
  await type("Goal name", "Camera");
  await type("Savings goal", "300");
  await type("Already set aside", "23");
  await click("Save");
  await a.find(/Camera/);
  await click("Wallet");
  await click(/Test One/);
  await click("Move to bin");
  await a.user.click(
    await findByRole(a.d.querySelector(".confirm"), "button", {
      name: "Move to bin",
    }),
  );
  await a.find(/Set a spending limit/);
  const again = await visit("synthetic-owner");
  assert.equal(again.d.querySelectorAll(".entry").length, 0);
  await again.user.click(await again.find("Plan"));
  await again.find(/Camera/);
  assert.match(
    again.d.querySelector(".planning").textContent,
    /700.00.*50.00.*23.00.*300.00/,
  );
  await again.user.click(await again.find("Activity"));
  await again.user.click(await again.find("Bin"));
  await again.user.click(await again.find(/Test One/));
  await again.user.click(await again.find("Restore"));
  await findByRole(again.d, "button", { name: "All", pressed: true });
  const restored = await visit("synthetic-owner");
  await restored.find(/Test One.*51.25/);
  const viewer = await visit("synthetic-viewer");
  await viewer.user.click(await viewer.find("Plan"));
  await viewer.find("Set targets");
  assert.doesNotMatch(
    viewer.d.querySelector(".planning").textContent,
    /Camera/,
  );
  await visit(null);
});

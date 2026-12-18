import { test } from "node:test";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import fs from "node:fs";
import assert from "node:assert/strict";
import { getByRole, findByRole } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
const assertStatic = (svg) => {
  assert.ok(svg);
  assert.equal(svg.getAttribute("width"), "32");
  assert.equal(svg.getAttribute("height"), "32");
  assert.equal(svg.getAttribute("viewBox"), "0 0 32 32");
  assert.equal(svg.getAttribute("shape-rendering"), "crispEdges");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.equal(svg.getAttribute("focusable"), "false");
};
const js = (
  await build({
    entryPoints: ["tests/preview.tsx"],
    bundle: true,
    jsx: "automatic",
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
    write: false,
  })
).outputFiles[0].text;
const source = '<div id="root"></div>';
const out = process.env.RENDER_OUT;

const ready = () => new Promise((f) => setTimeout(f, 28));
async function harness(initialReduce = false) {
  const dom = new JSDOM(source, {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: "https://review.invalid",
  });
  const w = dom.window,
    d = w.document,
    mm = new w.EventTarget();
  mm.matches = initialReduce;
  w.matchMedia = () => mm;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let hidden = false;
  Object.defineProperty(d, "hidden", { get: () => hidden });
  Object.defineProperty(d, "visibilityState", {
    get: () => (hidden ? "hidden" : "visible"),
  });
  w.setImmediate = setImmediate;
  w.clearImmediate = clearImmediate;
  let count = 0,
    now = 0,
    recording = false,
    events = [],
    origin = 0,
    outstanding = new Map(),
    connects = 0;
  w.fetch = () => {
    connects++;
    throw Error("offline");
  };
  w.Math.random = () => 0.05;
  w.setTimeout = (fn, delay = 0, ...args) => {
    let id = ++count;
    outstanding.set(id, { ms: delay, due: now + delay, fn: () => fn(...args) });
    return id;
  };
  w.clearTimeout = (id) => {
    outstanding.delete(id);
  };
  const user = userEvent.setup({ document: d }),
    get = () => d.querySelector(".brand svg.otter"),
    pose = () => get().dataset.pose;
  const btn = (name) =>
    getByRole(d.querySelector(".phone"), "button", { name });
  w.eval(js);
  await findByRole(d, "button", { name: "Wallet" });
  await ready();
  function capture() {
    const el = get();
    assertStatic(el);
    const page = d
        .querySelector("nav [aria-current]")
        .textContent.toLowerCase(),
      frame = pose();
    assert.ok(
      el
        .querySelector('path[fill="#084a37"]')
        .getAttribute("d")
        .includes("M8 23h16"),
    );
    if (!recording) return;
    const old = events.at(-1);
    if (old && old.page === page && old.frame === frame) return;
    events.push({ t: now - origin, page, frame });
    if (out) {
      fs.writeFileSync(
        out + "/" + page + "-" + frame + ".html",
        d.querySelector(".phone").outerHTML,
      );
      fs.writeFileSync(out + "/face-" + frame + ".svg", el.outerHTML);
    }
  }
  async function elapse(delta) {
    const until = now + delta;
    for (let n = 0; n < 1000; n++) {
      const task = [...outstanding].sort((a, b) => a[1].due - b[1].due)[0];
      if (!task || task[1].due > until) break;
      now = task[1].due;
      outstanding.delete(task[0]);
      task[1].fn();
      await ready();
      capture();
    }
    now = until;
    capture();
  }
  async function go(name, keyboard = false) {
    const b = btn(name);
    if (keyboard) {
      b.focus();
      await user.keyboard(keyboard === "space" ? " " : "{Enter}");
      assert.equal(d.activeElement, b);
    } else await user.click(b);
    await ready();
    assert.equal(b.getAttribute("aria-current"), "page");
    capture();
  }
  function check(expected, qty = 1) {
    assert.equal(pose(), expected);
    assert.equal(
      outstanding.size,
      qty,
      "Expected " +
        qty +
        " pending; actual " +
        JSON.stringify([...outstanding.values()].map((v) => v.ms)),
    );
  }
  async function hide(value) {
    hidden = value;
    d.dispatchEvent(new w.Event("visibilitychange"));
    await ready();
  }
  async function reduce(value) {
    mm.matches = value;
    mm.dispatchEvent(new w.Event("change"));
    await ready();
  }
  function start() {
    recording = true;
    origin = now;
    capture();
  }
  function stop() {
    recording = false;
    if (out)
      fs.writeFileSync(
        out + "/motion.json",
        JSON.stringify({ duration: now - origin, events }),
      );
  }
  return {
    d,
    w,
    btn,
    user,
    check,
    go,
    elapse,
    hide,
    reduce,
    start,
    stop,
    finish() {
      assert.equal(connects, 0);
      w.close();
    },
  };
}
test("Banknote sprite · idle, tab and keyboard gaze, visibility, interruptions and reduced motion", async () => {
  let h = await harness();
  h.check("rest");
  await h.elapse(2545);
  h.start();
  await h.elapse(1200);
  h.check("half");
  await h.elapse(45);
  h.check("blink");
  await h.elapse(134);
  h.check("rest");
  await h.elapse(821);
  await h.go("Activity", "enter");
  h.check("center");
  await h.elapse(655);
  h.check("rest");
  await h.elapse(945);
  await h.go("Plan", "space");
  h.check("right");
  await h.elapse(62);
  h.check("farRight");
  await h.elapse(658);
  h.check("rest");
  await h.elapse(880);
  await h.go("Wallet");
  h.check("left");
  await h.elapse(62);
  h.check("farLeft");
  await h.elapse(658);
  h.check("rest");
  await h.elapse(3745);
  h.check("left");
  await h.elapse(480);
  h.check("rest");
  await h.elapse(855);
  h.stop();
  await h.go("Plan");
  await h.elapse(68);
  await h.go("Wallet");
  await h.elapse(68);
  h.check("farLeft");
  await h.go("Activity");
  h.check("center");
  await h.elapse(800);
  h.check("rest");
  await h.go("Plan");
  await h.hide(true);
  h.check("rest", 0);
  await h.elapse(100000);
  h.check("rest", 0);
  await h.hide(false);
  h.check("rest");
  await h.elapse(3745);
  await h.reduce(true);
  h.check("rest", 0);
  await h.go("Activity");
  await h.go("Wallet", "enter");
  h.check("rest", 0);
  await h.elapse(100000);
  h.check("rest", 0);
  await h.reduce(false);
  h.check("rest");
  h.w.dispatchEvent(new h.w.Event("pagehide"));
  await ready();
  h.check("rest", 0);
  h.w.dispatchEvent(new h.w.Event("pageshow"));
  await ready();
  h.check("rest");
  await h.user.click(h.btn("Add transaction"));
  await ready();
  h.check("rest", 0);
  assert.equal(h.d.activeElement.getAttribute("aria-label"), "Amount in SGD");
  await h.user.click(h.btn("Cancel"));
  await ready();
  h.check("rest");
  h.finish();
  h = await harness(true);
  h.check("rest", 0);
  await h.go("Plan", "enter");
  h.check("rest", 0);
  h.finish();
});

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  amount,
  summary,
  dateSG,
  days,
  shift,
  type Entry,
  type Row,
} from "../lib/model.ts";
import { arm, silence } from "../lib/sound.ts";
test("SGD decimal parsing, month boundaries and Singapore midnight", () => {
  for (const s of ["-1", "1.003", "0", "NaN", "1e2", "100000000", ""])
    assert.throws(() => amount(s));
  assert.equal(amount(".07"), 7);
  assert.equal(amount("99.9"), 9990);
  assert.equal(dateSG(new Date("2026-12-31T16:00:00Z")), "2027-01-01");
  assert.equal(shift("2026-12", 1), "2027-01");
  assert.equal(days("2028-02"), 29);
});
test("tighter ceiling or savings target, elapsed days, overspend, exclusions", () => {
  const rows: Row<Entry>[] = (
    ["Income", "Payout", "Interest", "Expense", "Expense"] as const
  ).map((kind, i) => ({
    id: "" + i,
    version: "",
    body: {
      type: "entry",
      date: "2026-06-01",
      kind,
      cents: [10000, 500, 50, 3000, 250][i],
      category: "",
      note: "",
      deleted: i === 4,
    },
  }));
  const plan = {
    month: "2026-06",
    type: "plan",
    limit: 9000,
    reserve: 3000,
  } as const;
  const s = summary(rows, plan, "2026-06-11");
  assert.deepEqual(
    [s.income, s.spent, s.saved, s.left, s.daily, s.remaining],
    [10550, 3000, 7550, 4550, 227, 20],
  );
  assert.equal(summary(rows, { ...plan, limit: 5000 }, "2026-07-01").daily, 0);
  assert.equal(
    summary(rows, { ...plan, limit: 5000 }, "2026-06-30").left,
    2000,
  );
  assert.equal(
    summary(rows, { ...plan, limit: 2000 }, "2026-06-30").left,
    -1000,
  );
  assert.equal(summary(rows, { ...plan, limit: 2000 }, "2026-06-30").daily, 0);
  assert.equal(
    summary(rows, { ...plan, limit: 0, reserve: 0 }, "2026-05-31").remaining,
    30,
  );
});
test("opt-in audio, one confirmed play per gesture, preview replay, reduced motion independent, mobile rejection silent", async () => {
  let air = 0,
    tones = 0,
    blocked = false;
  let deferred: Promise<void> | undefined;
  const param = {
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
  };
  const node = {
    connect() {
      return node;
    },
    gain: param,
    frequency: param,
    Q: { value: 0 },
    stop() {},
    start() {
      air++;
    },
  };
  class FakeAudio {
    state = "running";
    currentTime = 0;
    sampleRate = 8000;
    async resume() {
      if (deferred) await deferred;
      if (blocked) throw Error("NotAllowedError");
    }
    createBufferSource() {
      return node;
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(30) };
    }
    createBiquadFilter() {
      return node;
    }
    createGain() {
      return node;
    }
    createOscillator() {
      return {
        ...node,
        start() {
          tones++;
        },
      };
    }
  }
  const doc = { hidden: false };
  Object.assign(globalThis, {
    AudioContext: FakeAudio,
    document: doc,
    matchMedia: () => ({ matches: true }),
  });
  assert.equal(arm(false), undefined);
  const confirm = arm(true);
  assert.equal(air, 0);
  await confirm?.("Income");
  await confirm?.("Income");
  assert.deepEqual([air, tones], [1, 3]);
  await arm(true)?.("Expense");
  assert.deepEqual([air, tones], [2, 3]);
  await arm(true)?.("Income");
  assert.equal(tones, 6);
  doc.hidden = true;
  await arm(true)?.("Income");
  assert.equal(tones, 6);
  doc.hidden = false;
  let resume!: () => void;
  deferred = new Promise<void>((resolve) => (resume = resolve));
  const late = arm(true);
  doc.hidden = true;
  const hiddenSave = late?.("Income");
  doc.hidden = false;
  resume();
  await hiddenSave;
  assert.equal(tones, 6);
  deferred = new Promise<void>((resolve) => (resume = resolve));
  const pending = arm(true)?.("Income");
  silence();
  resume();
  await pending;
  assert.equal(tones, 6);
  deferred = undefined;
  blocked = true;
  await arm(true)?.("Income");
  assert.equal(tones, 6);
});

import { htmlReport } from "../lib/report.ts";
test("downloadable report escapes user input, skips deleted and out-of-period records", () => {
  const sample: Row<Entry> = {
    id: "example",
    version: "",
    body: {
      date: "2026-06-09",
      type: "entry",
      kind: "Income",
      category: "",
      note: "<script>alert(1)</script>",
      cents: 1000,
      deleted: false,
    },
  };
  const html = htmlReport(
    [
      sample,
      {
        ...sample,
        body: { ...sample.body, deleted: true, note: "hidden-record" },
      },
      {
        ...sample,
        body: { ...sample.body, date: "2026-07-01", note: "other-month" },
      },
    ],
    "2026-06",
    "2026-06-18",
  );
  assert.ok(html.includes("&lt;script&gt;"));
  assert.doesNotMatch(html, /<script>|hidden-record|other-month/);
});

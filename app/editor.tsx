import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X, ChevronDown, Trash2, Volume2 } from "lucide-react";
import {
  amount,
  categories,
  dateSG,
  inputValue,
  kinds,
  label,
  monthName,
  newKey,
  type Item,
  type Kind,
  type Row,
  type Change,
} from "../lib/model";
import { arm, silence } from "../lib/sound";
import { Glyph, icons } from "./art";

export type Edit = {
  type: Item["type"];
  row?: Row;
  kind?: Kind;
  category?: string;
  confirmRemove?: boolean;
  savingsFocus?: boolean;
};
type Props = {
  edit: Edit;
  month: string;
  rows: Row[];
  sound: boolean;
  anchor: HTMLElement | null;
  close: () => void;
  save: (c: Change) => Promise<void>;
};
const titles = {
  entry: "transaction",
  goal: "goal",
  category: "category",
  plan: "monthly plan",
  profile: "profile",
};
const defaultIcons = Object.keys(icons).filter(
  (k) => !["Payout", "Interest", "Income"].includes(k),
);
function Select({
  value,
  change,
  children,
  label,
}: {
  value: string;
  change: (v: string) => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <label>
      {label}
      <span className="select">
        <select value={value} onChange={(e) => change(e.target.value)}>
          {children}
        </select>
        <ChevronDown size={18} />
      </span>
    </label>
  );
}
function Field({
  label,
  value,
  change,
  placeholder = "0.00",
  focus = false,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  placeholder?: string;
  focus?: boolean;
}) {
  return (
    <label>
      {label}
      <span className="moneyInput">
        <span>$</span>
        <input
          aria-label={label}
          data-initial={focus || undefined}
          inputMode="decimal"
          placeholder={placeholder}
          value={value}
          maxLength={12}
          onChange={(e) => change(e.target.value)}
        />
      </span>
    </label>
  );
}
export function Editor({
  edit,
  month,
  rows,
  sound,
  anchor,
  close,
  save,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null),
    busy = useRef(false),
    dirty = useRef(false);
  const row = edit.row,
    b = row?.body;
  const e = b?.type === "entry" ? b : undefined,
    g = b?.type === "goal" ? b : undefined,
    c = b?.type === "category" ? b : undefined,
    p = b?.type === "plan" ? b : undefined;
  const cats = categories(rows);
  const active = cats.filter(
    (x) =>
      !x.body.hidden &&
      (!x.body.parent ||
        !cats.find((y) => y.id === x.body.parent)?.body.hidden),
  );
  const [key] = useState(
    () =>
      row?.id ??
      (edit.type === "profile"
        ? "profile"
        : edit.type === "plan"
          ? "plan:" + month
          : newKey(edit.type)),
  );
  const [kind, setKind] = useState<Kind>(e?.kind || edit.kind || "Expense");
  const [value, setValue] = useState(
    inputValue(e?.cents || g?.target || p?.limit || 0),
  );
  const [extra, setExtra] = useState(
    inputValue(g?.allocated || p?.reserve || 0),
  );
  const today = dateSG();
  const [day, setDay] = useState(
    e?.date || (today.startsWith(month) ? today : month + "-01"),
  );
  const [category, setCat] = useState(
    e?.category ||
      g?.category ||
      edit.category ||
      (edit.type === "entry" ? "other" : active[0]?.id || ""),
  );
  const [name, setName] = useState(e?.note ?? (b && "name" in b ? b.name : ""));
  const [goalType, setGoalType] = useState(
    g?.category ? "Spending" : "Savings",
  );
  const [parent, setParent] = useState(c?.parent || "");
  const [icon, setIcon] = useState(c?.icon || "other");
  const [enabled, setEnabled] = useState(sound);
  const [error, fail] = useState(""),
    [waiting, wait] = useState(false),
    [confirm, ask] = useState(edit.confirmRemove ? "Move to bin" : "");
  const [more, reveal] = useState(false);
  const title =
    edit.type === "profile"
      ? "Your profile"
      : edit.type === "plan"
        ? "Monthly plan"
        : (row ? "Edit " : "New ") + titles[edit.type];
  function fold(open: boolean) {
    const el = dialog.current!;
    if (!el.animate || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const to = el.getBoundingClientRect(),
      from = anchor?.getBoundingClientRect();
    const x = from ? from.left + from.width / 2 - to.left - to.width / 2 : 0;
    const y = from
      ? from.top + from.height / 2 - to.top - to.height / 2
      : to.height / 2;
    return el.animate(
      [
        {
          opacity: 0,
          transform:
            "translate(" +
            x +
            "px," +
            y +
            "px) perspective(850px) rotateX(11deg) scale(.15,.08)",
          borderRadius: "60px",
        },
        { opacity: 1, transform: "none", borderRadius: "28px" },
      ],
      {
        duration: open ? 280 : 185,
        direction: open ? "normal" : "reverse",
        easing: open
          ? "cubic-bezier(.18,.84,.24,1)"
          : "cubic-bezier(.62,0,.84,.48)",
        fill: "both",
      },
    );
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const anim = fold(true);
    anim?.finished.then(() => anim.cancel()).catch(() => {});
    const initial = el.querySelector<HTMLInputElement>("[data-initial]");
    initial?.focus({
      preventScroll: true,
    });
    if ((e && !e.deleted) || p) initial?.select();
    return () => {
      el.close();
      queueMicrotask(() => {
        const target = anchor?.isConnected
          ? anchor
          : (document.querySelector<HTMLElement>(".ledger") ??
            document.querySelector<HTMLElement>(".add"));
        target?.focus({ preventScroll: true });
      });
    };
  }, []);
  function end() {
    busy.current = true;
    const a = fold(false);
    if (!a) close();
    else a.finished.then(close, close);
  }
  const previous = useRef("");
  useLayoutEffect(() => {
    if (confirm)
      dialog.current
        ?.querySelector<HTMLButtonElement>(".confirm .light")
        ?.focus();
    else if (previous.current)
      dialog.current
        ?.querySelector<HTMLElement>(
          previous.current === "Discard changes" ? "[data-initial]" : ".delete",
        )
        ?.focus();
    previous.current = confirm;
  }, [confirm]);
  function cancel() {
    if (!busy.current) {
      if (confirm) ask("");
      else if (dirty.current) ask("Discard changes");
      else end();
    }
  }
  function build(): Item {
    switch (edit.type) {
      case "entry": {
        if (!value.trim()) throw Error("Enter an amount above zero.");
        if (!day || day < "2000-01-01" || day > "2100-12-31")
          throw Error("Choose a valid date.");
        if (kind === "Expense" && !category)
          throw Error("Create a category in Plan first.");
        return {
          type: "entry",
          date: day,
          note: name.trim(),
          category: kind === "Expense" ? category : "",
          kind,
          cents: amount(value),
          deleted: false,
        };
      }
      case "plan":
        return {
          type: "plan",
          month,
          limit: amount(value, true),
          reserve: amount(extra, true),
        };
      case "goal": {
        if (!name.trim()) throw Error("Name your goal.");
        if (goalType === "Spending" && !category)
          throw Error("Choose a category.");
        return {
          type: "goal",
          month,
          name: name.trim(),
          target: amount(value),
          category: goalType === "Spending" ? category : "",
          allocated: goalType === "Savings" ? amount(extra, true) : 0,
        };
      }
      case "category": {
        if (!name.trim()) throw Error("Enter a category name.");
        return {
          type: "category",
          name: name.trim(),
          icon,
          parent,
          hidden: false,
        };
      }
      case "profile":
        return { type: "profile", name: name.trim(), sound: enabled };
    }
  }
  async function submit(action = "") {
    if (busy.current) return;
    if (action === "Discard changes") {
      end();
      return;
    }
    fail("");
    try {
      const body =
        action === "Delete permanently" || action === "Delete goal"
          ? null
          : action === "Move to bin"
            ? { ...e!, deleted: true }
            : action === "Archive category"
              ? { ...c!, hidden: true }
              : action === "Restore" && e
                ? { ...e, deleted: false }
                : build();
      const cue =
        edit.type === "entry" && !row && !action ? arm(sound) : undefined;
      busy.current = true;
      wait(true);
      await save({ id: key, version: row?.version || null, body });
      void cue?.(kind);
      end();
    } catch (err) {
      busy.current = false;
      wait(false);
      ask("");
      fail(err instanceof Error ? err.message : "Try again.");
      if (!action && err instanceof Error && /amount|decimal/.test(err.message))
        requestAnimationFrame(() =>
          dialog.current
            ?.querySelector<HTMLInputElement>(".moneyInput input, .price input")
            ?.focus(),
        );
    }
  }
  const danger = e?.deleted
    ? "Delete permanently"
    : e
      ? "Move to bin"
      : g
        ? "Delete goal"
        : c && !c.hidden
          ? "Archive category"
          : null;
  const choose = (id: string) => {
    dirty.current = true;
    setCat(id);
  };
  const options = active
    .filter((r) => !r.body.parent)
    .flatMap((r) => [r, ...active.filter((ch) => ch.body.parent === r.id)]);
  const quick = ["food", "groceries", "ride", "shop", "other"]
    .map((k) => options.find((c) => c.id === k))
    .filter((r): r is NonNullable<typeof r> => !!r);
  const allCats = options.concat(
    cats.filter((r) => r.id === category && !active.includes(r)),
  );
  const quickList = [...new Set([...quick, ...options])].slice(0, 5);
  const extraCategory = !quickList.some((c) => c?.id === category);
  return (
    <dialog
      className={"editor " + (edit.type === "entry" ? "entrySheet" : "")}
      ref={dialog}
      aria-labelledby="sheetTitle"
      onCancel={(ev) => {
        ev.preventDefault();
        cancel();
      }}
      onClick={(ev) => {
        if (ev.target === dialog.current) {
          const r = dialog.current.getBoundingClientRect();
          if (
            ev.clientX < r.left ||
            ev.clientX > r.right ||
            ev.clientY < r.top ||
            ev.clientY > r.bottom
          )
            cancel();
        }
      }}
    >
      <form
        onChange={() => {
          dirty.current = true;
          fail("");
        }}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!confirm) void submit(e?.deleted ? "Restore" : "");
        }}
      >
        <header>
          <button
            type="button"
            className="round"
            aria-label="Cancel"
            disabled={waiting}
            onClick={cancel}
          >
            <X />
          </button>
          <h2 id="sheetTitle">{e?.deleted ? "Deleted entry" : title}</h2>
          <button className="primary" disabled={waiting || !!confirm}>
            {waiting ? "Saving…" : e?.deleted ? "Restore" : "Save"}
          </button>
        </header>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {confirm && (
          <section className="confirm" role="alert">
            <strong>{confirm}?</strong>
            {confirm === "Move to bin" && <p>Recover it in Activity → Bin.</p>}
            <div>
              <button type="button" className="light" onClick={() => ask("")}>
                Keep editing
              </button>
              <button
                type="button"
                className="danger"
                disabled={waiting}
                onClick={() => void submit(confirm)}
              >
                {confirm}
              </button>
            </div>
          </section>
        )}
        <fieldset
          disabled={waiting || !!confirm || e?.deleted}
          className="fields"
        >
          {edit.type === "entry" && (
            <>
              <label className="price">
                <span aria-hidden="true">$</span>
                <input
                  data-initial
                  inputMode="decimal"
                  autoComplete="off"
                  enterKeyHint="done"
                  aria-label="Amount in SGD"
                  placeholder="0.00"
                  value={value}
                  maxLength={11}
                  style={{
                    width:
                      (value || "0.00").length +
                      0.38 -
                      ((value || "0.00").includes(".") ? 0.45 : 0) +
                      "ch",
                    fontSize: value.length > 8 ? "1.8rem" : undefined,
                  }}
                  onChange={(ev) => setValue(ev.target.value.replace(",", "."))}
                />
              </label>
              <div
                className="segments kinds"
                role="group"
                aria-label="Transaction type"
              >
                {kinds.map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={kind === k}
                    onClick={() => {
                      if (kind !== k) dirty.current = true;
                      setKind(k);
                      dialog.current
                        ?.querySelector<HTMLInputElement>("[data-initial]")
                        ?.focus({ preventScroll: true });
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
              {kind === "Expense" && (
                <div className="picker">
                  <div className="between">
                    <strong>
                      Category
                      {extraCategory ? " · " + label(cats, category) : ""}
                    </strong>
                    <button
                      type="button"
                      className="link"
                      aria-expanded={more}
                      onClick={() => reveal(!more)}
                    >
                      {more ? "Done" : "See all"}
                      <ChevronDown size={16} />
                    </button>
                  </div>
                  <div className="choices">
                    {(more ? allCats : quickList).map((r) => (
                      <button
                        type="button"
                        key={r.id}
                        title={r.body.name}
                        aria-pressed={category === r.id}
                        onClick={() => {
                          choose(r.id);
                          reveal(false);
                        }}
                      >
                        <Glyph name={r.body.icon} />
                        <span>{r.body.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <label className="inline">
                <span>Note</span>
                <input
                  aria-label="Note"
                  autoComplete="off"
                  placeholder={
                    kind === "Expense"
                      ? "What was it for?"
                      : "Where did it come from?"
                  }
                  value={name}
                  maxLength={120}
                  onChange={(ev) => setName(ev.target.value)}
                />
              </label>
              <label className="inline">
                <span>Date</span>
                <input
                  type="date"
                  aria-label="Date"
                  value={day}
                  min="2000-01-01"
                  max="2100-12-31"
                  onChange={(ev) => setDay(ev.target.value)}
                />
              </label>
            </>
          )}
          {edit.type === "plan" && (
            <>
              <h3>{monthName(month)}</h3>
              <Field
                label="Spending limit"
                value={value}
                change={setValue}
                placeholder="No limit"
                focus={!edit.savingsFocus}
              />
              <Field
                label="Savings target"
                value={extra}
                change={setExtra}
                placeholder="No target"
                focus={edit.savingsFocus}
              />
              <p>
                Wallie sets aside your savings target from your income, then
                applies the spending limit if it’s lower. Leave either field
                blank to clear it.
              </p>
            </>
          )}
          {edit.type === "goal" && (
            <>
              <p>{monthName(month)} · SGD</p>
              <div className="segments">
                {["Savings", "Spending"].map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={goalType === k}
                    onClick={() => {
                      setGoalType(k);
                      dirty.current = true;
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <label>
                Goal name
                <input
                  data-initial
                  maxLength={42}
                  placeholder={
                    goalType === "Savings" ? "Weekend away" : "Dining budget"
                  }
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                />
              </label>
              <Field
                label={
                  goalType === "Savings" ? "Savings goal" : "Spending limit"
                }
                value={value}
                change={setValue}
              />
              {goalType === "Savings" ? (
                <>
                  <Field
                    label="Already set aside"
                    value={extra}
                    change={setExtra}
                  />
                  <p>
                    Update this amount as you save. It tracks a portion of your
                    savings and leaves transactions and daily allowance
                    unchanged.
                  </p>
                </>
              ) : (
                <Select
                  label="Track expenses in"
                  value={category}
                  change={setCat}
                >
                  {allCats.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.body.parent ? label(cats, x.body.parent) + " / " : ""}
                      {x.body.name}
                    </option>
                  ))}
                </Select>
              )}
            </>
          )}
          {edit.type === "category" && (
            <>
              <label>
                Category name
                <input
                  data-initial
                  value={name}
                  maxLength={42}
                  onChange={(ev) => setName(ev.target.value)}
                />
              </label>
              {!cats.some((x) => x.body.parent === key) && (
                <Select
                  label="Parent category"
                  value={parent}
                  change={setParent}
                >
                  <option value="">None</option>
                  {active
                    .filter((r) => !r.body.parent && r.id !== key)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.body.name}
                      </option>
                    ))}
                </Select>
              )}
              <div className="choices icons">
                {defaultIcons.map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={n}
                    aria-pressed={n === icon}
                    onClick={() => {
                      dirty.current = true;
                      setIcon(n);
                    }}
                  >
                    <Glyph name={n} />
                  </button>
                ))}
              </div>
              {c?.hidden && <p>Save to restore this archived category.</p>}
            </>
          )}
          {edit.type === "profile" && (
            <>
              <label>
                Display name
                <input
                  data-initial
                  value={name}
                  maxLength={36}
                  placeholder="Your name"
                  onChange={(ev) => setName(ev.target.value)}
                />
              </label>
              <label className="switch">
                Transaction sounds
                <input
                  type="checkbox"
                  role="switch"
                  checked={enabled}
                  onChange={(ev) => {
                    if (!ev.target.checked) silence();
                    setEnabled(ev.target.checked);
                  }}
                />
              </label>
              <p>
                Hear a soft chime for money in and a quiet swish for spending.
                Sound plays only after a new transaction saves.
              </p>
              <button
                className="light"
                type="button"
                disabled={!enabled}
                onClick={() => void arm(enabled)?.("Income")}
              >
                <Volume2 size={19} />
                Preview income sound
              </button>
            </>
          )}
        </fieldset>
        {danger && (
          <button
            type="button"
            disabled={waiting || !!confirm}
            className="danger delete"
            onClick={() => ask(danger)}
          >
            <Trash2 size={18} />
            {danger}
          </button>
        )}
      </form>
    </dialog>
  );
}

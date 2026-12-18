import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  Check,
  ChevronDown,
  Trash2,
  Volume2,
  CalendarDays,
  Tag,
  PencilLine,
  Landmark,
} from "lucide-react";
import {
  amount,
  categories,
  dateSG,
  inputValue,
  dayName,
  label,
  monthName,
  newKey,
  type Item,
  type Kind,
  type Row,
  type Change,
} from "../lib/model";
import { useVisibleSheet } from "./use-visible-sheet";
import { arm, silence } from "../lib/sound";
import { Glyph, icons } from "./art";

export type Edit = {
  type: Item["type"];
  row?: Row;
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
  useVisibleSheet(dialog);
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
  const [kind, setKind] = useState<Kind>(e?.kind || "Expense");
  const incomeKind = useRef<Kind>(kind === "Expense" ? "Income" : kind);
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
    [confirm, ask] = useState("");
  const characters = value || "0.00";
  const numberWidth =
    characters.length + 0.38 - (characters.includes(".") ? 0.45 : 0) + "ch";
  const title =
    edit.type === "profile"
      ? "Your profile"
      : edit.type === "plan"
        ? "Monthly plan"
        : (row ? "Edit " : "New ") + titles[edit.type];
  function fold(open: boolean) {
    const el = dialog.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!el.animate) return;
    return el.animate(
      [
        {
          opacity: 0,
          transform: "translateY(28px) scale(.965)",
          transformOrigin: "50% 100%",
        },
        {
          opacity: 1,
          transform: "translateY(0) scale(1)",
          transformOrigin: "50% 100%",
        },
      ],
      {
        duration: open ? 240 : 155,
        direction: open ? "normal" : "reverse",
        easing: open ? "cubic-bezier(.16,.84,.21,1)" : "ease-in-out",
        fill: "both",
      },
    );
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const anim = fold(true);
    anim?.finished.then(() => anim.cancel()).catch(() => {});
    const input = el.querySelector<HTMLInputElement>("[data-initial]");
    input?.focus({ preventScroll: true });
    if (e && !e.deleted) input?.select();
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
  const confirmSource = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (confirm) {
      dialog.current
        ?.querySelector<HTMLButtonElement>(".confirm .light")
        ?.focus();
    } else if (confirmSource.current) {
      const target = confirmSource.current;
      confirmSource.current = null;
      target.focus({ preventScroll: true });
    }
  }, [confirm]);
  function confirmAction(action: string, source?: HTMLElement) {
    confirmSource.current =
      source ??
      dialog.current?.querySelector<HTMLElement>("[data-initial]") ??
      dialog.current?.querySelector<HTMLElement>(".sheetTop .round") ??
      null;
    ask(action);
  }
  function cancel() {
    if (!busy.current) {
      if (confirm) ask("");
      else if (dirty.current) confirmAction("Discard changes");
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
          throw Error("Create a category in Settings first.");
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
          : action === "Delete transaction"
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
            ?.querySelector<HTMLInputElement>(".moneyInput input")
            ?.focus(),
        );
    }
  }
  const danger = e?.deleted
    ? "Delete permanently"
    : e
      ? "Delete transaction"
      : g
        ? "Delete goal"
        : c && !c.hidden
          ? "Archive category"
          : null;

  const options = active
    .filter((r) => !r.body.parent)
    .flatMap((r) => [r, ...active.filter((ch) => ch.body.parent === r.id)]);
  // Retain an archived selection when editing an existing goal or transaction.
  if (category && !options.some((r) => r.id === category)) {
    const archived = cats.find((r) => r.id === category);
    if (archived) options.push(archived);
  }
  return (
    <dialog
      className={"editor " + (edit.type === "entry" ? "quick" : "")}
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
        <header className="sheetTop">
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
            {confirm === "Delete transaction" && (
              <p>Restore it in Settings → Recently deleted.</p>
            )}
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
              <label
                className={
                  "moneyInput bigInput " + (value.length > 8 ? "dense" : "")
                }
              >
                <span aria-hidden="true">$</span>
                <input
                  aria-label="Amount in SGD"
                  inputMode="decimal"
                  autoComplete="off"
                  enterKeyHint="done"
                  data-initial
                  placeholder="0.00"
                  maxLength={11}
                  value={value}
                  style={{ width: numberWidth }}
                  onChange={(ev) => setValue(ev.target.value.replace(",", "."))}
                />
              </label>
              <div
                className="segments"
                role="group"
                aria-label="Transaction type"
              >
                {(["Expense", "Income"] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={
                      k === "Expense" ? kind === "Expense" : kind !== "Expense"
                    }
                    onClick={() => {
                      if ((k === "Expense") === (kind === "Expense")) return;
                      setKind(k === "Income" ? incomeKind.current : k);
                      dirty.current = true;
                      dialog.current
                        ?.querySelector<HTMLInputElement>("[data-initial]")
                        ?.focus({ preventScroll: true });
                    }}
                  >
                    {(k === "Expense") === (kind === "Expense") && (
                      <Check aria-hidden="true" size={16} />
                    )}
                    {k}
                  </button>
                ))}
              </div>
              <label className="note">
                <PencilLine size={19} aria-hidden="true" />
                <input
                  aria-label="Note"
                  placeholder="Add a note"
                  value={name}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(ev) => setName(ev.target.value)}
                />
              </label>
              <div className="extras">
                {kind === "Expense" ? (
                  <label className="choice">
                    <Tag size={17} aria-hidden="true" />
                    <span>
                      {category === "other" &&
                      label(cats, category) === "Other" &&
                      !e
                        ? "Category"
                        : label(cats, category)}
                    </span>
                    <ChevronDown size={16} />
                    <select
                      aria-label="Category"
                      value={category}
                      onChange={(ev) => setCat(ev.target.value)}
                    >
                      {options.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.body.parent
                            ? label(cats, r.body.parent) + " / "
                            : ""}
                          {r.body.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="choice">
                    <Landmark size={17} />
                    <span>{kind === "Income" ? "General" : kind}</span>
                    <ChevronDown size={16} />
                    <select
                      aria-label="Income type"
                      value={kind}
                      onChange={(ev) => {
                        incomeKind.current = ev.target.value as Kind;
                        setKind(incomeKind.current);
                      }}
                    >
                      <option value="Income">General</option>
                      <option value="Payout">Payout</option>
                      <option value="Interest">Interest</option>
                    </select>
                  </label>
                )}
                <label className="choice dateChoice">
                  <CalendarDays size={17} />
                  <span>
                    {day === today
                      ? "Today"
                      : day
                        ? dayName(day) +
                          (day.slice(0, 4) !== today.slice(0, 4)
                            ? " " + day.slice(0, 4)
                            : "")
                        : "Date"}
                  </span>
                  <ChevronDown size={16} />
                  <input
                    aria-label="Date"
                    type="date"
                    value={day}
                    min="2000-01-01"
                    max="2100-12-31"
                    onClick={(ev) => {
                      try {
                        ev.currentTarget.showPicker?.();
                      } catch {}
                    }}
                    onChange={(ev) => setDay(ev.target.value)}
                  />
                </label>
              </div>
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
                focus
              />
              <Field
                label="Savings target"
                value={extra}
                change={setExtra}
                placeholder="No target"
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
                  {options.map((x) => (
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
                Play a chime for income or a soft swish for spending after you
                save.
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
            onClick={(ev) => confirmAction(danger, ev.currentTarget)}
          >
            <Trash2 size={18} />
            {danger}
          </button>
        )}
      </form>
    </dialog>
  );
}

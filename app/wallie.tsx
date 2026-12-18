"use client";
import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  Wallet,
  ArrowLeftRight,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Target,
  Search,
  Tags,
  Trash2,
  Download,
  Printer,
  FileText,
  X,
  Check,
  CalendarDays,
  UserRound,
  LogOut,
  SlidersHorizontal,
  ReceiptText,
  Volume2,
  ShieldCheck,
  Plane,
} from "lucide-react";
import { Editor, type Edit } from "./editor";
import { Glyph } from "./art";
import { Otter, Face } from "./Otter";
import {
  categories,
  add,
  belongs,
  description,
  dayName,
  monthName,
  summary,
  money,
  ofType,
  days,
  shift,
  label,
  type Row,
  type Entry,
  type Change,
  type Wallet as Data,
  dateSG,
} from "../lib/model";
import { htmlReport } from "../lib/report";
import { server, RequestError, type Store } from "./client";
const signIn = "/signin-with-chatgpt?return_to=%2F";
const signOut = "/signout-with-chatgpt?return_to=%2F";
export default function Wallie() {
  const [state, setState] = useState<Data>();
  const [failure, setFailure] = useState("");

  const [today, setToday] = useState("");
  const [locked, lock] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true,
      session = "",
      id = 0;
    async function load() {
      const seq = ++id;
      try {
        const data = await server.load(session);
        if (!active || seq !== id) return;
        if (session && session !== data.session) {
          location.reload();
          return;
        }
        session = data.session;
        setToday(dateSG());
        setState(data);
        setFailure("");
        lock(false);
      } catch (err) {
        if (!active || seq !== id) return;
        setState(undefined);
        lock(false);
        setFailure(
          err instanceof RequestError
            ? err.message
            : "Couldn’t open your wallet. Check your connection.",
        );
      }
    }
    void load();
    let clock: ReturnType<typeof setInterval> | undefined;
    function visibility() {
      clearInterval(clock);
      if (document.hidden) {
        lock(true);
        id++;
      } else {
        void load();
        clock = setInterval(() => setToday(dateSG()), 60000);
      }
    }
    function persisted(e: PageTransitionEvent) {
      if (e.persisted) {
        lock(true);
        void load();
      }
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", persisted);
    if (!document.hidden) clock = setInterval(() => setToday(dateSG()), 60000);
    return () => {
      active = false;
      clearInterval(clock);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", persisted);
    };
  }, [attempt]);
  if (!state)
    return (
      <main className="gate">
        <Face pose="rest" />
        <h1>Wallie</h1>
        <p role="status">{failure || "Opening your wallet…"}</p>
        {failure && (
          <>
            <button
              className="primary"
              onClick={() => {
                setFailure("");
                retry((n) => n + 1);
              }}
            >
              Retry
            </button>
            <a href={signIn} target="_top">
              Sign in with ChatGPT
            </a>
          </>
        )}
      </main>
    );
  return (
    <div className={locked ? "locked" : ""} inert={locked}>
      <Account data={state} store={server} today={today} update={setState} />
    </div>
  );
}

function Sheet({
  title,
  exit,
  children,
}: {
  title: string;
  exit: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!,
      b = document.activeElement;
    d.showModal();
    d.querySelector("button")?.focus();
    return () => {
      d.close();
      if (b instanceof HTMLElement && b.isConnected)
        b.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="sheet"
      ref={ref}
      aria-label={title}
      onCancel={(ev) => {
        ev.preventDefault();
        exit();
      }}
      onClick={(ev) => {
        if (ev.target !== ref.current) return;
        const r = ref.current.getBoundingClientRect();
        if (
          ev.clientX < r.left ||
          ev.clientX > r.right ||
          ev.clientY < r.top ||
          ev.clientY > r.bottom
        )
          exit();
      }}
    >
      <header>
        <button className="round" aria-label="Close" onClick={exit}>
          <X size={20} />
        </button>
        <h2>{title}</h2>
      </header>
      <section className="sheetBody">{children}</section>
    </dialog>
  );
}
const pages = { Wallet: Wallet, Activity: ArrowLeftRight, Plan: Target };
const palette = [
  "#037b70",
  "#ec9b50",
  "#7999ea",
  "#9e89d8",
  "#da7283",
  "#74ad86",
  "#6c8391",
  "#b69053",
];
function action(icon: ReactNode, title: string, fn: () => void, hint?: string) {
  return (
    <button className="action" onClick={fn}>
      {icon}
      <span>
        <b>{title}</b>
        {hint && <small>{hint}</small>}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}
function Meter({
  name,
  n,
  max,
  click,
  tone = "mint",
  glyph,
}: {
  name: string;
  n: number;
  max: number;
  click: () => void;
  tone?: string;
  glyph?: ReactNode;
}) {
  return (
    <button className="meter" onClick={click}>
      {glyph}
      <span className="flex">
        <span className="between">
          <b>{name}</b>
          <small>
            {max
              ? Math.max(0, Math.round((100 * n) / max)) + "%"
              : "Set target"}
          </small>
        </span>
        <span className="rail">
          <i
            className={tone === "blue" && max && n > max ? "over" : tone}
            style={{
              width:
                (max ? Math.min(100, Math.max(0, (100 * n) / max)) : 0) + "%",
            }}
          />
        </span>
        <span className="sub">
          {money(n)}
          {max ? " of " + money(max) : ""}
        </span>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
export function Account({
  data,
  store,
  today,
  update,
}: {
  data: Data;
  store: Store;
  today: string;
  update: (d: Data) => void;
}) {
  const { rows, session } = data;
  const current = today.slice(0, 7);
  const [error, fail] = useState("");
  const [printable, printView] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [page, choosePage] = useState<keyof typeof pages>("Wallet"),
    [reports, showReports] = useState(false),
    [year, annual] = useState(false);
  const [selected, setSelected] = useState(""),
    month = selected || current,
    pick = (m: string) => setSelected(m === current ? "" : m),
    [panel, show] = useState(""),
    [editing, edit] = useState<Edit>(),
    [highlight, mark] = useState(""),
    [notice, notify] = useState("");
  const [filter, byCat] = useState(""),
    [scope, byType] = useState("All"),
    [search, query] = useState(""),
    [calendar, setCalendar] = useState(+month.slice(0, 4));
  const anchor = useRef<HTMLElement | null>(null),
    scroll = useRef<HTMLElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    swipe = useRef<{ x: number; y: number; id: string } | null>(null);
  const all = ofType(rows, "entry").sort((a, b) =>
      b.body.date.localeCompare(a.body.date),
    ),
    cats = categories(rows);
  const profile = ofType(rows, "profile")[0],
    plans = ofType(rows, "plan"),
    target = plans.find((p) => p.body.month === month);
  const plan = target?.body ?? {
    type: "plan" as const,
    month,
    limit: 0,
    reserve: 0,
  };
  const s = summary(all, plan, today),
    goals = ofType(rows, "goal").filter((r) => r.body.month === month),
    trash = all.filter((r) => r.body.deleted);
  const expenses = s.entries.filter((x) => x.body.kind === "Expense");
  const mix = cats
    .filter((c) => !c.body.parent)
    .map((c) => ({
      ...c,
      total: add(expenses.filter((r) => belongs(cats, r.body.category, c.id))),
    }))
    .filter((c) => c.total)
    .sort((a, b) => b.total - a.total);
  const filtered = (scope === "Bin" ? trash : s.entries).filter(
    ({ body: e }) =>
      (!filter || belongs(cats, e.category, filter)) &&
      (scope === "Bin" ||
        scope === "All" ||
        (scope === "Expenses" ? e.kind === "Expense" : e.kind !== "Expense")) &&
      [e.note, e.kind, e.date, description(e, cats), money(e.cents)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const hasPlan = !!(plan.limit || plan.reserve),
    last = month === current;
  const noBudget = !hasPlan && !s.income;
  const limitApplies = plan.limit > 0 && plan.limit <= s.income - plan.reserve;
  const compact = (c: number) => money(c).replace(/\.00$/, "");
  const reason =
    noBudget || !hasPlan
      ? "SGD"
      : limitApplies
        ? "SGD · " + compact(plan.limit) + " spending limit"
        : plan.reserve
          ? "SGD · " + compact(plan.reserve) + " savings target"
          : "SGD · Based on income";
  const daysLeft = s.remaining
    ? (s.remaining === 1 ? "1 day" : s.remaining + " days") + " left"
    : "Month ended";
  function clear() {
    byCat("");
    byType("All");
    query("");
  }
  function to(dest: keyof typeof pages, report = false) {
    choosePage(dest);
    showReports(report);
    annual(false);
    clear();
    show("");
    notify("");
    scroll.current?.scrollTo?.(0, 0);
  }
  function history(type = "All", cat = "") {
    to("Activity");
    byType(type);
    byCat(cat);
  }
  function report() {
    to("Activity", true);
  }
  function selectMonth(m: string) {
    pick(m);
    show("");
    clear();
    scroll.current?.scrollTo?.(0, 0);
  }
  function flash(txt: string, id = "") {
    notify(txt);
    mark(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      notify("");
      mark("");
    }, 1900);
  }
  function open(e: Edit, source?: HTMLElement) {
    anchor.current = source ?? (document.activeElement as HTMLElement);
    edit(e);
    notify("");
  }
  function addNew() {
    open({
      type: "entry",
      category: filter,
      kind: scope === "Income" ? "Income" : "Expense",
    });
  }
  function planEdit() {
    open({ type: "plan", row: target });
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  async function save(change: Change) {
    let response;
    try {
      response = await store.save(session, change);
    } catch (e) {
      if (e instanceof RequestError && [401, 403].includes(e.status)) {
        location.reload();
        throw Error("Reopening your wallet.");
      }
      throw e instanceof RequestError
        ? e
        : Error("Save unconfirmed. Check your connection and try again.");
    }
    const remaining = rows.filter((r) => r.id !== change.id);
    update({
      session,
      rows: "removed" in response ? remaining : [response, ...remaining],
    });
    const b = change.body;
    if (b?.type === "entry") {
      if (b.deleted) {
        flash("Moved to Activity → Bin");
        return;
      }
      const restored =
        editing?.row?.body.type === "entry" && editing.row.body.deleted;
      const keep =
        !!change.version && !restored && b.date.slice(0, 7) === month;
      if (!keep) {
        to(page === "Activity" && !reports ? "Activity" : "Wallet");
        selectMonth(b.date.slice(0, 7));
      }
      flash(
        restored
          ? "Restored"
          : change.version
            ? "Changes saved"
            : b.kind + " added",
        change.id,
      );
    } else {
      flash(
        !b
          ? "Deleted"
          : b.type === "profile"
            ? "Profile saved"
            : b.type === "goal"
              ? "Goal saved"
              : b.type === "plan"
                ? "Plan saved"
                : "Category saved",
      );
    }
  }
  async function download(kind: "csv" | "html" | "print") {
    if (exporting) return;
    setExporting(true);
    fail("");
    try {
      let blob: Blob;
      if (kind === "csv") blob = await store.download(session, month);
      else {
        const fresh = await store.load(session);
        if (fresh.session !== session) throw Error();
        if (kind === "print") {
          update(fresh);
          show("");
          printView(true);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.print();
              printView(false);
            }),
          );
          return;
        }
        blob = new Blob([htmlReport(fresh.rows, month, today)], {
          type: "text/html;charset=utf-8",
        });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Wallie-" + month + "." + kind;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      show("");
    } catch {
      fail("Couldn’t export this month. Reopen Wallie and try again.");
    } finally {
      setExporting(false);
    }
  }
  function list(entries: Row<Entry>[], small = false) {
    return (
      <div className="ledger" tabIndex={-1}>
        {entries.map((r, i) => {
          const e = r.body,
            inc = e.kind !== "Expense",
            desc = description(e, cats),
            icon = inc
              ? e.kind
              : cats.find((c) => c.id === e.category)?.body.icon || "other";
          const date =
            e.date === today
              ? "Today"
              : dayName(e.date) + (e.deleted ? " " + e.date.slice(0, 4) : "");
          const title =
            e.note ||
            (e.category === "other" && desc === "Other" ? "Expense" : desc);
          return (
            <div key={r.id}>
              {!small && (!i || entries[i - 1].body.date !== e.date) && (
                <h3 className="date">{date}</h3>
              )}
              <button
                className={
                  "entry " +
                  (highlight === r.id ? "changed " : "") +
                  (money(e.cents).length > 11 ? "large" : "")
                }
                onPointerDown={(ev) => {
                  if (ev.pointerType === "touch")
                    swipe.current = { x: ev.clientX, y: ev.clientY, id: r.id };
                }}
                onPointerCancel={() => (swipe.current = null)}
                onPointerUp={(ev) => {
                  const from = swipe.current;
                  swipe.current = null;
                  if (
                    from?.id === r.id &&
                    !e.deleted &&
                    from.x - ev.clientX > 74 &&
                    Math.abs(from.y - ev.clientY) < 26
                  )
                    open(
                      { type: "entry", row: r, confirmRemove: true },
                      ev.currentTarget,
                    );
                }}
                onClick={(ev) => {
                  if (!editing)
                    open({ type: "entry", row: r }, ev.currentTarget);
                }}
              >
                <Glyph name={icon} />
                <span className="copy">
                  <b>{title}</b>
                  <small>
                    {[
                      small ? date : "",
                      e.note ? desc : small ? "" : inc ? "Money in" : "Expense",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <strong className={inc ? "positive" : ""}>
                  {inc ? "+" : "−"}
                  {money(e.cents)}
                </strong>
              </button>
            </div>
          );
        })}
      </div>
    );
  }
  const totals = (
    <div className="totals">
      {[
        ["Income", s.income],
        ["Expenses", s.spent],
        ["Saved", s.saved],
      ].map(([name, value]) => (
        <button
          key={name}
          onClick={() =>
            name === "Saved" ? to("Plan") : history(String(name))
          }
        >
          <span>{name === "Saved" && s.saved < 0 ? "Net" : name}</span>
          <b>{money(+value)}</b>
        </button>
      ))}
    </div>
  );
  const mixbar = (
    <div className="mix">
      {mix.map((x, i) => (
        <span
          key={x.id}
          style={{ flex: x.total, background: palette[i % palette.length] }}
        />
      ))}
    </div>
  );
  const heading = (
    text: string,
    btn: string,
    fn: () => void,
    ic?: ReactNode,
  ) => (
    <div className="between heading">
      <h2>{text}</h2>
      <button className="link" onClick={fn}>
        {ic}
        {btn}
        <ChevronRight size={16} />
      </button>
    </div>
  );
  const allowance = (
    <button className="allow" onClick={() => to("Plan")}>
      <CalendarDays size={19} />
      <span>
        Daily allowance<small>{daysLeft}</small>
      </span>
      <b>
        {money(s.daily)}
        <small> / day</small>
      </b>
      <ChevronRight size={16} />
    </button>
  );
  const wallet = (
    <div className="wallet">
      <section className={"hero " + (highlight ? "settle" : "")}>
        <div className="scenery">
          <div className="balanceLabel">
            {noBudget
              ? "Spent this month"
              : s.left < 0
                ? hasPlan
                  ? "Over plan"
                  : "Above income"
                : "Left to spend"}
          </div>
          <strong className={money(Math.abs(s.left)).length > 10 ? "long" : ""}>
            {money(Math.abs(s.left))}
          </strong>
          <small>{reason}</small>
        </div>
        {allowance}
      </section>
      {totals}
      <section className="spend">
        {heading(
          "Spending",
          "Reports",
          report,
          <ChartNoAxesColumn size={18} />,
        )}
        {mix.length ? (
          <>
            {mixbar}
            <div className="keys">
              {mix.slice(0, 3).map((x, i) => (
                <button key={x.id} onClick={() => history("Expenses", x.id)}>
                  <i style={{ background: palette[i] }} />
                  <span>{x.body.name}</span>
                  <b>{Math.round((x.total * 100) / s.spent)}%</b>
                </button>
              ))}
            </div>
          </>
        ) : (
          <button className="emptyLink" onClick={() => to("Plan")}>
            <Target size={19} />
            Set a spending limit or savings target
            <ChevronRight size={16} />
          </button>
        )}
      </section>
      <section className="recent">
        {heading("Recent", "View all", () => history())}
        {s.entries.length ? (
          list(s.entries.slice(0, 3), true)
        ) : (
          <div className="empty">
            <ReceiptText size={28} />
            <h3>No transactions yet</h3>
            <p>Use Add to record income or an expense.</p>
          </div>
        )}
      </section>
    </div>
  );
  const reportPeriods = Array.from(
    { length: !reports ? 0 : year ? 12 : Math.ceil(days(month) / 7) },
    (_, i) => {
      const m = month.slice(0, 5) + String(i + 1).padStart(2, "0"),
        a = 7 * i + 1,
        z = Math.min(days(month), a + 6);
      const entries = year
        ? all.filter((r) => !r.body.deleted && r.body.date.startsWith(m))
        : s.entries.filter(
            (r) =>
              Number(r.body.date.slice(-2)) >= a &&
              Number(r.body.date.slice(-2)) <= z,
          );
      const out = add(entries.filter((r) => r.body.kind === "Expense"));
      return {
        title: year
          ? monthName(m, true).split(" ")[0]
          : a + "–" + z + " " + monthName(month, true).split(" ")[0],
        out,
        income: add(entries) - out,
      };
    },
  );
  const high = Math.max(1, ...reportPeriods.flatMap((x) => [x.out, x.income]));
  const reportsView = (
    <div className="reports">
      {heading(
        "Monthly report",
        "Export",
        () => {
          fail("");
          show("Export");
        },
        <Download size={17} />,
      )}
      {totals}
      <div className="reportMix">
        <div className="sectionTitle">
          <h2>By category</h2>
        </div>
        {mix.length ? (
          <>
            {mixbar}
            {mix.map((x, i) => (
              <button
                key={x.id}
                className="breakdown"
                onClick={() => history("Expenses", x.id)}
              >
                <i style={{ background: palette[i % palette.length] }} />
                <b>{x.body.name}</b>
                <span>{Math.round((x.total * 100) / s.spent)}%</span>
                <strong>{money(x.total)}</strong>
                <ChevronRight size={16} />
              </button>
            ))}
          </>
        ) : (
          <p>No expenses for this month.</p>
        )}
      </div>
      <div className="periods">
        <div className="between heading">
          <h2>{year ? month.slice(0, 4) : "Cash flow"}</h2>
          <div className="segments">
            <button aria-pressed={!year} onClick={() => annual(false)}>
              Month
            </button>
            <button aria-pressed={year} onClick={() => annual(true)}>
              Year
            </button>
          </div>
        </div>
        {reportPeriods.map((p) => (
          <div key={p.title} className="period">
            <div className="between">
              <b>{p.title}</b>
              <span>{money(p.income - p.out)} net</span>
            </div>
            {[p.income, p.out].map((n, i) => (
              <div className="between" key={i}>
                <span className="rail">
                  <i
                    className={i ? "blue" : "mint"}
                    style={{ width: (100 * n) / high + "%" }}
                  />
                </span>
                <small>
                  {i ? "Out " : "In "}
                  {money(n)}
                </small>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
  const activity = (
    <div className="activity">
      <div className="segments tabs">
        <button aria-pressed={!reports} onClick={() => history()}>
          Transactions
        </button>
        <button aria-pressed={reports} onClick={report}>
          Reports
        </button>
      </div>
      {reports ? (
        reportsView
      ) : (
        <>
          <div className="tools">
            <label className="search">
              <Search size={18} />
              <input
                type="search"
                value={search}
                aria-label="Search transactions"
                placeholder="Search transactions"
                onChange={(ev) => query(ev.target.value)}
              />
            </label>
            <button
              className="round"
              aria-label="Filter by category"
              onClick={() => show("Filter by category")}
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
          <div className="filters">
            {["All", "Expenses", "Income", "Bin"].map((k) => (
              <button
                key={k}
                aria-pressed={scope === k}
                onClick={() => {
                  if (k === "Income" || scope === "Bin" || k === "Bin")
                    byCat("");
                  byType(k);
                }}
              >
                {k === "Bin" && <Trash2 size={15} />}
                {k}
              </button>
            ))}
          </div>
          {scope === "Bin" && (
            <p className="binHelp">
              Deleted entries from all months. Tap one to restore or permanently
              delete it.
            </p>
          )}
          {filter && (
            <button className="light" onClick={() => byCat("")}>
              {label(cats, filter)}
              <X size={15} />
            </button>
          )}
          {filtered.length ? (
            list(filtered)
          ) : (
            <div className="empty">
              <Search />
              <h3>
                {scope === "Bin" && !trash.length
                  ? "The bin is empty"
                  : scope === "Bin"
                    ? "No matching deleted entries"
                    : "No matching transactions"}
              </h3>
              {(search || filter || !["All", "Bin"].includes(scope)) && (
                <button
                  className="link"
                  onClick={() => {
                    query("");
                    byCat("");
                    if (scope !== "Bin") byType("All");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
  const planView = (
    <div className="planning">
      <div className="targets">
        <button className="pace" onClick={planEdit}>
          <span>
            <span>Daily allowance</span>
            <strong>
              {money(s.daily)}
              <small> / day</small>
            </strong>
          </span>
          <span>
            <b>{daysLeft}</b>
            <small>
              {money(Math.abs(s.left))}{" "}
              {noBudget ? "spent" : s.left < 0 ? "over" : "left"}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
        {heading(
          "Monthly targets",
          hasPlan ? "Edit targets" : "Set targets",
          planEdit,
        )}
        <Meter
          name="Spending limit"
          n={s.spent}
          max={plan.limit}
          click={planEdit}
          tone="blue"
        />
        <Meter
          name="Savings target"
          n={s.saved}
          max={plan.reserve}
          click={() => open({ type: "plan", row: target, savingsFocus: true })}
        />
      </div>
      <div className="goals">
        {heading(
          "Goals",
          "New goal",
          () => open({ type: "goal" }),
          <Plus size={16} />,
        )}
        {goals.map((r) => {
          const g = r.body;
          return (
            <Meter
              key={r.id}
              name={g.name}
              n={
                g.category
                  ? add(
                      expenses.filter((x) =>
                        belongs(cats, x.body.category, g.category),
                      ),
                    )
                  : g.allocated
              }
              max={g.target}
              tone={g.category ? "blue" : "mint"}
              glyph={
                g.category ? (
                  <Glyph
                    name={
                      cats.find((c) => c.id === g.category)?.body.icon ||
                      "other"
                    }
                  />
                ) : (
                  <span className="glyph travel">
                    <Plane size={21} />
                  </span>
                )
              }
              click={() => open({ type: "goal", row: r })}
            />
          );
        })}
        {!goals.length && (
          <p>Set money aside or give a category its own limit.</p>
        )}
        {action(
          <Tags />,
          "Categories",
          () => show("Categories"),
          "Manage categories and subcategories",
        )}
      </div>
    </div>
  );
  return (
    <div className="layout">
      <div className="phone">
        <div className="mast">
          <h1 className="brand" aria-live="polite">
            <Otter page={page} covered={!!panel || !!editing} />
            {page === "Wallet" ? "Wallie" : page}
          </h1>
          <button
            className="month"
            aria-label={"Choose month, " + monthName(month)}
            onClick={() => {
              setCalendar(+month.slice(0, 4));
              show("Choose month");
            }}
          >
            {monthName(month, true)}
            <ChevronDown size={15} />
          </button>
          <button
            className="round user"
            aria-label="Profile and sound"
            onClick={() => show("Profile")}
          >
            {profile?.body.name ? (
              profile.body.name.slice(0, 1).toUpperCase()
            ) : (
              <UserRound size={21} />
            )}
          </button>
        </div>
        <main aria-label={page} ref={scroll} key={page + reports} tabIndex={-1}>
          {!last && (
            <button className="link now" onClick={() => selectMonth(current)}>
              Back to this month
            </button>
          )}
          {page === "Wallet"
            ? wallet
            : page === "Activity"
              ? activity
              : planView}
        </main>
        <footer>
          <nav aria-label="Main">
            {Object.entries(pages).map(([n, Icon]) => (
              <button
                key={n}
                aria-current={page === n ? "page" : undefined}
                onClick={() => to(n as keyof typeof pages)}
              >
                <Icon size={22} />
                <span>{n}</span>
              </button>
            ))}
          </nav>
          <button className="add" onClick={addNew} aria-label="Add transaction">
            <Plus size={23} />
            <span>Add</span>
          </button>
        </footer>
        <div
          role="status"
          className={"toast " + (notice && !panel ? "on" : "")}
        >
          {notice && !panel && (
            <>
              <Check size={17} />
              {notice}
            </>
          )}
        </div>
        {panel && (
          <Sheet key={panel} title={panel} exit={() => show("")}>
            {panel === "Profile" && (
              <>
                {action(
                  <UserRound />,
                  profile?.body.name || "Display name",
                  () => open({ type: "profile", row: profile }),
                  "Edit profile",
                )}
                {action(
                  <Volume2 />,
                  "Transaction sounds",
                  () => open({ type: "profile", row: profile }),
                  profile?.body.sound
                    ? "On · Preview or mute"
                    : "Off · Turn on and preview",
                )}
                {action(<ShieldCheck />, "Privacy", () => show("Privacy"))}
                <a className="action" href={signOut} target="_top">
                  <LogOut />
                  <span>Sign out</span>
                  <ChevronRight size={17} />
                </a>
                <p className="hint">SGD · Singapore time</p>
              </>
            )}
            {panel === "Privacy" && (
              <>
                <p>
                  Your ChatGPT sign-in limits what you can see in Wallie to your
                  own wallet. Site administrators may have technical access to
                  stored records.
                </p>
                <p>
                  Downloads are saved outside Wallie. Share them only with
                  people you trust.
                </p>
              </>
            )}
            {panel === "Export" && (
              <>
                <h3>{monthName(month)}</h3>
                <p>Export your transactions for this month.</p>
                {error && <p role="alert">{error}</p>}
                {exporting && <p role="status">Preparing report…</p>}
                {action(<Download />, "Download CSV", () => download("csv"))}
                {action(<FileText />, "Download HTML", () => download("html"))}
                {action(
                  <Printer />,
                  "Print or save PDF",
                  () => void download("print"),
                )}
              </>
            )}
            {panel === "Choose month" && (
              <>
                <div className="between">
                  <button
                    className="round"
                    aria-label="Previous year"
                    disabled={calendar <= 2000}
                    onClick={() => setCalendar(calendar - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <strong>{calendar}</strong>
                  <button
                    className="round"
                    aria-label="Next year"
                    disabled={calendar >= 2100}
                    onClick={() => setCalendar(calendar + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="months">
                  {Array.from({ length: 12 }, (_, i) => {
                    const m = calendar + "-" + String(i + 1).padStart(2, "0");
                    return (
                      <button
                        key={i}
                        aria-pressed={m === month}
                        onClick={() => selectMonth(m)}
                      >
                        {monthName(m, true).split(" ")[0]}
                      </button>
                    );
                  })}
                </div>
                <div className="between">
                  <button
                    className="round"
                    aria-label="Previous month"
                    disabled={month === "2000-01"}
                    onClick={() => selectMonth(shift(month, -1))}
                  >
                    <ChevronLeft />
                  </button>
                  <button className="link" onClick={() => selectMonth(current)}>
                    This month
                  </button>
                  <button
                    className="round"
                    aria-label="Next month"
                    disabled={month === "2100-12"}
                    onClick={() => selectMonth(shift(month, 1))}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </>
            )}
            {(panel === "Categories" || panel === "Filter by category") && (
              <>
                {panel === "Categories" ? (
                  <button
                    className="light wide"
                    onClick={() => open({ type: "category" })}
                  >
                    <Plus size={17} />
                    New category
                  </button>
                ) : (
                  <button
                    className="light wide"
                    onClick={() => {
                      byCat("");
                      show("");
                    }}
                  >
                    All categories
                  </button>
                )}
                {cats
                  .filter((r) => !r.body.parent)
                  .flatMap((r) => [
                    r,
                    ...cats.filter((x) => x.body.parent === r.id),
                  ])
                  .map((r) => (
                    <div key={r.id} className={r.body.parent ? "child" : ""}>
                      {action(
                        <Glyph name={r.body.icon} />,
                        r.body.name,
                        () => {
                          if (panel === "Categories")
                            open({ type: "category", row: r });
                          else {
                            byCat(r.id);
                            if (scope !== "Bin") byType("Expenses");
                            show("");
                          }
                        },
                        r.body.hidden ? "Archived" : undefined,
                      )}
                    </div>
                  ))}
              </>
            )}
            {notice && (
              <div className="status" role="status">
                {notice}
              </div>
            )}
          </Sheet>
        )}
        {editing && (
          <Editor
            edit={editing}
            month={month}
            rows={rows}
            anchor={anchor.current}
            sound={!!profile?.body.sound}
            save={save}
            close={() => edit(undefined)}
          />
        )}
      </div>
      {printable && (
        <article className="print">
          <h1>Wallie · {monthName(month)}</h1>
          <p>
            SGD · Income {money(s.income)} · Expenses {money(s.spent)} · Saved{" "}
            {money(s.saved)}
          </p>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category</th>
                <th>Note</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {s.entries.map(({ id, body: e }) => (
                <tr key={id}>
                  <td>{e.date}</td>
                  <td>{e.kind}</td>
                  <td>{description(e, cats)}</td>
                  <td>{e.note}</td>
                  <td>{money(e.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      )}
    </div>
  );
}

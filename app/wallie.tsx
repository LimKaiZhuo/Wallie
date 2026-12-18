"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import {
  House,
  ArrowLeftRight,
  ChartNoAxesColumn,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  Target,
  Wallet,
  Check,
  Printer,
  Download,
  LogOut,
  UserRound,
  Volume2,
  VolumeX,
  X,
  FileText,
} from "lucide-react";
import {
  type Change,
  type Wallet as Data,
  type Row,
  type Kind,
  summary,
  dateSG,
  monthName,
  dayName,
  money,
  ofType,
  categories,
  add,
  belongs,
  label,
  description,
  shift,
  days,
} from "../lib/model";
import { htmlReport } from "../lib/report";
import { server, RequestError, type Store } from "./client";
import { Editor, type Edit } from "./editor";
import { Mark, Landscape, Glyph, Pocket } from "./art";

const pages = {
  Home: House,
  Transactions: ArrowLeftRight,
  Progress: ChartNoAxesColumn,
  Settings: Settings,
};
type Page = keyof typeof pages;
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
    function visibility() {
      if (document.hidden) {
        lock(true);
        id++;
      } else void load();
    }
    function persisted(e: PageTransitionEvent) {
      if (e.persisted) {
        lock(true);
        void load();
      }
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", persisted);
    const clock = setInterval(() => setToday(dateSG()), 60000);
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
        <Mark />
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
function Month({
  month,
  select,
  today,
}: {
  month: string;
  select: (s: string) => void;
  today: string;
}) {
  const pick = useRef<HTMLInputElement>(null);
  return (
    <div className="month">
      <button
        className="round"
        aria-label="Previous month"
        disabled={month === "2000-01"}
        onClick={() => select(shift(month, -1))}
      >
        <ChevronLeft size={21} />
      </button>
      <label className="monthLabel">
        {monthName(month)}
        <ChevronDown size={17} />
        <input
          ref={pick}
          aria-label="Choose month"
          type="month"
          min="2000-01"
          max="2100-12"
          value={month}
          onClick={() => {
            try {
              pick.current?.showPicker();
            } catch {}
          }}
          onChange={(e) => {
            const m = e.target.value;
            if (/^(20\d\d|2100)-(0[1-9]|1[0-2])$/.test(m)) select(m);
          }}
        />
      </label>
      <button
        className="round"
        aria-label="Next month"
        disabled={month === "2100-12"}
        onClick={() => select(shift(month, 1))}
      >
        <ChevronRight size={21} />
      </button>
      {month !== today.slice(0, 7) && (
        <button
          className="text today"
          onClick={() => select(today.slice(0, 7))}
        >
          Today
        </button>
      )}
    </div>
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
  const swipe = useRef<{ x: number; y: number; id: string } | null>(null);
  const [page, setPage] = useState<Page>("Home"),
    [month, setMonth] = useState(today.slice(0, 7));
  const [editing, edit] = useState<Edit>(),
    anchor = useRef<HTMLElement | null>(null);
  const [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [highlight, glow] = useState("");
  const [expanded, expand] = useState(false),
    [filter, filterBy] = useState(""),
    [search, query] = useState("");
  const [tools, showTools] = useState(false);
  const [scope, choose] = useState("All"),
    [year, annual] = useState(false),
    [report, showReport] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    ledger = useRef<HTMLElement>(null);
  const cats = categories(rows);
  const all = useMemo(
    () =>
      ofType(rows, "entry").sort((a, b) =>
        b.body.date.localeCompare(a.body.date),
      ),
    [rows],
  );
  const profile = ofType(rows, "profile")[0];
  const sound = profile?.body.sound ?? false;
  const target = ofType(rows, "plan").find((r) => r.body.month === month);
  const plan = target?.body || {
    type: "plan" as const,
    month,
    limit: 0,
    reserve: 0,
  };
  const s = summary(all, plan, today);
  const goals = ofType(rows, "goal").filter((g) => g.body.month === month);
  const trash = all.filter((r) => r.body.deleted);
  const expense = s.entries.filter((r) => r.body.kind === "Expense");
  const breakdown = cats
    .filter((c) => !c.body.parent)
    .map((c) => ({
      ...c,
      total: add(expense.filter((e) => belongs(cats, e.body.category, c.id))),
    }))
    .filter((c) => c.total)
    .sort((a, b) => b.total - a.total);
  const filtered = (scope === "Bin" ? trash : s.entries).filter(
    ({ body: b }) =>
      (!filter || belongs(cats, b.category, filter)) &&
      (scope === "All" ||
        scope === "Bin" ||
        (scope === "Expenses" ? b.kind === "Expense" : b.kind !== "Expense")) &&
      [b.note, b.date, b.kind, description(b, cats), money(b.cents)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const shown = page === "Home" && !filter ? filtered.slice(0, 7) : filtered;
  function open(editing: Edit, el?: HTMLElement) {
    anchor.current = el || (document.activeElement as HTMLElement);
    edit(editing);
  }
  function reset() {
    filterBy("");
    query("");
    choose("All");
  }
  function go(next: Page) {
    setPage(next);
    reset();
    showReport(false);
    fail("");
    window.scrollTo(0, 0);
  }
  function select(m: string) {
    setMonth(m);
    reset();
    showReport(false);
    fail("");
  }
  function flash(text: string, id = "") {
    clearTimeout(timer.current);
    notify(text);
    glow(id);
    timer.current = setTimeout(() => {
      notify("");
      glow("");
    }, 2400);
  }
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
    if (b?.type === "entry" && !b.deleted) {
      select(b.date.slice(0, 7));
      if (page !== "Transactions" && page !== "Home") setPage("Home");
      flash(
        change.version ? "Transaction saved" : b.kind + " added",
        change.id,
      );
    } else
      flash(
        !b
          ? "Deleted"
          : b.type === "entry"
            ? "Moved to bin"
            : b.type === "profile"
              ? "Profile saved"
              : b.type === "plan"
                ? "Plan saved"
                : b.type === "goal"
                  ? "Goal saved"
                  : "Category saved",
      );
  }
  async function download(format: "csv" | "html") {
    try {
      let blob;
      if (format === "html") {
        const fresh = await store.load(session);
        if (fresh.session !== session) throw Error();
        blob = new Blob([htmlReport(fresh.rows, month, today)], {
          type: "text/html;charset=utf-8",
        });
      } else blob = await store.download(session, month);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Wallie-" + month + "." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      fail("Couldn’t export this month. Reopen Wallie and try again.");
    }
  }
  async function print() {
    try {
      const result = await store.load(session);
      if (result.session !== session) throw Error();
      update(result);
      showReport(true);
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    } catch {
      fail("Couldn’t refresh your report. Try again.");
    }
  }
  const planButton = () => open({ type: "plan", row: target });
  const transaction = (kind: Kind = "Expense") =>
    open({ type: "entry", kind, category: filter });
  function drill(id: string) {
    filterBy(id === filter ? "" : id);
    choose("All");
    query("");
    requestAnimationFrame(() => {
      const el = ledger.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const rect = el.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight - 190)
        el.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
    });
  }
  const meter = (
    title: string,
    n: number,
    max: number,
    button: () => void,
    savings = false,
    icon?: string,
  ) => (
    <button className="meter" onClick={button}>
      {icon && <Glyph name={icon} />}
      <span>
        <span className="between">
          <b>{title}</b>
          <span className={!savings && n > max && max ? "negative" : ""}>
            {money(n)}
            {max > 0 && <small> / {money(max)}</small>}
          </span>
        </span>
        <span className="track">
          <i
            style={{
              width:
                (max ? Math.max(0, Math.min(100, (n / max) * 100)) : 0) + "%",
            }}
            className={savings ? "green" : n > max ? "over" : "blue"}
          />
        </span>
        {!max && <small>Set {savings ? "a savings target" : "a limit"}</small>}
      </span>
      <ChevronRight size={18} />
    </button>
  );
  const planView = (
    <section className="plan">
      <div className="heading">
        <h2>Monthly plan</h2>
        <button className="text" onClick={planButton}>
          {plan.limit || plan.reserve ? "Edit plan" : "Set targets"}
        </button>
      </div>
      {plan.limit || plan.reserve ? (
        <>
          {meter("Spending", s.spent, plan.limit, planButton)}
          {meter("Savings", s.saved, plan.reserve, planButton, true)}
        </>
      ) : (
        <button className="infoRow" onClick={planButton}>
          <span className="glyph">
            <Target />
          </span>
          <span>
            <b>Plan your daily allowance</b>
            <small>Choose a spending limit and savings target.</small>
          </span>
          <ChevronRight />
        </button>
      )}
    </section>
  );
  const detail = (
    <section className="detail">
      <button
        className="heading disclosure"
        aria-controls="breakdown"
        aria-expanded={expanded}
        onClick={() => {
          if (expanded) filterBy("");
          expand(!expanded);
        }}
      >
        <h2>Spending by category</h2>
        <span className="round">
          <ChevronDown size={21} />
        </span>
      </button>
      <div className="segmentsBar" aria-hidden="true">
        {breakdown.map((c) => (
          <i key={c.id} className={c.body.icon} style={{ flex: c.total }} />
        ))}
      </div>
      {!expanded && breakdown[0] && (
        <small className="leading">
          {breakdown[0].body.name} ·{" "}
          {Math.round((breakdown[0].total * 100) / s.spent)}% of spending
        </small>
      )}
      <div
        className={"fold " + (expanded ? "expanded" : "")}
        id="breakdown"
        inert={!expanded}
      >
        <div>
          {breakdown.map((c) => (
            <button
              key={c.id}
              className="infoRow"
              aria-pressed={filter === c.id}
              onClick={() => drill(c.id)}
            >
              <Glyph name={c.body.icon} />
              <span>
                <b>{c.body.name}</b>
                <small>
                  {Math.round((c.total * 100) / s.spent)}% of spending
                </small>
              </span>
              <b>{money(c.total)}</b>
              <ChevronRight />
            </button>
          ))}
          {!breakdown.length && <p>No expenses in {monthName(month)}.</p>}
        </div>
      </div>
    </section>
  );
  const list = (
    <section
      className="ledger"
      aria-label={
        filter ? label(cats, filter) + " transactions" : "Transactions"
      }
      tabIndex={-1}
      ref={ledger}
    >
      {page === "Home" ? (
        <div className="heading">
          <h2>Transactions</h2>
          <button className="text" onClick={() => go("Transactions")}>
            See all
            <ChevronRight size={17} />
          </button>
        </div>
      ) : (
        <div className="toolbar">
          <label className="search">
            <Search size={19} />
            <input
              aria-label="Search transactions"
              placeholder="Search transactions"
              type="search"
              value={search}
              onChange={(ev) => query(ev.target.value)}
            />
          </label>
          <div className="segments">
            {["All", "Expenses", "Income", "Bin"].map((k) => (
              <button
                key={k}
                aria-pressed={k === scope}
                onClick={() => {
                  choose(k);
                  filterBy("");
                }}
              >
                {k}
              </button>
            ))}
          </div>
          {scope === "Bin" && (
            <p>
              Deleted entries across all months. Open one to restore it or
              delete it permanently.
            </p>
          )}
        </div>
      )}
      <span className="sr" aria-live="polite">
        {filter ? label(cats, filter) + ", " : ""}
        {filtered.length} results
      </span>
      {filter && (
        <button className="light chip" onClick={() => filterBy("")}>
          {label(cats, filter)}
          <X size={17} aria-label="Clear filter" />
        </button>
      )}
      {shown.length ? (
        shown.map((r, i) => {
          const e = r.body,
            inc = e.kind !== "Expense",
            desc = description(e, cats);
          const icon = inc
            ? e.kind
            : cats.find((c) => c.id === e.category)?.body.icon || "other";
          return (
            <div key={r.id}>
              {(!i || e.date !== shown[i - 1].body.date) && (
                <h3 className="date">
                  {e.date === today
                    ? "Today"
                    : dayName(e.date) +
                      (scope === "Bin" ? " " + e.date.slice(0, 4) : "")}
                </h3>
              )}
              <button
                className={"entry " + (highlight === r.id ? "justSaved" : "")}
                onPointerDown={(ev) => {
                  if (ev.pointerType === "touch")
                    swipe.current = { x: ev.clientX, y: ev.clientY, id: r.id };
                }}
                onPointerCancel={() => (swipe.current = null)}
                onPointerUp={(ev) => {
                  const start = swipe.current;
                  swipe.current = null;
                  if (
                    !start ||
                    start.id !== r.id ||
                    start.x - ev.clientX < 76 ||
                    Math.abs(start.y - ev.clientY) > 25 ||
                    e.deleted
                  )
                    return;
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
                <span>
                  <b>{e.note || desc}</b>
                  <small>
                    {e.note
                      ? desc
                      : e.kind === "Expense"
                        ? "Expense"
                        : "Money in"}
                  </small>
                </span>
                <strong
                  className={
                    (inc ? "positive " : "") +
                    (money(e.cents).length > 11 ? "longAmount" : "")
                  }
                >
                  {inc ? "+" : "−"}
                  {money(e.cents)}
                </strong>
                <ChevronRight size={17} />
              </button>
            </div>
          );
        })
      ) : (
        <div className="empty">
          <Pocket />
          <h3>
            {scope === "Bin"
              ? "Your bin is empty"
              : filter || search || scope !== "All"
                ? "No matching transactions"
                : "Your month starts here"}
          </h3>
          {scope !== "Bin" &&
            (filter || search || scope !== "All" ? (
              <button className="text" onClick={reset}>
                Clear filters
              </button>
            ) : (
              <>
                <p>Start with your income, then record what you spend.</p>
                <button className="light" onClick={() => transaction("Income")}>
                  <Plus size={19} />
                  Add income
                </button>
              </>
            ))}
        </div>
      )}
    </section>
  );
  const balance = (
    <section
      className={"balance " + (highlight ? "settle" : "")}
      aria-label="Monthly balance"
    >
      <Landscape
        arriving={
          !!highlight &&
          s.entries.some((e) => e.id === highlight && e.body.kind !== "Expense")
        }
      />
      <div className="balanceTop">
        <div className="caption">
          {s.left < 0 ? "Over plan" : "Left to spend"} <small>SGD</small>
        </div>
        <strong
          className={money(Math.abs(s.left)).length > 11 ? "compact" : ""}
        >
          {money(Math.abs(s.left))}
        </strong>
      </div>
      <div className="balanceBottom">
        <div
          className={
            "numbers " +
            ([s.income, s.spent, s.saved].some((x) => money(x).length > 10)
              ? "longNumbers"
              : "")
          }
        >
          {[
            ["Income", s.income],
            ["Expenses", s.spent],
            ["Saved", s.saved],
          ].map(([k, v]) => (
            <button
              key={k}
              onClick={() => {
                go(k === "Saved" ? "Progress" : "Transactions");
                if (k !== "Saved") choose(String(k));
              }}
            >
              <span>{k}</span>
              <b>{money(Number(v))}</b>
            </button>
          ))}
        </div>
        <button className="allow" onClick={planButton}>
          <Wallet size={19} />
          <span>
            Daily allowance
            <small>
              {s.remaining
                ? (s.remaining === 1 ? "1 day" : s.remaining + " days") +
                  " left"
                : "Month ended"}
            </small>
          </span>
          <b>
            {money(s.daily)}
            <small> / day</small>
          </b>
        </button>
      </div>
    </section>
  );
  const periods = Array.from(
    {
      length: page !== "Progress" ? 0 : year ? 12 : Math.ceil(days(month) / 7),
    },
    (_, i) => {
      const first = year
        ? month.slice(0, 5) + String(i + 1).padStart(2, "0")
        : month;
      const start = i * 7 + 1,
        end = Math.min(days(month), start + 6);
      const lines = year
        ? all.filter((r) => !r.body.deleted && r.body.date.startsWith(first))
        : s.entries.filter(
            (r) =>
              +r.body.date.slice(8) >= start && +r.body.date.slice(8) <= end,
          );
      const spent = add(lines.filter((r) => r.body.kind === "Expense")),
        income = add(lines) - spent;
      return { first, start, end, spent, income };
    },
  );
  const peak = Math.max(1, ...periods.flatMap((p) => [p.spent, p.income]));
  const progress = (
    <section>
      <div className="heading">
        <h2>{year ? month.slice(0, 4) : monthName(month, true)}</h2>
        <div className="segments">
          <button aria-pressed={!year} onClick={() => annual(false)}>
            Month
          </button>
          <button aria-pressed={year} onClick={() => annual(true)}>
            Year
          </button>
        </div>
      </div>
      <div className="legend">
        <span>Income</span>
        <span>Expenses</span>
      </div>
      {periods.map(({ first, start, end, spent, income }, i) => {
        return (
          <div key={first + i} className="period">
            <div className="between">
              <b>
                {year
                  ? monthName(first, true).split(" ")[0]
                  : "Days " + start + "–" + end}
              </b>
              <span>{money(income - spent)} net</span>
            </div>
            {[
              [income, "green"],
              [spent, "blue"],
            ].map(([value, tone]) => (
              <div className="barRow" key={tone}>
                <div className="track">
                  <i
                    className={String(tone)}
                    style={{ width: (+value / peak) * 100 + "%" }}
                  />
                </div>
                <span>
                  {tone === "green" ? "In " : "Out "}
                  {money(+value)}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
  return (
    <div className="shell">
      <header className="top">
        <button className="brand" onClick={() => go("Home")}>
          <Mark />
          Wallie
        </button>
        <nav aria-label="Main">
          {(Object.keys(pages) as Page[]).map((item) => {
            const Icon = pages[item];
            return (
              <button
                key={item}
                aria-label={item}
                aria-current={page === item ? "page" : undefined}
                onClick={() => go(item)}
              >
                <Icon size={19} />
                <span>{item}</span>
              </button>
            );
          })}
        </nav>
        <button
          className="primary add"
          aria-label="Add transaction"
          onClick={(e) =>
            open({ type: "entry", category: filter }, e.currentTarget)
          }
        >
          <Plus />
          <span>Add</span>
        </button>
      </header>
      <main>
        <div className={"title " + (page === "Home" ? "homeTitle" : "")}>
          <h1>
            {page === "Home"
              ? profile?.body.name
                ? "Hi, " + profile.body.name
                : "Overview"
              : page}
          </h1>
          {page !== "Settings" && (
            <Month month={month} today={today} select={select} />
          )}
        </div>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {(page === "Home" || page === "Transactions") && (
          <div className="spread">
            <div
              className={
                "side " + (page === "Transactions" ? "historyTools" : "")
              }
            >
              {page === "Home" ? (
                <>
                  {balance}
                  {planView}
                  {(expense.length > 0 || expanded) && detail}
                </>
              ) : (
                <>
                  <button
                    className="heading disclosure mobileTools"
                    aria-expanded={tools}
                    onClick={() => showTools(!tools)}
                  >
                    <h2>Summary and reports</h2>
                    <span className="round">
                      <ChevronDown />
                    </span>
                  </button>
                  <div className={"toolContent " + (tools ? "open" : "")}>
                    <div className="heading">
                      <h2>Monthly summary</h2>
                    </div>
                    <div className="summary">
                      {[
                        ["Income", s.income],
                        ["Expenses", s.spent],
                        ["Saved", s.saved],
                      ].map(([k, v]) => (
                        <div className="between" key={k}>
                          <span>{k}</span>
                          <b>{money(+v)}</b>
                        </div>
                      ))}
                    </div>
                    {detail}
                    <section className="exports">
                      <h2>Monthly report</h2>
                      <div>
                        <button
                          className="light"
                          onClick={() => download("csv")}
                        >
                          <Download size={17} />
                          CSV
                        </button>
                        <button
                          className="light"
                          onClick={() => download("html")}
                        >
                          <FileText size={17} />
                          HTML
                        </button>
                        <button className="light" onClick={print}>
                          <Printer size={17} />
                          Print or PDF
                        </button>
                      </div>
                    </section>
                  </div>
                </>
              )}
            </div>
            {list}
          </div>
        )}
        {page === "Progress" && (
          <div className="spread">
            <div className="side">
              {planView}
              <section>
                <div className="heading">
                  <h2>My goals</h2>
                  <button
                    className="text"
                    onClick={() => open({ type: "goal" })}
                  >
                    <Plus size={18} />
                    New goal
                  </button>
                </div>
                {goals.map((r) => {
                  const g = r.body;
                  return (
                    <div key={r.id}>
                      {meter(
                        g.name,
                        g.category
                          ? add(
                              expense.filter((e) =>
                                belongs(cats, e.body.category, g.category),
                              ),
                            )
                          : g.allocated,
                        g.target,
                        () => open({ type: "goal", row: r }),
                        !g.category,
                        g.category
                          ? cats.find((c) => c.id === g.category)?.body.icon
                          : "Income",
                      )}
                    </div>
                  );
                })}
                {!goals.length && (
                  <p>
                    Set money aside for a goal or give a category its own
                    spending limit.
                  </p>
                )}
              </section>
            </div>
            {progress}
          </div>
        )}
        {page === "Settings" && (
          <div className="spread">
            <div className="side">
              <section>
                <div className="heading">
                  <h2>Your account</h2>
                </div>
                <button
                  className="infoRow"
                  onClick={() => open({ type: "profile", row: profile })}
                >
                  <span className="glyph">
                    <UserRound />
                  </span>
                  <span>
                    <b>{profile?.body.name || "Create your profile"}</b>
                    <small>Display name and sounds</small>
                  </span>
                  <ChevronRight />
                </button>
                <button
                  className="infoRow"
                  onClick={() => open({ type: "profile", row: profile })}
                >
                  <span className="glyph">
                    {sound ? <Volume2 /> : <VolumeX />}
                  </span>
                  <span>Transaction sounds</span>
                  <b>{sound ? "On" : "Off"}</b>
                  <ChevronRight />
                </button>
                <a className="infoRow" href={signOut} target="_top">
                  <span className="glyph">
                    <LogOut />
                  </span>
                  <span>Sign out</span>
                  <ChevronRight />
                </a>
              </section>
              <section>
                <h2>Privacy</h2>
                <p>
                  Wallie uses your ChatGPT sign-in. Each person sees only their
                  own wallet in the app. Records are stored in this Site’s
                  database. People who administer the Site or its infrastructure
                  may have technical access.
                </p>
                <p>
                  Amounts are in Singapore dollars. The calendar follows
                  Singapore time.
                </p>
              </section>
            </div>
            <section>
              <div className="heading">
                <h2>Categories</h2>
                <button
                  className="text"
                  onClick={() => open({ type: "category" })}
                >
                  <Plus size={18} />
                  New
                </button>
              </div>
              {cats
                .filter((r) => !r.body.parent)
                .flatMap((p) => [
                  p,
                  ...cats.filter((c) => c.body.parent === p.id),
                ])
                .map((r) => (
                  <button
                    className={"infoRow " + (r.body.parent ? "child" : "")}
                    key={r.id}
                    onClick={() => open({ type: "category", row: r })}
                  >
                    <Glyph name={r.body.icon} />
                    <span>
                      {r.body.name}
                      {r.body.hidden && <small>Archived</small>}
                    </span>
                    <ChevronRight />
                  </button>
                ))}
            </section>
          </div>
        )}
      </main>
      {editing && (
        <Editor
          edit={editing}
          anchor={anchor.current}
          month={month}
          rows={rows}
          sound={sound}
          save={save}
          close={() => edit(undefined)}
        />
      )}
      <div className={"toast " + (notice ? "visible" : "")} role="status">
        {notice && (
          <>
            <Check size={18} />
            {notice}
          </>
        )}
      </div>
      {report && (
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

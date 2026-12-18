"use client";
import {
  useEffect,
  useState,
  useRef,
  useMemo,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  Check,
  Download,
  LogOut,
  UserRound,
  Tags,
  Trash2,
  Target,
  FileText,
  Printer,
  SlidersHorizontal,
  ReceiptText,
} from "lucide-react";
import {
  type Change,
  type Wallet as Data,
  type Row,
  type Entry,
  summary,
  dateSG,
  monthName,
  dayName,
  money,
  ofType,
  categories,
  add,
  belongs,
  description,
} from "../lib/model";
import { htmlReport } from "../lib/report";
import { server, RequestError, type Store } from "./client";
import { useVisibleSheet } from "./use-visible-sheet";
import { Editor, type Edit } from "./editor";
import { Mark, Flight, Glyph } from "./art";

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
type Pane =
  | "Settings"
  | "Monthly plan"
  | "Categories"
  | "Recently deleted"
  | "Export"
  | "Choose month"
  | "All transactions";
type AccountProps = {
  data: Data;
  store: Store;
  today: string;
  update: (d: Data) => void;
};

function Drawer({
  title,
  back,
  children,
  notice,
}: {
  title: string;
  notice: string;
  back: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useVisibleSheet(ref);
  const initial = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    initial.current = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      if (initial.current?.isConnected)
        initial.current.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollTop = 0;
    el.querySelector<HTMLElement>("header button")?.focus({
      preventScroll: true,
    });
  }, [title]);
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="panelTitle"
      onCancel={(ev) => {
        ev.preventDefault();
        back();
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
          back();
      }}
    >
      <header className="sheetTop">
        <button aria-label="Back" className="round" onClick={back}>
          <ChevronLeft />
        </button>
        <h2 id="panelTitle">{title}</h2>
      </header>
      <div className="drawerBody">{children}</div>
      <div role="status" className={"toast " + (notice ? "visible" : "")}>
        {notice && (
          <>
            <Check size={17} />
            {notice}
          </>
        )}
      </div>
    </dialog>
  );
}

function Transactions({
  rows,
  cats,
  today,
  open,
  highlight,
  showYear = false,
}: {
  rows: Row<Entry>[];
  cats: ReturnType<typeof categories>;
  today: string;
  open: (r: Row<Entry>, anchor: HTMLElement) => void;
  highlight: string;
  showYear?: boolean;
}) {
  return (
    <div className="entries">
      {rows.map((r) => {
        const e = r.body,
          expense = e.kind === "Expense",
          desc = description(e, cats);
        const name =
          e.note ||
          (e.category === "other" && desc === "Other" ? "Expense" : desc);
        const sub =
          e.date === today
            ? "Today"
            : dayName(e.date) + (showYear ? " " + e.date.slice(0, 4) : "");
        const icon = expense
          ? cats.find((c) => c.id === e.category)?.body.icon || "other"
          : e.kind;
        const value = money(e.cents);
        return (
          <button
            key={r.id}
            className={
              "entry " +
              (highlight === r.id ? "changed " : "") +
              (value.length > 11 ? "large" : "")
            }
            onClick={(ev) => open(r, ev.currentTarget)}
          >
            <Glyph name={icon} />
            <span className="copy">
              <b>{name}</b>
              <small>
                {sub}
                {e.note && desc !== "Other" ? " · " + desc : ""}
              </small>
            </span>
            <strong className={expense ? "out" : "in"}>
              {expense ? "−" : "+"}
              {value}
            </strong>
          </button>
        );
      })}
    </div>
  );
}

export function Account({ data, store, today, update }: AccountProps) {
  const { rows, session } = data;
  const current = today.slice(0, 7);
  const [picked, select] = useState(""),
    month = picked || current;
  const [year, setYear] = useState(+month.slice(0, 4));
  const [pane, show] = useState<Pane>();
  const [editing, edit] = useState<Edit>();
  const anchor = useRef<HTMLElement | null>(null);
  const [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [highlight, glow] = useState(""),
    [arrival, fly] = useState(false);
  const [search, query] = useState(""),
    [report, printView] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const profile = ofType(rows, "profile")[0];
  const cats = useMemo(() => categories(rows), [rows]);
  const all = useMemo(
    () =>
      ofType(rows, "entry").sort((a, b) =>
        b.body.date.localeCompare(a.body.date),
      ),
    [rows],
  );
  const target = ofType(rows, "plan").find((r) => r.body.month === month);
  const plan = target?.body || {
    type: "plan" as const,
    month,
    limit: 0,
    reserve: 0,
  };
  const s = summary(all, plan, today);
  const dayTotal = add(
    s.entries.filter((r) => r.body.kind === "Expense" && r.body.date === today),
  );
  const goals = ofType(rows, "goal").filter((g) => g.body.month === month);
  const recent = s.entries.slice(0, 6);
  const trash = all.filter((r) => r.body.deleted);
  const when =
    month === current ? "this month" : "in " + monthName(month).split(" ")[0];
  const filtered = search.trim()
    ? s.entries.filter(({ body: e }) =>
        [e.note, e.date, e.kind, description(e, cats), money(e.cents)]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      )
    : s.entries;
  const short = money(s.spent).length;
  function view(next?: Pane) {
    notify("");
    show(next);
    fail("");
    query("");
    printView(false);
    if (next === "Choose month") setYear(+month.slice(0, 4));
  }
  function back() {
    view(
      pane === "Settings" ||
        pane === "All transactions" ||
        pane === "Choose month"
        ? undefined
        : "Settings",
    );
  }
  function change(m: string) {
    select(m === current ? "" : m);
    view();
  }
  function open(next: Edit, el?: HTMLElement) {
    notify("");
    anchor.current = el || (document.activeElement as HTMLElement);
    edit(next);
  }
  function openRow(row: Row<Entry>, el: HTMLElement) {
    open({ type: "entry", row }, el);
  }
  function flash(text: string, id = "", incoming = false) {
    clearTimeout(timer.current);
    notify(text);
    glow(id);
    fly(incoming);
    timer.current = setTimeout(() => {
      notify("");
      glow("");
      fly(false);
    }, 2000);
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
      if (!b.deleted) {
        const m = b.date.slice(0, 7);
        select(m === current ? "" : m);
        view();
        window.scrollTo(0, 0);
        const restored =
          editing?.row?.body.type === "entry" && editing.row.body.deleted;
        flash(
          restored
            ? "Restored"
            : change.version
              ? "Changes saved"
              : b.kind + " added",
          change.id,
          !change.version && b.kind !== "Expense",
        );
      } else {
        view();
        flash("Moved to Recently deleted");
      }
    } else flash(!b ? "Deleted" : "Saved");
  }
  async function exportData(format: "html" | "csv" | "print") {
    fail("");
    try {
      let blob: Blob;
      if (format === "csv") blob = await store.download(session, month);
      else {
        const fresh = await store.load(session);
        if (fresh.session !== session) throw Error();
        if (format === "print") {
          update(fresh);
          printView(true);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => window.print()),
          );
          return;
        }
        blob = new Blob([htmlReport(fresh.rows, month, today)], {
          type: "text/html;charset=utf-8",
        });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Wallie-" + month + "." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      fail("Couldn’t export this month. Reopen Wallie and try again.");
    }
  }
  const list = (items: Row<Entry>[], years = false) => (
    <Transactions
      rows={items}
      cats={cats}
      today={today}
      open={openRow}
      highlight={highlight}
      showYear={years}
    />
  );
  const action = (
    name: string,
    icon: ReactNode,
    onClick: () => void,
    hint?: string,
  ) => (
    <button className="action" onClick={onClick}>
      {icon}
      <span>
        {name}
        {hint && <small>{hint}</small>}
      </span>
      <ChevronRight size={18} />
    </button>
  );
  const monthHeading = <h3>{monthName(month)}</h3>;
  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <Mark />
          Wallie
        </div>
        <button
          className="round settings"
          aria-label="Settings"
          onClick={() => view("Settings")}
        >
          <Settings size={22} />
        </button>
      </header>
      <main className="spread">
        <div className="statement">
          <section
            className={"summary " + (short > 10 ? "wideAmount" : "")}
            aria-labelledby="spent"
          >
            <Flight arriving={arrival} />
            <button
              className="month"
              aria-label={"Choose month, " + monthName(month)}
              onClick={() => view("Choose month")}
            >
              {monthName(month)}
              <ChevronDown size={17} />
            </button>
            <h1 id="spent">Spent {when}</h1>
            <strong
              className={
                "amount " +
                (short > 14 ? "smallest" : short > 10 ? "smaller" : "")
              }
            >
              {money(s.spent)}
            </strong>
            <div className="context">
              {month === current && (
                <span>
                  Today <b>{money(dayTotal)}</b>
                </span>
              )}
              <span>
                Income <b>{money(s.income)}</b>
              </span>
              {month !== current && (
                <button className="link" onClick={() => change(current)}>
                  This month
                </button>
              )}
            </div>
          </section>
          <button
            className="primary add"
            onClick={(ev) => open({ type: "entry" }, ev.currentTarget)}
          >
            <Plus size={22} />
            <span>Add transaction</span>
          </button>
        </div>
        <section className="ledger" tabIndex={-1} aria-label="Transactions">
          {recent.length > 0 && (
            <div className="heading">
              <h2 id="recent">
                {month === current ? "Recent" : "Transactions"}
              </h2>
              {s.entries.length > recent.length && (
                <button
                  className="link"
                  onClick={() => view("All transactions")}
                >
                  See all
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          )}
          {recent.length ? (
            list(recent)
          ) : (
            <div className="empty">
              <ReceiptText size={20} />
              <p>No transactions {when}</p>
            </div>
          )}
        </section>
      </main>
      {pane && (
        <Drawer title={pane} back={back} notice={notice}>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          {pane === "Choose month" && (
            <>
              <div className="year">
                <button
                  className="round"
                  aria-label="Previous year"
                  disabled={year <= 2000}
                  onClick={() => setYear(year - 1)}
                >
                  <ChevronLeft />
                </button>
                <strong>{year}</strong>
                <button
                  className="round"
                  aria-label="Next year"
                  disabled={year >= 2100}
                  onClick={() => setYear(year + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="months">
                {Array.from({ length: 12 }, (_, i) => {
                  const m = year + "-" + String(i + 1).padStart(2, "0");
                  return (
                    <button
                      key={m}
                      aria-pressed={month === m}
                      onClick={() => change(m)}
                    >
                      {monthName(m, true).split(" ")[0]}
                    </button>
                  );
                })}
              </div>
              <button className="light full" onClick={() => change(current)}>
                This month
              </button>
            </>
          )}
          {pane === "All transactions" && (
            <>
              <label className="search">
                <Search size={20} />
                <input
                  aria-label="Search transactions"
                  placeholder={"Search " + monthName(month)}
                  type="search"
                  value={search}
                  onChange={(ev) => query(ev.target.value)}
                />
              </label>
              {filtered.length ? (
                list(filtered)
              ) : (
                <p>No matching transactions</p>
              )}
            </>
          )}
          {pane === "Settings" && (
            <>
              {action(
                profile?.body.name || "Profile and sound",
                <UserRound />,
                () => open({ type: "profile", row: profile }),
                profile?.body.name ? "Profile and sound" : undefined,
              )}
              {action("Monthly plan", <Target />, () => view("Monthly plan"))}
              {action("Categories", <Tags />, () => view("Categories"))}
              {action("Recently deleted", <Trash2 />, () =>
                view("Recently deleted"),
              )}
              {action(
                "Export",
                <Download />,
                () => view("Export"),
                monthName(month),
              )}
              <a className="action" href={signOut} target="_top">
                <LogOut />
                <span>Sign out</span>
              </a>
              <p className="privacy">SGD · Singapore time</p>
              <p className="privacy">
                Only your account can see this wallet in Wallie. Site
                administrators may have technical access to stored records.
              </p>
            </>
          )}
          {pane === "Monthly plan" && (
            <>
              {monthHeading}
              <p>
                Net saved <b>{money(s.saved)}</b>
              </p>
              {plan.limit || plan.reserve ? (
                <>
                  <p>
                    {s.left >= 0 ? "Left to spend" : "Over plan"}{" "}
                    <b>{money(Math.abs(s.left))}</b>
                  </p>
                  <p>
                    Daily allowance <b>{money(s.daily)}</b>
                  </p>
                </>
              ) : null}
              {action(
                "Monthly targets",
                <SlidersHorizontal />,
                () => open({ type: "plan", row: target }),
                "Spending limit and savings target",
              )}
              <div className="heading">
                <h3>Goals</h3>
                <button className="link" onClick={() => open({ type: "goal" })}>
                  <Plus size={18} />
                  New goal
                </button>
              </div>
              {goals.map((r) => {
                const g = r.body;
                const n = g.category
                  ? add(
                      s.entries.filter(
                        (e) =>
                          e.body.kind === "Expense" &&
                          belongs(cats, e.body.category, g.category),
                      ),
                    )
                  : g.allocated;
                return (
                  <div key={r.id}>
                    {action(
                      g.name,
                      <Target />,
                      () => open({ type: "goal", row: r }),
                      money(n) +
                        " of " +
                        money(g.target) +
                        (g.category ? " spent" : " saved"),
                    )}
                  </div>
                );
              })}
            </>
          )}
          {pane === "Categories" && (
            <>
              <button
                className="light full"
                onClick={() => open({ type: "category" })}
              >
                <Plus size={18} />
                New category
              </button>
              {cats
                .filter((r) => !r.body.parent)
                .flatMap((p) => [
                  p,
                  ...cats.filter((c) => c.body.parent === p.id),
                ])
                .map((r) => (
                  <div key={r.id} className={r.body.parent ? "child" : ""}>
                    {action(
                      r.body.name,
                      <Glyph name={r.body.icon} />,
                      () => open({ type: "category", row: r }),
                      r.body.hidden ? "Archived" : undefined,
                    )}
                  </div>
                ))}
            </>
          )}
          {pane === "Recently deleted" &&
            (trash.length ? list(trash, true) : <p>Nothing to restore.</p>)}
          {pane === "Export" && (
            <>
              {monthHeading}
              {action(
                "Download CSV",
                <Download />,
                () => void exportData("csv"),
              )}
              {action(
                "Download HTML",
                <FileText />,
                () => void exportData("html"),
              )}
              {action(
                "Print or save PDF",
                <Printer />,
                () => void exportData("print"),
              )}
            </>
          )}
        </Drawer>
      )}
      {editing && (
        <Editor
          edit={editing}
          anchor={anchor.current}
          month={month}
          rows={rows}
          sound={!!profile?.body.sound}
          save={save}
          close={() => edit(undefined)}
        />
      )}
      <div
        role="status"
        className={"toast " + (notice && !pane ? "visible" : "")}
      >
        {!pane && notice && (
          <>
            <Check size={17} />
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

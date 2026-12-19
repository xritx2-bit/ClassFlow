"use client";
import {
  useRef,
  useState,
  useEffect,
  useCallback,
  FormEvent,
  ReactNode,
} from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ListChecks,
  MessagesSquare,
  CalendarDays,
  FolderOpen,
  Megaphone,
  UserRound,
  Settings2,
  Bell,
  Sun,
  Moon,
  LogOut,
  ChevronRight,
  ArrowRight,
  Clock3,
  CodeXml,
  Sigma,
  Network,
  PenTool,
  BookOpen,
  Menu,
  X,
  Pin,
  Check,
  Download,
  GraduationCap,
  Plus,
} from "lucide-react";
import { Button as B } from "../components/ui/button";
import { Skills, Portfolio } from "../components/skills";
import { client, local, request, report, Screen, Data, Row } from "../lib/data";
import { fromCounts } from "../lib/stats.mjs";
const pages = [
  "Home",
  "Attendance",
  "Tasks",
  "Groups",
  "Timetable",
  "Materials",
  "Official notices",
  "Notifications",
  "Administration",
  "Profile",
];
const icons = [
  LayoutDashboard,
  ChartNoAxesCombined,
  ListChecks,
  MessagesSquare,
  CalendarDays,
  FolderOpen,
  Megaphone,
  Bell,
  Settings2,
  UserRound,
];
const types = ["Present", "Absent", "Late", "Excused", "Cancelled"];
const day = (x: any) => {
  const d = new Date(x);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const time = (x: any) =>
  new Date(x).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const date = (x: any) =>
  new Date(x).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const stamp = (x: any) => date(x) + " · " + time(x);
const pct = (v: number | null) =>
  v == null ? "—" : Number(v.toFixed(1)) + "%";
function badge(i: number) {
  const Icon = [PenTool, CodeXml, Sigma, Network][i % 4] || BookOpen;
  return (
    <span className={"badge b" + (i % 4)}>
      <Icon size={20} />
    </span>
  );
}
function field(
  name: string,
  label: string,
  type = "text",
  value: any = "",
  optional = false,
) {
  return (
    <label>
      {label}
      <input
        type={type}
        name={name}
        defaultValue={value}
        required={!optional}
        min={type === "number" ? 0 : undefined}
        accept={type === "file" ? ".png,.jpg,.pdf,.docx,.pptx" : undefined}
      />
    </label>
  );
}
function select(name: string, label: string, rows: any[], value?: any) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {rows.map((x) => (
          <option key={x.id ?? x} value={x.id ?? x}>
            {x.name ?? x}
          </option>
        ))}
      </select>
    </label>
  );
}
const check = (name: string, label: string, on = false) => (
  <label className="check">
    <input type="checkbox" name={name} defaultChecked={on} />
    {label}
  </label>
);
const body = (
  <label>
    Details
    <textarea required name="body" maxLength={5000} />
  </label>
);
const file = local
  ? null
  : field("attachment", "Attachment · up to 10 MB", "file", undefined, true);
const empty = (title = "Nothing here yet") => <p className="empty">{title}</p>;
function panel(title: string, content: ReactNode, more?: () => void) {
  return (
    <section>
      <header>
        <h2>{title}</h2>
        {more && (
          <button className="link" onClick={more}>
            View all <ArrowRight size={15} />
          </button>
        )}
      </header>
      {content}
    </section>
  );
}
import dynamic from "next/dynamic";
const Access = dynamic(() => import("../components/access"));
export default function Page() {
  const [user, setUser] = useState(0),
    [gate, setGate] = useState<{ state: string; code?: string }>(),
    [db, setDb] = useState<{
      id: number;
      data: Data;
      screen: Screen;
      more: boolean;
    }>(),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [page, go] = useState(0),
    [dark, theme] = useState(false),
    [menu, toggle] = useState(false),
    [online, net] = useState(true),
    [subject, pick] = useState(0),
    [now, tick] = useState(Date.now()),
    [filter, change] = useState("Active"),
    [search, query] = useState(""),
    [reply, respond] = useState(0),
    [month, period] = useState(""),
    [semester, term] = useState(0),
    [attend, add] = useState(3),
    [skip, miss] = useState(0),
    [week, shift] = useState(0),
    [daily, view] = useState(false),
    [auth, mode] = useState("Sign in"),
    [install, promptInstall] = useState<any>(),
    [edit, editEvent] = useState<Row>(),
    [markDay, markDate] = useState(""),
    [slot, setSlot] = useState(1);
  const [offset, setOffset] = useState(0);
  const [personFilter, findPerson] = useState(""),
    [peopleOffset, peoplePage] = useState(0);

  const [termSearch, setTermSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTermSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);
  const epoch = useRef(0);
  const identity = useRef<string | undefined>(undefined);
  const key = JSON.stringify({
    tab: filter,
    start: new Date(new Date(now).setHours(0, 0, 0, 0)).toISOString(),
    end: new Date(new Date(now).setHours(24, 0, 0, 0)).toISOString(),
    page,
    subject,
    offset,
    day: markDay || day(now),
    slot,
    month: month ? month + "-01" : null,
    semester,
    search: termSearch,
  });

  const load = useCallback(async () => {
    const seq = ++epoch.current;
    if (user)
      try {
        const snapshot = await request(
          user,
          undefined,
          undefined,
          undefined,
          JSON.parse(key),
        );
        if (seq === epoch.current) {
          setGate(snapshot.gate);
          setDb(snapshot.gate ? undefined : snapshot);
          if (snapshot.gate) localStorage.removeItem("classTimes");
        }
      } catch (e) {
        if (seq !== epoch.current) return;
        error((e as Error).message);
        setDb(undefined);
      }
  }, [user, key]);
  useEffect(() => {
    window.dispatchEvent(new Event("classflow:hydrated"));
    theme(localStorage.theme === "dark");
    net(navigator.onLine);
    const sync = () => net(navigator.onLine),
      installable = (e: Event) => {
        e.preventDefault();
        promptInstall(e);
      };
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("beforeinstallprompt", installable);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js");
    if (local) setUser(Number(sessionStorage.demo) || 0);
    const sub = client?.auth.onAuthStateChange((event, session) => {
      if (identity.current !== session?.user.id) {
        if (identity.current && session) {
          location.reload();
          return;
        }
        epoch.current++;
        setDb(undefined);
        setGate(undefined);
        if (identity.current) localStorage.removeItem("classTimes");
        identity.current = session?.user.id;
        setUser(0);
      }
      if (event === "PASSWORD_RECOVERY") mode("New password");
      setUser(session ? 1 : 0);
      if (!session) {
        setGate(undefined);
        epoch.current++;
        localStorage.removeItem("classTimes");
        setDb(undefined);
      }
    });
    return () => {
      sub?.data.subscription.unsubscribe();
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("beforeinstallprompt", installable);
    };
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 350);
    };
    if (online) load();
    const id = setInterval(
      () => {
        tick(Date.now());
        if (navigator.onLine && !document.hidden) load();
      },
      local ? 10000 : 60000,
    );
    const channel =
      user && client
        ? client
            .channel("classroom")
            .on("postgres_changes", { event: "*", schema: "public" }, refresh)
            .subscribe()
        : null;
    return () => {
      clearInterval(id);
      clearTimeout(timer);
      if (channel) client?.removeChannel(channel);
    };
  }, [user, load, online]);
  function nav(i: number) {
    go(i);
    setOffset(0);
    toggle(false);
    query("");
    respond(0);
    editEvent(undefined);
    window.scrollTo(0, 0);
  }
  async function action(fn: () => Promise<void>) {
    if (busy) return;
    error("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      error((e as Error).message || "Unable to save. Please retry.");
    } finally {
      wait(false);
    }
  }
  function logout() {
    setGate(undefined);
    epoch.current++;
    localStorage.removeItem("classTimes");
    change("Active");
    sessionStorage.removeItem("demo");
    if (client)
      void (async () => {
        try {
          const device = await (
            await navigator.serviceWorker?.getRegistration()
          )?.pushManager?.getSubscription();
          if (device) {
            try {
              await client.rpc("unregister_device", {
                address: device.endpoint,
              });
            } finally {
              await device.unsubscribe();
            }
          }
        } finally {
          await client.auth.signOut({ scope: "local" });
        }
      })().catch(() =>
        error(
          "Could not finish device cleanup. Check your browser permissions.",
        ),
      );
    setUser(0);
    setDb(undefined);
    nav(0);
    pick(0);
    error("");
  }
  const logo = (
    <div className="logo">
      <span />
      ClassFlow
    </div>
  );
  const toast = err && (
    <div className="toast" role="alert">
      {err}
      <button aria-label="Dismiss" onClick={() => error("")}>
        <X size={18} />
      </button>
    </div>
  );
  if (!user || !db || auth === "New password")
    return (
      <main className="login">
        <section>
          {logo}
          <h1>Your classroom, simplified.</h1>
          {toast}
          {user && auth !== "New password" ? (
            <>
              {gate ? (
                <Access {...gate} retry={load} />
              ) : (
                <div className="skeleton" />
              )}
              <B variant="outline" onClick={logout}>
                Sign out
              </B>
            </>
          ) : local ? (
            <>
              <p>Explore Westbridge University with a fictional account.</p>
              {[
                "Student · Avery Chen",
                "Teacher · Maya Rao",
                "Administrator · Alex Reed",
              ].map((x, i) => (
                <B
                  className="w-full justify-between mt-3"
                  key={x}
                  onClick={() => {
                    sessionStorage.demo = String(i + 1);
                    setUser(i + 1);
                  }}
                >
                  {x}
                  <ArrowRight size={16} />
                </B>
              ))}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                action(async () => {
                  if (!client) throw Error("Supabase is not configured.");
                  const email = String(f.get("email")),
                    password = String(f.get("password"));
                  const res =
                    auth === "Sign in"
                      ? await client.auth.signInWithPassword({
                          email,
                          password,
                        })
                      : auth === "Register"
                        ? await client.auth.signUp({ email, password })
                        : auth === "New password"
                          ? await client.auth.updateUser({ password })
                          : await client.auth.resetPasswordForEmail(email, {
                              redirectTo: location.origin,
                            });
                  if (res.error) throw res.error;
                  if (["Register", "Recover"].includes(auth))
                    error(
                      "Check your email. New accounts require administrator approval.",
                    );
                  mode("Sign in");
                });
              }}
            >
              {auth !== "New password" && field("email", "Email", "email")}
              {auth !== "Recover" && field("password", "Password", "password")}
              <B disabled={busy}>{auth}</B>
              {["Sign in", "Register", "Recover"]
                .filter((x) => x !== auth)
                .map((x) => (
                  <button type="button" key={x} onClick={() => mode(x)}>
                    {x}
                  </button>
                ))}
            </form>
          )}
        </section>
      </main>
    );
  const { data: d, id } = db,
    me = d.members.find((x) => x.id === id)!,
    org = d.institutions[0],
    admin = me.role === "admin",
    staff = me.role !== "student",
    students = d.members.filter((x) => x.role === "student"),
    teachers = d.members.filter((x) => x.role === "teacher");
  const subjects = d.subjects.slice().reverse(),
    s = subjects.find((x) => x.id === subject)?.id || subjects[0]?.id,
    g = subjects.find((x) => x.id === s);
  const names = new Map(d.members.map((x) => [x.id, x.name])),
    enrolled = new Set(
      d.roster.filter((x) => x.subject === s).map((x) => x.member),
    );
  const who = (i: number) => names.get(i) || "Member",
    sub = (i: number) => subjects.find((x) => x.id === i)?.name,
    roster = students.filter((x) => enrolled.has(x.id));
  const today = day(now),
    target = org.threshold,
    unread = d.alerts.filter((x) => !x.seen),
    done = (i: number) => d.completed.some((x) => x.task === i),
    sent = (i: number) =>
      d.submissions.find((x) => x.task === i && x.student === id),
    grade = (i: number) => d.grades.find((x) => x.submission === i);
  const tasks = d.tasks
      .slice()
      .sort((x, y) => Date.parse(x.due) - Date.parse(y.due)),
    active = tasks.filter((x) => !done(x.id) && !sent(x.id)),
    pinned: Row[] = d.pinned || [],
    counts = d.counts?.[0];
  const events = d.events
      .slice()
      .sort((x, y) => Date.parse(x.start_at) - Date.parse(y.start_at)),
    schedule = events.filter((x) => day(x.start_at) === today),
    next = events.find(
      (x) => Date.parse(x.start_at) > now && x.kind !== "Cancelled",
    );
  const records: Row[] = (d.totals || []).filter((x) => x.subject != null);
  const studentStats = new Map(
    (d.totals || [])
      .filter((x) => x.student != null)
      .map((x) => [x.student, x]),
  );
  const calc = (rows: Row[]) =>
    fromCounts(
      rows.reduce((a, r) => a + r.attended, 0),
      rows.reduce((a, r) => a + r.conducted, 0),
      target,
      attend,
      skip,
    );
  const pager =
    offset > 0 || db.more ? (
      <div className="tabs">
        <B
          variant="outline"
          disabled={!offset}
          onClick={() =>
            setOffset(Math.max(0, offset - (page === 2 ? 20 : 50)))
          }
        >
          Newer
        </B>
        <span>Page {1 + offset / (page === 2 ? 20 : 50)}</span>
        <B
          variant="outline"
          disabled={!db.more}
          onClick={() => setOffset(offset + (page === 2 ? 20 : 50))}
        >
          Older
        </B>
      </div>
    ) : null;
  const total = calc(records),
    color = (v: number | null) =>
      v == null
        ? "gray"
        : v >= target
          ? "var(--green)"
          : v >= target - 10
            ? "var(--orange)"
            : "#e44956";
  const unit = (i: number) => d.units.find((x) => x.id === i),
    section = (i: number) =>
      unit(subjects.find((x) => x.id === i)?.section)?.name;
  function belongs(i: number) {
    let u = unit(subjects.find((x) => x.id === i)?.section);
    while (u) {
      if (u.id === semester) return true;
      u = unit(u.parent);
    }
    return !semester;
  }
  const filtered = records;
  const selector = (
    <select
      aria-label="Subject"
      value={s}
      onChange={(e) => {
        setOffset(0);
        pick(+e.target.value);
        respond(0);
        editEvent(undefined);
        query("");
      }}
    >
      {subjects.map((x) => (
        <option value={x.id} key={x.id}>
          {x.name} · {section(x.id)}
        </option>
      ))}
    </select>
  );
  async function save(a: string, p: Row = {}) {
    if (!navigator.onLine) throw Error("Offline. Reconnect before saving.");
    const f = [
      "settings",
      "member",
      "unit",
      "subject",
      "suspend",
      "enroll",
      "remove",
    ].includes(a)
      ? "manage"
      : [
            "notice",
            "ack",
            "post",
            "seen",
            "mode",
            "pin",
            "delete",
            "restrict",
            "report",
          ].includes(a)
        ? "communicate"
        : ["preferences", "device", "event", "material", "read"].includes(a)
          ? "resources"
          : "academic";
    await request(user, f, a, { subject: s, ...p });
    await load();
  }
  const btn = (label: string, a: string, p: Row = {}, primary = false) => (
    <B
      disabled={!online || busy}
      variant={primary ? "default" : "outline"}
      onClick={() => action(() => save(a, p))}
    >
      {label}
    </B>
  );
  function form(
    a: string,
    title: string,
    content: ReactNode,
    extra: Row = {},
    open = false,
  ) {
    function submit(e: FormEvent<HTMLFormElement>) {
      e.preventDefault();
      const el = e.currentTarget;
      action(async () => {
        if (a === "mark" && JSON.stringify(db?.screen) !== key)
          throw Error("Wait for the selected register to load.");
        const p: Row = { ...extra };
        for (const [k, v] of new FormData(el)) {
          if (typeof v === "string" && v.trim()) p[k] = v.trim();
        }
        for (const box of el.querySelectorAll<HTMLInputElement>(
          "input[type=checkbox]",
        ))
          p[box.name] = box.checked;
        for (const k of ["publish", "due", "expires", "start_at", "end_at"])
          if (p[k]) p[k] = new Date(p[k]).toISOString();
        if (
          p.logo &&
          (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
            !p.logo.startsWith(
              process.env.NEXT_PUBLIC_SUPABASE_URL +
                "/storage/v1/object/public/",
            ))
        )
          throw Error(
            "Use a public logo in the institution’s own Supabase Storage project.",
          );
        const upload = new FormData(el).get("attachment") as File | null;
        if (upload?.size && client) {
          const ext = upload.name.split(".").pop()?.toLowerCase();
          if (
            !ext ||
            !["png", "jpg", "pdf", "docx", "pptx"].includes(ext) ||
            upload.size > 10485760
          )
            throw Error("Use a PDF, DOCX, PPTX, PNG or JPG under 10 MB.");
          const kind = (
            {
              task: "tasks",
              post: "messages",
              material: "materials",
              submit: "submissions",
              notice: "notices",
            } as Row
          )[a];
          const { data: path } = await client
            .rpc("reserve_upload", { kind, ext })
            .throwOnError();
          const r = await client.storage.from("academic").upload(path, upload);
          if (r.error) throw r.error;
          const token = (await client.auth.getSession()).data.session
            ?.access_token;
          const response = await fetch("/api/scan", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "text/plain",
            },
            body: path,
          });
          if (!response.ok)
            throw Error(
              "File not approved. Check the format or ask staff about scanner availability.",
            );
          p.file = path;
        }
        if (a === "preferences") {
          p.hours = [24, 3, 1].filter((h) => p["h" + h]);
          if (p.push && client) {
            if (
              !process.env.NEXT_PUBLIC_VAPID_KEY ||
              !("PushManager" in window)
            )
              throw Error("Push is unavailable.");
            const sub = await (
              await navigator.serviceWorker.ready
            ).pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: process.env.NEXT_PUBLIC_VAPID_KEY,
            });
            await save("device", sub.toJSON());
          }
        }
        if (a === "mark")
          p.rows = Object.fromEntries(
            roster.map((x) => [x.id, p["student" + x.id]]),
          );
        if (a === "zone") {
          if (local) await request(user, "set_zone", a, p);
          else await client!.rpc("set_zone", { zone: p.zone }).throwOnError();
          await load();
        } else await save(a, p);
        if (a === "post") respond(0);
        if (a === "event") editEvent(undefined);
        if (
          a !== "settings" &&
          a !== "preferences" &&
          a !== "mode" &&
          a !== "mark"
        )
          el.reset();
        if (el.parentElement instanceof HTMLDetailsElement)
          el.parentElement.open = false;
      });
    }
    const inner = (
      <form onSubmit={submit}>
        {content}
        <B
          disabled={
            busy ||
            !online ||
            (a === "mark" && JSON.stringify(db?.screen) !== key)
          }
        >
          {title}
        </B>
      </form>
    );
    return open ? (
      inner
    ) : (
      <details>
        <summary>
          <Plus size={16} />
          {title}
        </summary>
        {inner}
      </details>
    );
  }
  function attachment(x: Row) {
    return (
      x.file && (
        <B
          variant="outline"
          onClick={() =>
            action(async () => {
              const res = await client!.storage
                .from("academic")
                .download(x.file);
              if (res.error) throw res.error;
              const a = document.createElement("a");
              a.href = URL.createObjectURL(res.data);
              a.download = "ClassFlow." + x.file.split(".").pop();
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            })
          }
        >
          <Download size={16} />
          Attachment
        </B>
      )
    );
  }
  function eventRow(x: Row) {
    return (
      <div className="row" key={x.id}>
        <div className="times">
          {time(x.start_at)}
          <small>{time(x.end_at)}</small>
        </div>
        {badge(x.subject)}
        <div className="grow">
          <strong>{sub(x.subject)}</strong>
          <small>
            {x.room} · {who(x.teacher)}
          </small>
        </div>
        {x.kind !== "Lecture" ? (
          <em>{x.kind}</em>
        ) : x === next ? (
          <em>Up next</em>
        ) : null}
        {staff && page === 4 && (
          <button
            className="link"
            onClick={() => {
              pick(x.subject);
              editEvent(x);
              window.scrollTo(0, 0);
            }}
          >
            Edit
          </button>
        )}
      </div>
    );
  }
  function taskRow(x: Row) {
    const submission = sent(x.id),
      evaluated = grade(submission?.id),
      late = Date.parse(x.due) < now;
    return (
      <div key={x.id} className="item">
        <div className="row">
          {!staff && !submission && (
            <button
              className={"tick " + (done(x.id) ? "checked" : "")}
              aria-label={(done(x.id) ? "Undo " : "Complete ") + x.title}
              disabled={busy || !online}
              onClick={() =>
                action(() =>
                  save(done(x.id) ? "undo" : "done", {
                    id: x.id,
                    subject: x.subject,
                  }),
                )
              }
            >
              {done(x.id) && <Check size={14} />}
            </button>
          )}
          <button
            className="grow text-left"
            onClick={() => {
              if (!page) {
                change("Active");
                nav(2);
              }
            }}
          >
            <strong>{x.title}</strong>
            <small>
              {sub(x.subject)}
              {staff ? " · " + section(x.subject) : ""}
            </small>
          </button>
          <em
            className={
              (late && !submission) || day(x.due) === today ? "urgent" : ""
            }
          >
            {evaluated
              ? "Graded"
              : submission
                ? "Submitted"
                : late
                  ? "Overdue"
                  : day(x.due) === today
                    ? "Today"
                    : date(x.due)}
          </em>
        </div>
        {page === 2 && (
          <div className="stack">
            <p>{x.body}</p>
            <small>
              {x.priority} priority · Due {stamp(x.due)}{" "}
              {x.marks && "· " + x.marks + " points"}{" "}
              {Date.parse(x.publish) > now && "· Scheduled"}{" "}
              {!x.online && "· Offline submission"}
            </small>
            {attachment(x)}
            {!staff &&
              x.online &&
              !submission &&
              form(
                "submit",
                "Submit work",
                <>
                  {body}
                  {file}
                </>,
                { id: x.id, subject: x.subject },
              )}
            {d.submissions
              .filter((y) => y.task === x.id)
              .map((y) => (
                <article key={y.id}>
                  <strong>
                    {who(y.student)} · {stamp(y.at)}
                  </strong>
                  <p>{y.body}</p>
                  {attachment(y)}
                  {me.role !== "admin" && (
                    <Skills
                      teacher={staff}
                      user={user}
                      id={y.id}
                      text={!!y.body}
                    />
                  )}
                  {grade(y.id) && (
                    <p>
                      Score {grade(y.id)?.score} · {grade(y.id)?.feedback}
                    </p>
                  )}
                  {staff &&
                    form(
                      "grade",
                      "Grade submission",
                      <>
                        {field("score", "Score", "number")}
                        {field("body", "Feedback", "text", "", true)}
                      </>,
                      { subject: x.subject, id: y.id },
                    )}
                </article>
              ))}
          </div>
        )}
      </div>
    );
  }
  function notice(x: Row) {
    return (
      <article key={x.id} className="notice">
        <small>
          <Megaphone size={15} /> {x.emergency ? "EMERGENCY" : "OFFICIAL"} ·{" "}
          {date(x.publish)} {x.pinned && <Pin size={14} />}
        </small>
        <h3>{x.title}</h3>
        <p>{x.body}</p>
        {page === 6 && (
          <>
            <small>
              {who(x.author)} · {unit(x.unit)?.name || "Institution-wide"} ·{" "}
              {stamp(x.publish)}
            </small>
            {attachment(x)}
            {admin ? (
              <small>
                {d.receipts.filter((y) => y.notice === x.id).length}{" "}
                acknowledgements
              </small>
            ) : d.receipts.some((y) => y.notice === x.id) ? (
              <em>Acknowledged</em>
            ) : (
              btn("Acknowledge", "ack", { id: x.id })
            )}
          </>
        )}
      </article>
    );
  }
  const notices = d.notices
    .slice()
    .sort(
      (a, b) =>
        Number(b.emergency) - Number(a.emergency) ||
        Number(b.pinned) - Number(a.pinned),
    );
  const alerts = unread.filter(
    (x) =>
      /Emergency|Cancelled/.test(x.body) ||
      tasks.some(
        (t) =>
          x.key.startsWith("task" + t.id + ":") && !sent(t.id) && !done(t.id),
      ),
  );
  const personal = (i: number) =>
    calc(studentStats.has(i) ? [studentStats.get(i)!] : []);
  const shortages = students.filter((x) => personal(x.id).need > 0);

  const summary = staff ? (
    <div className="metrics">
      {[
        [students.length, "Students", 1],
        [
          admin ? teachers.length : subjects.length,
          admin ? "Teachers" : "Subjects",
          admin ? 8 : 1,
        ],
        [pct(total.pct), "Attendance", 1],
        [shortages.length, "Below target", 1],
        ...(admin
          ? [
              [
                d.units.filter((x) => x.kind === "Department").length,
                "Departments",
                8,
              ],
              [
                d.units.filter((x) => x.kind === "Section").length,
                "Sections",
                8,
              ],
              [subjects.length, "Subjects", 8],
            ]
          : []),
        [counts?.all ?? 0, "Assignments", 2],
        [counts?.pending ?? 0, "To grade", 2],
      ].map(([n, t, i]) => (
        <button key={t} onClick={() => nav(+i)}>
          <small>{t}</small>
          <h1>{n}</h1>
        </button>
      ))}
    </div>
  ) : null;
  function subjectCard(x: Row, rows: Row[]) {
    const z = calc(rows.filter((r) => r.subject === x.id));
    return (
      <div className="item" key={x.id}>
        <div className="row">
          {badge(x.id)}
          <div className="grow">
            <strong>{x.name}</strong>
            <small>
              {staff ? section(x.id) + " · " : ""}
              {z.count} of {z.total} attended
            </small>
          </div>
          <strong style={{ color: color(z.pct) }}>{pct(z.pct)}</strong>
        </div>
        <div className="bar">
          <div
            style={{ width: (z.pct || 0) + "%", background: color(z.pct) }}
          />
        </div>
        {!staff && (z.need || page === 1) ? (
          <small>
            {z.need
              ? z.need === Infinity
                ? "100% is no longer reachable"
                : "Attend the next " + z.need + " to reach " + target + "%"
              : z.total
                ? "Can miss " + z.miss + " classes"
                : "No classes yet"}
            {page === 1 ? " · Forecast " + pct(z.forecast) : ""}
          </small>
        ) : null}
      </div>
    );
  }
  const hero = (
    <button className="hero" onClick={() => nav(1)}>
      <div>
        <span>Overall attendance</span>
        <h1>{pct(total.pct)}</h1>
        <p>
          {total.count} of {total.total} classes attended
        </p>
        <b>
          View attendance <ArrowRight size={15} />
        </b>
      </div>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="51" stroke="#ffffff40" />
        <circle
          cx="60"
          cy="60"
          r="51"
          stroke="white"
          pathLength="100"
          strokeDasharray={(total.pct || 0) + " 100"}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <GraduationCap size={40} />
    </button>
  );
  const timeline = panel(
    "Today’s classes",
    <>
      {next && (
        <div className="next">
          <Clock3 size={16} />
          {sub(next.subject)} in{" "}
          {Math.floor((+new Date(next.start_at) - now) / 3600000)}h{" "}
          {Math.floor((+new Date(next.start_at) - now) / 60000) % 60}m
        </div>
      )}
      {schedule.length ? schedule.map(eventRow) : empty("No classes today")}
    </>,
    () => nav(4),
  );
  const pins = !!(pinned.length + alerts.length) && (
    <section>
      <h2>
        <Pin size={17} /> Pinned reminders
      </h2>
      {pinned.map((x) => (
        <p key={x.id}>
          {x.title} · Due {stamp(x.due)} · Personal only
        </p>
      ))}
      {alerts.slice(0, 3).map((x) => (
        <p key={x.id}>{x.body}</p>
      ))}
    </section>
  );
  const home = (
    <>
      {summary}
      {staff && (
        <div className="flex flex-wrap gap-2">
          {admin ? (
            <B onClick={() => nav(8)}>Manage institution</B>
          ) : (
            <B onClick={() => nav(1)}>Mark attendance</B>
          )}
          <B variant="outline" onClick={() => nav(2)}>
            Create assignment
          </B>
          <B variant="outline" onClick={() => nav(5)}>
            Study materials
          </B>
        </div>
      )}
      <div className="columns">
        <div className="stack">
          {!staff && hero}
          {panel(
            staff ? "Assignments" : "My tasks",
            active.length
              ? active.slice(0, 4).map(taskRow)
              : empty("You’re all caught up"),
            () => {
              change("Active");
              nav(2);
            },
          )}
          {pins}
          {panel(
            "Subject attendance",
            subjects.length
              ? subjects.map((x) => subjectCard(x, records))
              : empty(),
            () => nav(1),
          )}
        </div>
        <div className="stack">
          {timeline}
          {panel(
            "Official notices",
            notices.length ? notice(notices[0]) : empty(),
            () => nav(6),
          )}
          {panel(
            "Group activity",
            d.messages
              .filter((x) => !x.removed)
              .slice(0, 3)
              .map((x) => (
                <button
                  key={x.id}
                  className="row text-left w-full"
                  onClick={() => {
                    pick(x.subject);
                    nav(3);
                  }}
                >
                  {badge(x.subject)}
                  <span className="min-w-0">
                    <strong>{sub(x.subject)}</strong>
                    <small className="truncate">
                      {who(x.author)} · {x.body}
                    </small>
                  </span>
                </button>
              )),
            () => nav(3),
          )}
          <B variant="outline" onClick={() => nav(5)}>
            <FolderOpen size={18} />
            Study materials
          </B>
        </div>
      </div>
    </>
  );
  function attendance() {
    const current = d.sessions.find(
      (x) =>
        x.subject === s &&
        x.day.slice(0, 10) === (markDay || today) &&
        x.slot === slot,
    );
    async function csv() {
      const rows: Row[] = [];
      for (;;) {
        const { history } = await report(user, {
          ...db!.screen,
          view: "export",
          offset: rows.length,
        });
        rows.push(...history);
        if (history.length < 500) break;
      }

      const out = [
        ["Student", "Subject", "Date", "Status"],
        ...rows.map((x) => [who(x.student), sub(x.subject), x.day, x.status]),
      ];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(
          [
            out
              .map((r) =>
                r
                  .map(
                    (v) =>
                      '"' +
                      String(v)
                        .replace(/^([=+@\-\s])/, "'$1")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(","),
              )
              .join("\r\n"),
          ],
          { type: "text/csv" },
        ),
      );
      a.download = "attendance.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    return (
      <>
        {staff &&
          g &&
          panel(
            "Class register",
            <>
              {selector}
              <div className="flex gap-3 my-3">
                <label>
                  Date
                  <input
                    type="date"
                    value={markDay || today}
                    onChange={(e) => markDate(e.target.value)}
                  />
                </label>
                <label>
                  Period
                  <input
                    type="number"
                    min="1"
                    value={slot}
                    onChange={(e) => setSlot(+e.target.value)}
                  />
                </label>
              </div>
              <div
                key={
                  s +
                  ":" +
                  slot +
                  markDay +
                  current?.id +
                  ":" +
                  current?.revision
                }
              >
                {roster.length
                  ? form(
                      "mark",
                      "Save attendance",
                      <>
                        <B
                          type="button"
                          variant="outline"
                          onClick={(e) =>
                            e.currentTarget.form
                              ?.querySelectorAll("select")
                              .forEach((x) => (x.value = "Present"))
                          }
                        >
                          Mark all present
                        </B>
                        {roster.map((x) => (
                          <div key={x.id}>
                            {select(
                              "student" + x.id,
                              x.name,
                              types,
                              d.register?.find(
                                (r) =>
                                  r.student === x.id &&
                                  r.session === current?.id,
                              )?.status,
                            )}
                          </div>
                        ))}
                      </>,
                      {
                        day: markDay || today,
                        slot,
                        revision: current?.revision ?? 0,
                      },
                      true,
                    )
                  : empty("No students assigned")}
              </div>
            </>,
          )}
        <section>
          <header>
            <h2>Attendance report</h2>
            {staff && <B onClick={() => action(csv)}>Export CSV</B>}
          </header>
          <div className="flex flex-wrap gap-3">
            <label>
              Month
              <input
                type="month"
                value={month}
                onChange={(e) => (setOffset(0), period(e.target.value))}
              />
            </label>
            <label>
              Semester
              <select
                value={semester}
                onChange={(e) => (setOffset(0), term(+e.target.value))}
              >
                <option value={0}>All semesters</option>
                {d.units
                  .filter((x) => x.kind === "Semester")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <h1>{pct(calc(filtered).pct)}</h1>
          <p>
            {calc(filtered).count} attended of {calc(filtered).total} · Target{" "}
            {target}%
          </p>
          {!staff && (
            <article>
              <h3>Attendance predictor</h3>
              <p>Upcoming classes per subject</p>
              <div className="flex gap-2">
                {["Attend", "Miss"].map((x, i) => (
                  <label key={x}>
                    {x}
                    <input
                      type="number"
                      min={0}
                      value={i ? skip : attend}
                      onChange={(e) =>
                        (i ? miss : add)(
                          Math.max(0, Math.floor(+e.target.value)),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </article>
          )}
          {subjects
            .filter((x) => belongs(x.id))
            .map((x) => subjectCard(x, filtered))}
          {staff && (
            <>
              <h3>Below target</h3>
              {shortages.map((x) => (
                <p key={x.id}>
                  {x.name} · {pct(personal(x.id).pct)}
                </p>
              ))}
            </>
          )}
        </section>
        {panel(
          "Correction requests",
          d.corrections.length
            ? d.corrections.map((x) => {
                const r = x;
                return (
                  <article key={x.id}>
                    {who(r?.student)} · {sub(r?.subject)} · {r?.day} ·{" "}
                    {r?.status}
                    <p>{x.reason}</p>
                    {x.decision ||
                      (staff
                        ? form(
                            "resolve",
                            "Resolve request",
                            <>
                              {select("decision", "Decision", [
                                "Approved",
                                "Rejected",
                              ])}
                              {select("status", "Correct status", types)}
                            </>,
                            { id: x.id, subject: r?.subject },
                          )
                        : "Pending")}
                  </article>
                );
              })
            : empty(),
        )}
        {panel(
          "History",
          d.history?.length
            ? d.history
                .slice()
                .sort((a, b) => b.day.localeCompare(a.day))
                .map((x) => (
                  <div className="item" key={x.id}>
                    <strong>
                      {sub(x.subject)} · {x.status}
                    </strong>
                    <small>
                      {x.day} · {who(x.student)} · Period {x.slot}
                    </small>
                    {!staff &&
                      form(
                        "correct",
                        "Request correction",
                        field("body", "Reason"),
                        { subject: x.subject, id: x.id },
                      )}
                  </div>
                ))
            : empty(),
        )}
      </>
    );
  }
  function assignments() {
    const tabs = staff
      ? ["Active", "To grade"]
      : [
          "Active",
          "Upcoming",
          "Today",
          "Overdue",
          "Completed",
          "Submitted",
          "Graded",
        ];
    const list = tasks;
    return (
      <>
        {staff && g && (
          <section>
            {selector}
            {form(
              "task",
              "Create assignment",
              <>
                {field("title", "Title")}
                {body}
                {file}
                {field("publish", "Publish at", "datetime-local", "", true)}
                {field("due", "Deadline", "datetime-local")}
                {select("priority", "Priority", ["Normal", "High", "Low"])}
                {field("marks", "Maximum marks", "number", "", true)}
                {check("online", "Online submission", true)}
              </>,
            )}
          </section>
        )}
        {pins}
        <section>
          <div className="tabs">
            {tabs.map((x) => (
              <B
                variant={filter === x ? "default" : "ghost"}
                key={x}
                onClick={() => {
                  setOffset(0);
                  change(x);
                }}
              >
                {x}
              </B>
            ))}
          </div>
          {!staff && (
            <p>Checking a task off is private. Submit your work separately.</p>
          )}
          {list.length ? list.map(taskRow) : empty("No tasks in this view")}
        </section>
      </>
    );
  }
  function groups() {
    const msgs = d.messages.filter((x) => x.subject === s && !x.removed);
    const list = msgs
      .filter((x) => x.body.toLowerCase().includes(search.toLowerCase()))
      .sort((x, y) => Number(y.pinned) - Number(x.pinned));
    return g ? (
      <div key={s} className="stack">
        <section>
          {selector}
          <div className="row">
            <b>{Number(d.unread ?? 0)} unread</b>
            {btn("Mark read", "seen")}
          </div>
          {staff && (
            <>
              {form(
                "mode",
                "Group settings",
                <>
                  {check("locked", "Teachers only", g.locked)}
                  {field("slow", "Slow mode in seconds", "number", g.slow)}
                </>,
              )}
              {roster.length > 0 &&
                form(
                  "restrict",
                  "Manage participation",
                  <>
                    {select("id", "Student", roster)}
                    {select("until", "Restriction", [
                      {
                        id: new Date(now + 3600000).toISOString(),
                        name: "Mute for an hour",
                      },
                      { id: "infinity", name: "Block" },
                      { id: "", name: "Restore" },
                    ])}
                  </>,
                )}
            </>
          )}
          {g.locked && <p>Only staff may post here.</p>}
          {!!reply && (
            <button onClick={() => respond(0)}>
              Replying to {who(msgs.find((x) => x.id === reply)?.author)} ×
            </button>
          )}
          {(!g.locked || staff) &&
            form(
              "post",
              "Send message",
              <>
                {field("body", "Message")}
                {file}
                {staff && check("announcement", "Teacher announcement")}
              </>,
              { id: reply || null },
              true,
            )}
        </section>
        <section>
          <input
            aria-label="Search messages"
            placeholder="Search messages"
            value={search}
            onChange={(e) => (setOffset(0), query(e.target.value))}
          />
          {list.length
            ? list.map((x) => (
                <div className="item" key={x.id}>
                  <strong>
                    {x.pinned ? "Pinned · " : ""}
                    {x.announcement ? "Announcement · " : ""}
                    {who(x.author)}
                  </strong>
                  <small>{stamp(x.at)}</small>
                  {x.reply && (
                    <article>
                      {msgs.find((y) => y.id === x.reply)?.body ||
                        "Previous message"}
                    </article>
                  )}
                  <p>{x.body}</p>
                  {attachment(x)}
                  <div className="tabs">
                    <B
                      variant="ghost"
                      onClick={() => {
                        respond(x.id);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Reply
                    </B>
                    {staff && (
                      <>
                        {btn(x.pinned ? "Unpin" : "Pin", "pin", { id: x.id })}
                        {btn("Delete", "delete", { id: x.id })}
                      </>
                    )}
                  </div>
                  {form("report", "Report message", field("body", "Reason"), {
                    id: x.id,
                  })}
                  {d.reports
                    .filter((y) => y.message === x.id)
                    .map((y) => (
                      <p key={y.id}>Reported · {y.reason}</p>
                    ))}
                </div>
              ))
            : empty("No matching messages")}
        </section>
      </div>
    ) : (
      empty("No groups assigned")
    );
  }
  function timetable() {
    const start = new Date(now);
    start.setDate(
      start.getDate() +
        week * (daily ? 1 : 7) -
        (daily ? 0 : (start.getDay() + 6) % 7),
    );
    const dt = (v: string) =>
      v ? day(v) + "T" + new Date(v).toTimeString().slice(0, 5) : "";
    return (
      <>
        {staff && g && (
          <section key={edit?.id || s}>
            {selector}
            {form(
              "event",
              edit ? "Save changes" : "Schedule class",
              <>
                {select(
                  "kind",
                  "Type",
                  [
                    "Lecture",
                    "Lab",
                    "Exam",
                    "Cancelled",
                    "Rescheduled",
                    "Substitute",
                  ],
                  edit?.kind,
                )}
                {select("teacher", "Teacher", teachers, edit?.teacher)}
                {field("room", "Room", "text", edit?.room)}
                {field(
                  "start_at",
                  "Start",
                  "datetime-local",
                  dt(edit?.start_at),
                )}
                {field("end_at", "End", "datetime-local", dt(edit?.end_at))}
              </>,
              { id: edit?.id },
              !!edit,
            )}
            {edit && (
              <B variant="ghost" onClick={() => editEvent(undefined)}>
                Discard
              </B>
            )}
          </section>
        )}
        <div className="tabs">
          <B variant="outline" onClick={() => shift(week - 1)}>
            Previous
          </B>
          <B
            onClick={() => {
              view(!daily);
              shift(0);
            }}
          >
            {daily ? "Show week" : "Show day"}
          </B>
          <B variant="outline" onClick={() => shift(week + 1)}>
            Next
          </B>
        </div>
        {Array.from({ length: daily ? 1 : 7 }, (_, i) => {
          const dt = new Date(start);
          dt.setDate(dt.getDate() + i);
          const rows = events.filter((x) => day(x.start_at) === day(dt));
          return (
            <div key={i}>
              {panel(
                dt.toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                }),
                rows.length ? rows.map(eventRow) : empty("No classes"),
              )}
            </div>
          );
        })}
      </>
    );
  }
  const materials = g ? (
    <section key={s}>
      {selector}
      {staff &&
        form(
          "material",
          "Add material",
          <>
            {field("title", "Title")}
            {field("chapter", "Chapter")}
            {field("topic", "Topic")}
            {field("link", "HTTPS reference", "url", "", !local)}
            {file}
          </>,
        )}
      {d.materials.some((x) => x.subject === s)
        ? d.materials
            .filter((x) => x.subject === s)
            .map((x) => (
              <article key={x.id}>
                <small>
                  {x.chapter} · {x.topic}
                </small>
                <h3>{x.title}</h3>
                {x.link && (
                  <a
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                    href={x.link}
                  >
                    Open reference <ArrowRight size={15} />
                  </a>
                )}
                {attachment(x)}
              </article>
            ))
        : empty()}
    </section>
  ) : (
    empty()
  );
  const official = (
    <section>
      {admin &&
        form(
          "notice",
          "Publish notice",
          <>
            {select("id", "Audience", [
              { id: "", name: "Entire institution" },
              ...d.units,
            ])}
            {field("title", "Title")}
            {body}
            {check("pinned", "Pin notice")}
            {check("emergency", "Emergency")}
            {field("publish", "Publish at", "datetime-local", "", true)}
            {field("expires", "Expires", "datetime-local", "", true)}
            {file}
          </>,
        )}
      {notices.length ? notices.map(notice) : empty()}
    </section>
  );
  const pref = d.preferences[0];
  const notifications = (
    <section>
      {form(
        "preferences",
        "Reminder settings",
        <>
          {[24, 3, 1].map((h) => (
            <div key={h}>
              {check(
                "h" + h,
                h + " hours before deadline",
                (pref?.hours || [24, 3, 1]).includes(h),
              )}
            </div>
          ))}
          {!local && check("push", "Enable push on this device", pref?.push)}
        </>,
      )}
      {btn("Mark all read", "read")}
      {d.alerts.length
        ? d.alerts.map((x) => (
            <div className="row" key={x.id}>
              <div className="grow">
                <strong>{x.body}</strong>
                <small>{stamp(x.at)}</small>
              </div>
              {!x.seen && btn("Read", "read", { id: x.id })}
            </div>
          ))
        : empty()}
    </section>
  );
  function management() {
    const people = d.members.filter((x) =>
      x.name.toLowerCase().includes(personFilter.toLowerCase()),
    );
    return (
      admin && (
        <>
          {summary}
          <section>
            <h2>Institution</h2>
            {form(
              "zone",
              "Reminder time zone",
              field("zone", "IANA time zone", "text", org.timezone),
            )}
            {form(
              "settings",
              "Update settings",
              <>
                {field("name", "Name", "text", org.name)}
                {field("logo", "Logo URL", "url", org.logo || "", true)}
                {field("threshold", "Attendance target (%)", "number", target)}
                {check("late", "Count late as attended", org.late_counts)}
                {field(
                  "retention",
                  "Audit and alert retention (days)",
                  "number",
                  org.retention,
                )}
              </>,
            )}
            {form(
              "unit",
              "Add academic unit",
              <>
                {select("kind", "Type", [
                  "Department",
                  "Course",
                  "Year",
                  "Semester",
                  "Section",
                ])}
                {field("name", "Name")}
                {select("id", "Parent", [
                  { id: "", name: "Institution" },
                  ...d.units,
                ])}
              </>,
            )}
            {form(
              "subject",
              "Add subject",
              <>
                {field("name", "Name")}
                {select(
                  "id",
                  "Section",
                  d.units.filter((x) => x.kind === "Section"),
                )}
              </>,
            )}
            {d.units.map((x) => (
              <p key={x.id}>
                {x.kind} · {x.name}{" "}
                {unit(x.parent) && " / " + unit(x.parent)?.name}
              </p>
            ))}
          </section>
          <section>
            <h2>People</h2>
            <input
              aria-label="Find a member"
              placeholder="Find a member"
              value={personFilter}
              onChange={(e) => {
                findPerson(e.target.value);
                peoplePage(0);
              }}
            />
            {form(
              "member",
              "Approve verified account",
              <>
                {field("email", "Verified email", "email")}
                {!local && field("proof", "Applicant approval code")}
                {field("name", "Full name")}
                {select("role", "Role", ["student", "teacher", "admin"])}
                {field("title", "Position", "text", "", true)}
              </>,
            )}
            {g && (
              <>
                {selector}
                {form(
                  "enroll",
                  "Assign to subject",
                  select(
                    "id",
                    "Person",
                    people
                      .slice(peopleOffset, peopleOffset + 50)
                      .filter((x) => !enrolled.has(x.id)),
                  ),
                )}
              </>
            )}
            <div className="tabs">
              <B
                disabled={!peopleOffset}
                variant="outline"
                onClick={() => peoplePage(peopleOffset - 50)}
              >
                Previous members
              </B>
              <B
                disabled={peopleOffset + 50 >= people.length}
                variant="outline"
                onClick={() => peoplePage(peopleOffset + 50)}
              >
                Next members
              </B>
            </div>
            {people.slice(peopleOffset, peopleOffset + 50).map((x) => (
              <div className="row flex-wrap" key={x.id}>
                <div className="grow">
                  {x.name}
                  <small>{x.title || x.role}</small>
                </div>
                {enrolled.has(x.id) &&
                  btn("Remove from class", "remove", { id: x.id })}
                {id !== x.id &&
                  btn(x.active ? "Suspend" : "Restore", "suspend", {
                    id: x.id,
                  })}
              </div>
            ))}
          </section>
          {panel(
            "Audit & moderation",
            d.audit.map((x) => (
              <div key={x.id} className="item">
                {who(x.actor)} · {x.action} · {sub(x.target)}
                <small>
                  {stamp(x.at)} {x.details && JSON.stringify(x.details)}
                </small>
              </div>
            )),
          )}
        </>
      )
    );
  }
  const profile = (
    <section>
      <h2>{me.name}</h2>
      <p>
        {me.title || me.role} · {org.name}
      </p>
      <p>Attendance requirement · {target}%</p>
      {!staff && <Portfolio user={user} />}
      <article>
        <h3>Offline class times</h3>
        <p>
          Save the next 7 days of start and end times on this device. No
          subjects, names, rooms or grades are stored. Anyone using this browser
          can see the times until you clear them or sign out.
        </p>
        <div className="tabs">
          <B
            variant="outline"
            onClick={() => {
              localStorage.classTimes = JSON.stringify(
                events
                  .filter(
                    (x) =>
                      x.kind !== "Cancelled" &&
                      Date.parse(x.start_at) > now &&
                      Date.parse(x.start_at) < now + 604800000,
                  )
                  .map((x) => stamp(x.start_at) + " – " + time(x.end_at)),
              );
              error("Class times saved on this device.");
            }}
          >
            Save times
          </B>
          <B
            variant="outline"
            onClick={() => {
              localStorage.removeItem("classTimes");
              error("Saved times cleared.");
            }}
          >
            Clear times
          </B>
        </div>
      </article>
      {install && <B onClick={() => install.prompt()}>Install ClassFlow</B>}
      <B variant="outline" onClick={logout}>
        <LogOut size={16} />
        Sign out
      </B>
    </section>
  );
  function link(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "selected" : ""}
        onClick={() => nav(i)}
      >
        <Icon size={19} />
        {pages[i]}
        {i === 2 && counts?.active > 0 && <em>{counts.active}</em>}
      </button>
    );
  }
  const content = [
    () => home,
    attendance,
    assignments,
    groups,
    timetable,
    () => materials,
    () => official,
    () => notifications,
    management,
    () => profile,
  ];
  const avatar = (
    <span className="avatar">
      {me.name
        .split(" ")
        .map((x: string) => x[0])
        .slice(0, 2)}
    </span>
  );
  return (
    <div className={dark ? "dark shell" : "shell"}>
      {toast}
      {menu && (
        <button
          aria-label="Close"
          className="scrim"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "show" : ""}>
        {logo}
        <div className="school">
          {process.env.NEXT_PUBLIC_SUPABASE_URL &&
          org.logo?.startsWith(
            process.env.NEXT_PUBLIC_SUPABASE_URL + "/storage/v1/object/public/",
          ) ? (
            <span
              className="schoolLogo"
              style={{
                backgroundImage: "url(" + JSON.stringify(org.logo) + ")",
              }}
            />
          ) : (
            <GraduationCap size={22} />
          )}
          <div>
            {org.name}
            <small>{me.title || me.role} portal</small>
          </div>
        </div>
        <nav>
          <small>Workspace</small>
          {[0, 1, 2, 3, 4, 5].map(link)}
          <small>Updates</small>
          {[6, 7, ...(admin ? [8] : [])].map(link)}
        </nav>
        <button className="person" onClick={() => nav(9)}>
          {avatar}
          <div>
            {me.name}
            <small>{me.role}</small>
          </div>
          <ChevronRight size={16} />
        </button>
      </aside>
      <main className="workspace">
        <div className="top">
          <button
            aria-label="Open menu"
            className="hamb"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <b>{page ? pages[page] : "Dashboard"}</b>
          <div className="grow" />
          <button
            aria-label="Toggle theme"
            onClick={() => {
              theme(!dark);
              localStorage.theme = dark ? "light" : "dark";
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button aria-label="Open notifications" onClick={() => nav(7)}>
            <Bell />
            {!!unread.length && <i />}
          </button>
          <button aria-label="Profile" onClick={() => nav(9)}>
            {avatar}
          </button>
        </div>
        {!online && (
          <p role="alert">
            Offline · Viewing the last loaded data. Reconnect to save.
          </p>
        )}
        <motion.div
          className="content stack"
          key={page}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          <header>
            <div>
              <h1>
                {page ? pages[page] : "Hello, " + me.name.split(" ")[0] + "!"}
              </h1>
              {!page && <p>Here’s your classroom overview for today.</p>}
            </div>
            <button className="date" onClick={() => nav(4)}>
              <CalendarDays size={17} />
              {new Date(now).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </button>
          </header>
          {db.screen.page === page ? (
            content[page]()
          ) : (
            <div className="skeleton" />
          )}{" "}
          {[1, 2, 3, 7, 8].includes(page) && pager}
        </motion.div>
      </main>
      <nav className="bottom">{[0, 1, 2, 3, 9].map(link)}</nav>
    </div>
  );
}

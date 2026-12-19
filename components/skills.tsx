"use client";
import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { client, local, request, Row } from "../lib/data";
import { Button as B } from "./ui/button";

async function call(user: number, a: string, p: Row) {
  if (local) return request(user, "portfolio", a, p);
  return (await client!.rpc("portfolio", { a, p }).throwOnError()).data;
}
export function Skills({
  user,
  id,
  teacher,
  text,
}: {
  user: number;
  id: number;
  teacher: boolean;
  text: boolean;
}) {
  const [record, set] = useState<Row>(),
    [labels, edit] = useState(""),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  async function run(a: string) {
    wait(true);
    note("");
    try {
      if (a === "ai") {
        const token = (await client!.auth.getSession()).data.session
          ?.access_token;
        const res = await fetch("/api/skills", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({ id }),
        });
        const result = await res.json();
        if (result.error) throw Error(result.error);
        edit(result.skills);
        note("Review the suggestions before sending them to your teacher.");
        return;
      }
      const row = await call(user, a, { id, skills: labels });
      set(row);
      edit(row.skills || row.proposal || "");
      if (a === "propose") note("Sent for teacher review.");
      if (a === "verify")
        note("Verified and added to the student's portfolio.");
      if (a === "withdraw") note("Verification withdrawn.");
    } catch (e) {
      note((e as Row).message || "Please try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack py-2">
      <B
        variant="outline"
        disabled={busy}
        onClick={() => (record ? set(undefined) : run("read"))}
      >
        {record
          ? "Close skills"
          : teacher
            ? "Review skills"
            : "Add or view skills"}
      </B>
      {record && (
        <>
          {record.skills ? (
            <strong>Verified · {record.skills}</strong>
          ) : record.proposal ? (
            <p>Student suggestion · {record.proposal}</p>
          ) : null}
          {(teacher || !record.skills) && (
            <>
              <label>
                Skills demonstrated
                <input
                  value={labels}
                  maxLength={150}
                  placeholder="e.g. Python, data analysis"
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              {!teacher && text && !local && (
                <>
                  <small>
                    Optional · Send up to 3,000 characters of your submitted
                    text to Google Gemini once. Avoid personal details. You can
                    enter skills yourself for free.
                  </small>
                  <B
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("ai")}
                  >
                    Send text to Gemini
                  </B>
                </>
              )}
              {teacher && (
                <small>
                  Confirm only skills shown in the work. Changes revoke shared
                  links.
                </small>
              )}
              <B
                disabled={busy || !labels.trim()}
                onClick={() => run(teacher ? "verify" : "propose")}
              >
                {teacher ? "Verify skills" : "Send for review"}
              </B>
              {record.mine && (
                <B
                  variant="outline"
                  disabled={busy}
                  onClick={() => run("withdraw")}
                >
                  Withdraw verification
                </B>
              )}
            </>
          )}
        </>
      )}
      {msg && <small role="status">{msg}</small>}
    </div>
  );
}

export function Portfolio({ user }: { user: number }) {
  const [rows, set] = useState<Row[]>([]),
    [msg, note] = useState("Loading skills…"),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    call(user, "list", {})
      .then((data) => {
        if (active) {
          set(data);
          note("");
        }
      })
      .catch(() => {
        if (active) note("Could not load skills.");
      });
    return () => {
      active = false;
    };
  }, [user]);
  async function update(a: string, id: number) {
    wait(true);
    note("");
    try {
      const result = await call(
        user,
        a,
        a === "list" ? { before: id } : { id },
      );
      set((old) =>
        a === "list"
          ? [...old.slice(0, -1), ...result]
          : old.map((row) =>
              row.id === id ? { ...row, token: result.token } : row,
            ),
      );
    } catch {
      note("Unable to update. Reopen Profile to refresh.");
    } finally {
      wait(false);
    }
  }
  return (
    <article className="stack min-w-0">
      <h3>Skill portfolio</h3>
      <p>
        Ask for review from Tasks → Submitted or Graded. Only you choose which
        verified records to share.
      </p>
      {rows.length > 0 && (
        <small>
          Anyone with a link can see the skills, institution and review date.
          Keep personal details out of skill names.
        </small>
      )}
      {rows.slice(0, rows.length > 20 ? -1 : undefined).map((row) => {
        const url = location.origin + "/verify#" + row.token;
        return (
          <div
            className="stack border-t border-[var(--line)] pt-3 break-words"
            key={row.id}
          >
            <small>
              {row.title} ·{" "}
              {row.skills ? "Verified " + row.reviewed : "Awaiting review"}
            </small>
            <strong>{row.skills || row.proposal}</strong>
            {row.token && (
              <>
                <QRCodeSVG
                  value={url}
                  size={160}
                  marginSize={4}
                  title="Scan to verify skills"
                />
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-violet-600 underline"
                >
                  Preview verification
                </a>
                <input
                  readOnly
                  aria-label="Verification link"
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
                <B
                  variant="outline"
                  onClick={() =>
                    navigator.clipboard.writeText(url).then(
                      () => note("Link copied."),
                      () => note("Select and copy the link above."),
                    )
                  }
                >
                  Copy link
                </B>
                {local && (
                  <small>Local demo link. Open on this computer only.</small>
                )}
              </>
            )}
            {row.skills && (
              <B
                disabled={busy}
                variant="outline"
                onClick={() => update(row.token ? "hide" : "share", row.id)}
              >
                {row.token ? "Revoke link" : "Create link and QR code"}
              </B>
            )}
          </div>
        );
      })}
      {rows.length > 20 && (
        <B
          disabled={busy}
          onClick={() => update("list", rows[rows.length - 2].id)}
        >
          More skills
        </B>
      )}
      {msg && <small role="status">{msg}</small>}
    </article>
  );
}

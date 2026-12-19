"use client";
import { useEffect, useState } from "react";
import { client, local, request, Row } from "../../lib/data";
export default function Verify() {
  const [record, set] = useState<Row | null>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const code = location.hash.slice(1);
    if (!/^[0-9a-f-]{36}$/i.test(code)) {
      set(null);
      return;
    }
    async function load() {
      try {
        set(
          local
            ? await request(1, "verify_skill", "read", { code })
            : (await client!.rpc("verify_skill", { code }).throwOnError()).data,
        );
      } catch {
        fail(true);
      }
    }
    void load();
    window.addEventListener("hashchange", reload);
    function reload() {
      location.reload();
    }
    return () => window.removeEventListener("hashchange", reload);
  }, []);
  return (
    <main className="mx-auto max-w-lg px-6 py-20 break-words">
      <strong className="text-violet-600">
        ClassFlow · Skill verification
      </strong>
      {failed ? (
        <p>Unable to check this record. Try again later.</p>
      ) : record ? (
        <article>
          <h1>Teacher-verified skills</h1>
          <h2>{record.skills}</h2>
          <p>
            {record.institution} · {record.date}
          </p>
          <p>
            This record confirms a teacher reviewed submitted work. Student
            identity and the work itself are private.
          </p>
        </article>
      ) : (
        <p>
          {record === null
            ? "This link is invalid or no longer shared."
            : "Checking record…"}
        </p>
      )}
      {local && <p>Demo only · Fictional classroom</p>}
    </main>
  );
}

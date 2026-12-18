"use client";
import { useState } from "react";
import { client } from "../lib/data";
import { Button } from "./ui/button";
export default function Access({
  state,
  code,
  retry,
}: {
  state: string;
  code?: string;
  retry: () => void;
}) {
  const [factor, setFactor] = useState(""),
    [secret, setSecret] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(pin: string) {
    if (!client) return;
    setBusy(true);
    try {
      if (!factor) {
        const factors = await client.auth.mfa.listFactors();
        if (factors.error) throw factors.error;
        const id = factors.data.totp[0]?.id;
        if (id) {
          setFactor(id);
          return;
        }
        const setup = await client.auth.mfa.enroll({ factorType: "totp" });
        if (setup.error) throw setup.error;
        setFactor(setup.data.id);
        setSecret(setup.data.totp.secret);
        return;
      }
      const result = await client.auth.mfa.challengeAndVerify({
        factorId: factor,
        code: pin,
      });
      if (result.error) throw result.error;
      setSecret("");
      retry();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (state !== "mfa")
    return (
      <article>
        {state === "approval" ? (
          <>
            <p>
              Share this one-time code only with your institution’s verified
              administrator. It expires after 24 hours.
            </p>
            <code>{code}</code>
          </>
        ) : (
          <p>
            {state === "suspended"
              ? "Account suspended. Contact your institution."
              : "Verify your email to continue."}
          </p>
        )}
        <Button onClick={retry}>Check again</Button>
      </article>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(String(new FormData(e.currentTarget).get("pin")));
      }}
    >
      <h2>Staff verification</h2>
      {secret && (
        <>
          <p>
            Enter this private setup key in your authenticator. Never share it.
          </p>
          <code>{secret}</code>
        </>
      )}
      {factor && (
        <input
          name="pin"
          aria-label="Authenticator code"
          required
          inputMode="numeric"
          pattern="[0-9]{6}"
          placeholder="Six-digit code"
        />
      )}
      <Button disabled={busy}>
        {factor ? "Verify" : "Use authenticator app"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="login">
      <section>
        <h2>Unable to display the classroom</h2>
        <button className="link" onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}

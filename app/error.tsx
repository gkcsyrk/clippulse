"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>The campaign could not be loaded</h1>
      <p className="muted">Check the Supabase settings, then try again.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}

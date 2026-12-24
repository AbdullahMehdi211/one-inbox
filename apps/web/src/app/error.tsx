'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="error-boundary-page">
      <section className="error-boundary-card" role="alert">
        <p className="eyebrow">ONE INBOX</p>
        <h1>Something went wrong.</h1>
        <p className="muted">Your workspace could not be displayed. Try loading it again.</p>
        <button className="button primary" onClick={() => reset()}>Try again</button>
      </section>
    </main>
  );
}

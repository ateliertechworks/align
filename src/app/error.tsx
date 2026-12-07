'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="main min-h-dvh">
      <div className="empty">
        <h1 className="text-ink">Something went wrong</h1>
        <p>The page could not be loaded. Please try again.</p>
        <button className="btn" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}

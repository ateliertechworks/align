import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="main min-h-dvh">
      <div className="empty">
        <h1 className="text-ink">Page not found</h1>
        <p>This page does not exist, or you do not have access to it.</p>
        <Link className="btn" href="/">Go to start page</Link>
      </div>
    </main>
  );
}

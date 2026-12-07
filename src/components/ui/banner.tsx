import type { ReactNode } from 'react';

/** Page title on a piece of the illustrated map. */
export const Banner = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <header className="welcome">
    <div className="stack gap-2"><h1>{title}</h1>{children}</div>
    {action && <div className="row">{action}</div>}
  </header>
);

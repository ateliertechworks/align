'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/lib/utils';

export function WorkspaceTabs({ projectId }: { projectId: string }) {
  const path = usePathname();
  return (
    <nav className="tabs pill" aria-label="Project">
      {[['analyzer', 'Requirement Analyzer'], ['review', 'Live Project Review']].map(([k, label]) => {
        const on = path.endsWith(`/${k}`);
        return <Link key={k} href={`/projects/${projectId}/${k}`} className={cx('tab', on && 'on')} aria-current={on ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}

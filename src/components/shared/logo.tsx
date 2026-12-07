import { APP_NAME } from '@/lib/config';

/** Two lines of a message: one marked, one still blank. */
export const LogoMark = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="8" fill="#e5aa35" /><path d="M9 12h14" stroke="#22384f" strokeWidth="5" strokeLinecap="round" /><path d="M9 20h14" stroke="#22384f" strokeWidth="5" strokeLinecap="round" /></svg>
);
export const Logo = () => <span className="logo"><LogoMark /><b>{APP_NAME}</b></span>;

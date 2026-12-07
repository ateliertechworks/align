export default function Loading() {
  return (
    <div className="stack flex-1 animate-pulse" role="status" aria-label="Loading">
      <div className="h-8 w-56 rounded-lg bg-line" /><div className="h-24 rounded-[10px] bg-line" /><div className="flex-1 rounded-[10px] bg-line" />
    </div>
  );
}

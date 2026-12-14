// Shown instantly while a page's data loads.
export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-7 w-48 rounded bg-slate-200" />
      <div className="grid md:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-slate-200" />)}</div>
      <div className="h-64 rounded-xl bg-slate-200" />
    </div>
  );
}

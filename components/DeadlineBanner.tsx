"use client";

import type { Project } from "@/lib/types";
import { dDayLabel, daysBetween, todayISO } from "@/lib/utils";

export default function DeadlineBanner({ projects }: { projects: Project[] }) {
  const upcoming = projects
    .filter((p) => p.deadline)
    .map((p) => ({ ...p, diff: daysBetween(todayISO(), p.deadline!) }))
    .filter((p) => p.diff >= -7 && p.diff <= 30)
    .sort((a, b) => a.diff - b.diff);

  if (upcoming.length === 0) return null;

  return (
    <div className="card flex flex-wrap items-center gap-2 border-rose-200 bg-rose-50/50 p-3">
      <span className="text-xs font-semibold text-rose-700">🚩 임박 마감</span>
      {upcoming.map((p) => (
        <span
          key={p.id}
          className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs shadow-sm"
        >
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: p.color }}
          />
          <span className="font-medium text-slate-900">{p.name}</span>
          <span
            className={`font-semibold ${
              p.diff < 0
                ? "text-slate-400"
                : p.diff <= 3
                ? "text-red-600"
                : p.diff <= 7
                ? "text-amber-600"
                : "text-slate-600"
            }`}
          >
            {dDayLabel(p.deadline!)}
          </span>
        </span>
      ))}
    </div>
  );
}

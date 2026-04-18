"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { addDaysISO, todayISO, daysBetween, formatKorean } from "@/lib/utils";
import type { Project, Task } from "@/lib/types";

type Props = {
  mode: "week" | "month";
  date: string;
  from: string;
  to: string;
  tasks: Task[];
  projects: Project[];
};

export default function ReportView({
  mode,
  date,
  from,
  to,
  tasks,
  projects,
}: Props) {
  const router = useRouter();

  const projectById = useMemo(() => {
    const m: Record<string, Project> = {};
    for (const p of projects) m[p.id] = p;
    return m;
  }, [projects]);

  function go(newMode: "week" | "month", newDate: string) {
    router.push(`/report?mode=${newMode}&date=${newDate}`);
  }

  function shiftPeriod(delta: number) {
    const step = mode === "week" ? 7 : 30;
    go(mode, addDaysISO(date, step * delta));
  }

  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const carried = tasks.filter((t) => t.carried_over).length;
  const rate = total === 0 ? 0 : Math.round((done / total) * 100);

  const days = useMemo(() => {
    const count = daysBetween(from, to) + 1;
    return Array.from({ length: count }, (_, i) => addDaysISO(from, i));
  }, [from, to]);

  const byDate = useMemo(() => {
    const m: Record<string, Task[]> = {};
    for (const t of tasks) {
      if (!m[t.date]) m[t.date] = [];
      m[t.date].push(t);
    }
    return m;
  }, [tasks]);

  const projectAgg = useMemo(() => {
    const m: Record<string, { name: string; color: string; total: number; done: number }> = {};
    for (const t of tasks) {
      const key = t.project_id ?? "__none__";
      const name = t.project_id
        ? projectById[t.project_id]?.name ?? "(삭제됨)"
        : "(미지정)";
      const color = t.project_id ? projectById[t.project_id]?.color ?? "#cbd5e1" : "#cbd5e1";
      if (!m[key]) m[key] = { name, color, total: 0, done: 0 };
      m[key].total++;
      if (t.done) m[key].done++;
    }
    return Object.values(m).sort((a, b) => b.total - a.total);
  }, [tasks, projectById]);

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            onClick={() => go("week", date)}
            className={`rounded px-3 py-1 text-sm font-medium transition ${
              mode === "week" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"
            }`}
          >
            주간
          </button>
          <button
            onClick={() => go("month", date)}
            className={`rounded px-3 py-1 text-sm font-medium transition ${
              mode === "month" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"
            }`}
          >
            월간
          </button>
        </div>
        <button className="btn" onClick={() => shiftPeriod(-1)}>
          ← 이전
        </button>
        <button className="btn" onClick={() => shiftPeriod(1)}>
          다음 →
        </button>
        <button className="btn" onClick={() => go(mode, todayISO())}>
          오늘
        </button>
        <div className="ml-auto text-sm font-medium text-slate-700">
          {from} ~ {to}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniCard label="전체 항목" value={total} />
        <MiniCard label="완료" value={done} color="text-emerald-600" />
        <MiniCard label="이월" value={carried} color="text-amber-600" />
        <MiniCard label="달성률" value={`${rate}%`} color="text-blue-600" />
      </div>

      {projectAgg.length > 0 && (
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            프로젝트별 요약
          </h3>
          <ul className="space-y-2">
            {projectAgg.map((p) => {
              const r = p.total === 0 ? 0 : Math.round((p.done / p.total) * 100);
              return (
                <li key={p.name} className="flex items-center gap-3 text-sm">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="w-32 truncate font-medium text-slate-900">{p.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(p.done / Math.max(1, p.total)) * 100}%`,
                        backgroundColor: p.color,
                      }}
                    />
                  </div>
                  <span className="w-20 text-right text-xs text-slate-500">
                    {p.done}/{p.total} ({r}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {mode === "week" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {days.map((d) => {
            const ts = byDate[d] ?? [];
            const dayDone = ts.filter((t) => t.done).length;
            const dt = new Date(d);
            const weekday = ["일", "월", "화", "수", "목", "금", "토"][dt.getDay()];
            const isToday = d === todayISO();
            return (
              <div
                key={d}
                className={`card p-3 ${isToday ? "ring-2 ring-blue-400" : ""}`}
              >
                <div className="mb-2 flex items-baseline justify-between">
                  <div>
                    <div className="text-xs text-slate-500">{weekday}</div>
                    <div className="text-sm font-semibold text-slate-900">
                      {dt.getMonth() + 1}/{dt.getDate()}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    {dayDone}/{ts.length}
                  </div>
                </div>
                {ts.length === 0 ? (
                  <div className="py-4 text-center text-[11px] text-slate-400">
                    -
                  </div>
                ) : (
                  <ul className="space-y-1">
                    {ts.map((t) => {
                      const proj = t.project_id ? projectById[t.project_id] : null;
                      return (
                        <li
                          key={t.id}
                          className={`flex items-start gap-1.5 text-xs ${
                            t.done ? "text-slate-400 line-through" : "text-slate-700"
                          }`}
                        >
                          {proj && (
                            <span
                              className="mt-1 inline-block h-2 w-2 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: proj.color }}
                            />
                          )}
                          <span className="truncate">{t.content || "(비어있음)"}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {days.map((d) => {
              const ts = byDate[d] ?? [];
              if (ts.length === 0) return null;
              const dayDone = ts.filter((t) => t.done).length;
              return (
                <li key={d} className="p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-sm font-semibold text-slate-900">
                      {formatKorean(d)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {dayDone}/{ts.length} 완료
                    </div>
                  </div>
                  <ul className="space-y-1">
                    {ts.map((t) => {
                      const proj = t.project_id ? projectById[t.project_id] : null;
                      return (
                        <li
                          key={t.id}
                          className="flex items-center gap-2 text-sm"
                        >
                          <span
                            className={`inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${
                              t.done
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {t.done && (
                              <svg
                                className="h-3 w-3"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.7 5.3a1 1 0 010 1.4l-7 7a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L9 11.6l6.3-6.3a1 1 0 011.4 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </span>
                          {proj && (
                            <span
                              className="inline-block h-2 w-2 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: proj.color }}
                            />
                          )}
                          <span
                            className={
                              t.done ? "text-slate-400 line-through" : "text-slate-800"
                            }
                          >
                            {t.content || <span className="text-slate-400">(비어있음)</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function MiniCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${color ?? "text-slate-900"}`}>
        {value}
      </div>
    </div>
  );
}

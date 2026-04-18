"use client";

import { useEffect, useMemo, useState } from "react";
import type { Project, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

const TL_START = 9;
const TL_END = 18;
const TL_HOURS = TL_END - TL_START;

function timePercent(time: string): number | null {
  const [h, m] = time.split(":").map(Number);
  const minutes = h * 60 + m;
  const startMin = TL_START * 60;
  const endMin = TL_END * 60;
  if (minutes < startMin || minutes > endMin) return null;
  const totalMin = TL_HOURS * 60;
  return ((minutes - startMin) / totalMin) * 100;
}

type Packed = { task: Task; lane: number; left: number; width: number };

function packLanes(tasks: Task[]): { packed: Packed[]; laneCount: number } {
  const sorted = [...tasks]
    .filter((t) => t.time_start && timePercent(t.time_start) !== null)
    .sort((a, b) => (a.time_start ?? "").localeCompare(b.time_start ?? ""));
  const laneEnds: number[] = [];
  const out: Packed[] = [];
  const MIN_GAP = 8;
  for (const t of sorted) {
    const left = timePercent(t.time_start!);
    if (left === null) continue;
    let lane = laneEnds.findIndex((end) => end <= left);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = left + MIN_GAP;
    out.push({ task: t, lane, left, width: 0 });
  }
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    let nextLeft: number | null = null;
    for (let j = i + 1; j < out.length; j++) {
      if (out[j].lane === cur.lane) {
        nextLeft = out[j].left;
        break;
      }
    }
    const raw = nextLeft != null ? nextLeft - cur.left - 0.5 : 100 - cur.left;
    cur.width = Math.max(3, Math.min(raw, 20));
  }
  return { packed: out, laneCount: Math.max(1, laneEnds.length) };
}

export default function PersonalTimeline({
  tasks,
  projects,
}: {
  tasks: Task[];
  projects: Project[];
}) {
  const [nowPct, setNowPct] = useState<number | null>(null);
  const [nowLabel, setNowLabel] = useState<string>("");

  useEffect(() => {
    function update() {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      setNowLabel(`${hh}:${mm}`);
      setNowPct(timePercent(`${hh}:${mm}`));
    }
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  const projectById = useMemo(() => {
    const m: Record<string, Project> = {};
    for (const p of projects) m[p.id] = p;
    return m;
  }, [projects]);

  const { packed, laneCount } = useMemo(() => packLanes(tasks), [tasks]);
  const rowHeight = Math.max(1, laneCount) * 22 + 8;
  const hours = Array.from({ length: TL_HOURS + 1 }, (_, i) => TL_START + i);

  return (
    <div className="card p-3">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>내 오늘 타임라인</span>
        {nowPct !== null && (
          <span className="text-blue-600">지금 {nowLabel}</span>
        )}
      </div>
      <div className="relative h-5">
        {hours.map((h, i) => {
          if (i === hours.length - 1) return null;
          return (
            <div
              key={h}
              className="absolute top-0 bottom-0 flex items-end border-l border-slate-200 pl-1 text-[10px] text-slate-400"
              style={{ left: `${(i / TL_HOURS) * 100}%` }}
            >
              {String(h).padStart(2, "0")}
            </div>
          );
        })}
      </div>
      <div className="relative" style={{ height: `${rowHeight}px` }}>
        {hours.map((h, i) => (
          <div
            key={h}
            className="absolute top-0 bottom-0 border-l border-slate-100"
            style={{ left: `${(i / TL_HOURS) * 100}%` }}
          />
        ))}
        {packed.map(({ task, lane, left, width }) => {
          const project = task.project_id ? projectById[task.project_id] : null;
          const bg = project?.color ?? "#64748b";
          return (
            <div
              key={task.id}
              className={cn(
                "absolute flex items-center gap-1 overflow-hidden rounded px-1 text-[10px] font-medium text-white shadow-sm",
                task.done && "opacity-50"
              )}
              style={{
                left: `${left}%`,
                top: `${lane * 22 + 4}px`,
                height: "18px",
                width: `${width}%`,
                backgroundColor: bg,
              }}
              title={`${task.time_start?.slice(0, 5)} ${task.content}`}
            >
              {task.done && <span>✓</span>}
              <span className="truncate">
                {task.time_start?.slice(0, 5)}{" "}
                {task.content || "(비어있음)"}
              </span>
            </div>
          );
        })}
        {nowPct !== null && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-red-500"
            style={{ left: `${nowPct}%` }}
          >
            <span className="absolute -top-1 -translate-x-1/2 whitespace-nowrap rounded bg-red-500 px-1 text-[9px] font-bold text-white">
              ▼
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

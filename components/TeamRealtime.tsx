"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import TaskComments from "@/components/TaskComments";
import { reorderMembers } from "@/app/actions/members";
import { cn } from "@/lib/utils";
import type { Profile, Project, Task, TaskComment } from "@/lib/types";

type Props = {
  date: string;
  currentUserId: string;
  isAdmin: boolean;
  initialProfiles: Profile[];
  initialProjects: Project[];
  initialTasks: Task[];
  initialComments: TaskComment[];
};

type ViewMode = "grid" | "list";

export default function TeamRealtime({
  date,
  currentUserId,
  isAdmin,
  initialProfiles,
  initialProjects,
  initialTasks,
  initialComments,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [comments, setComments] = useState<TaskComment[]>(initialComments);
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("list");
  const [dragProfileId, setDragProfileId] = useState<string | null>(null);
  const [overProfileId, setOverProfileId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const overIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const v = localStorage.getItem("team-view") as ViewMode | null;
    if (v === "grid" || v === "list") setView(v);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("team-view", view);
  }, [view]);

  useEffect(() => {
    setProfiles(initialProfiles);
  }, [initialProfiles]);

  useEffect(() => {
    const taskCh = supabase
      .channel(`team-tasks-${date}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `date=eq.${date}` },
        (payload) => {
          setTasks((prev) => {
            if (payload.eventType === "INSERT") return [...prev, payload.new as Task];
            if (payload.eventType === "UPDATE") {
              const n = payload.new as Task;
              return prev.map((t) => (t.id === n.id ? n : t));
            }
            if (payload.eventType === "DELETE") {
              const o = payload.old as Task;
              return prev.filter((t) => t.id !== o.id);
            }
            return prev;
          });
        }
      )
      .subscribe();

    const profileCh = supabase
      .channel(`team-profiles-${date}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        (payload) => {
          setProfiles((prev) => {
            if (payload.eventType === "INSERT") {
              const n = payload.new as Profile;
              return prev.some((p) => p.id === n.id) ? prev : [...prev, n];
            }
            if (payload.eventType === "UPDATE") {
              const n = payload.new as Profile;
              return prev.map((p) => (p.id === n.id ? n : p));
            }
            if (payload.eventType === "DELETE") {
              const o = payload.old as Profile;
              return prev.filter((p) => p.id !== o.id);
            }
            return prev;
          });
        }
      )
      .subscribe();

    const commentCh = supabase
      .channel(`team-comments-${date}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "task_comments" },
        (payload) => {
          setComments((prev) => {
            if (payload.eventType === "INSERT") {
              const n = payload.new as TaskComment;
              return prev.some((c) => c.id === n.id) ? prev : [...prev, n];
            }
            if (payload.eventType === "DELETE") {
              const o = payload.old as TaskComment;
              return prev.filter((c) => c.id !== o.id);
            }
            if (payload.eventType === "UPDATE") {
              const n = payload.new as TaskComment;
              return prev.map((c) => (c.id === n.id ? n : c));
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(taskCh);
      supabase.removeChannel(profileCh);
      supabase.removeChannel(commentCh);
    };
  }, [supabase, date]);

  const projectById = useMemo(() => {
    const m: Record<string, Project> = {};
    for (const p of initialProjects) m[p.id] = p;
    return m;
  }, [initialProjects]);

  const profileById = useMemo(() => {
    const m: Record<string, Profile> = {};
    for (const p of profiles) m[p.id] = p;
    return m;
  }, [profiles]);

  const sortedProfiles = useMemo(() => {
    return [...profiles].sort((a, b) => {
      const oa = a.order_index ?? 0;
      const ob = b.order_index ?? 0;
      if (oa !== ob) return oa - ob;
      return a.name.localeCompare(b.name);
    });
  }, [profiles]);

  function startDrag(e: React.PointerEvent, id: string) {
    e.preventDefault();
    dragIdRef.current = id;
    overIdRef.current = null;
    setDragProfileId(id);
    setOverProfileId(null);

    const onMove = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (!el) {
        overIdRef.current = null;
        setOverProfileId(null);
        return;
      }
      const row = (el as HTMLElement).closest(
        "[data-profile-id]"
      ) as HTMLElement | null;
      const tid = row?.dataset.profileId ?? null;
      if (tid && tid !== dragIdRef.current) {
        if (overIdRef.current !== tid) {
          overIdRef.current = tid;
          setOverProfileId(tid);
        }
      } else if (overIdRef.current) {
        overIdRef.current = null;
        setOverProfileId(null);
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      const src = dragIdRef.current;
      const dst = overIdRef.current;
      dragIdRef.current = null;
      overIdRef.current = null;
      setDragProfileId(null);
      setOverProfileId(null);
      if (src && dst && src !== dst) {
        const ids = sortedProfiles.map((p) => p.id);
        const srcIdx = ids.indexOf(src);
        const dstIdx = ids.indexOf(dst);
        if (srcIdx < 0 || dstIdx < 0) return;
        const [moved] = ids.splice(srcIdx, 1);
        ids.splice(dstIdx, 0, moved);
        setProfiles((prev) =>
          prev.map((p) => {
            const newIdx = ids.indexOf(p.id);
            return newIdx >= 0 ? { ...p, order_index: newIdx } : p;
          })
        );
        void reorderMembers(ids);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const byUser = useMemo(() => {
    const m: Record<string, Task[]> = {};
    for (const t of tasks) {
      if (!m[t.user_id]) m[t.user_id] = [];
      m[t.user_id].push(t);
    }
    for (const uid of Object.keys(m)) {
      m[uid].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
    }
    return m;
  }, [tasks]);

  const commentsByTask = useMemo(() => {
    const m: Record<string, TaskComment[]> = {};
    for (const c of comments) {
      if (!m[c.task_id]) m[c.task_id] = [];
      m[c.task_id].push(c);
    }
    return m;
  }, [comments]);

  if (sortedProfiles.length === 0) {
    return (
      <div className="card p-6 text-center text-sm text-slate-500">
        등록된 팀원이 없습니다.
      </div>
    );
  }

  const toggle = (
    <div className="flex justify-end">
      <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
        <button
          onClick={() => setView("grid")}
          className={cn(
            "flex items-center gap-1 rounded px-3 py-1 text-xs font-medium transition",
            view === "grid" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"
          )}
          title="카드 뷰"
        >
          ▦ 카드
        </button>
        <button
          onClick={() => setView("list")}
          className={cn(
            "flex items-center gap-1 rounded px-3 py-1 text-xs font-medium transition",
            view === "list" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"
          )}
          title="타임라인 뷰 (09~18시 기준)"
        >
          ☰ 타임라인
        </button>
      </div>
    </div>
  );

  const addComment = (c: TaskComment) =>
    setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
  const removeComment = (id: string) =>
    setComments((prev) => prev.filter((x) => x.id !== id));

  function DragHandle({ id }: { id: string }) {
    if (!isAdmin) return null;
    return (
      <span
        onPointerDown={(e) => startDrag(e, id)}
        className="touch-none cursor-grab select-none px-1 text-slate-300 hover:text-slate-600 active:cursor-grabbing"
        title="드래그로 순서 변경 (관리자)"
      >
        ⋮⋮
      </span>
    );
  }

  const rowDragProps = (id: string) =>
    isAdmin ? { "data-profile-id": id } : {};

  if (view === "list") {
    const TL_START = 9;
    const TL_END = 18;
    const TL_HOURS = TL_END - TL_START;
    const hours = Array.from({ length: TL_HOURS + 1 }, (_, i) => TL_START + i);

    const taskPos = (time: string | null): number | null => {
      if (!time) return null;
      const [h, m] = time.split(":").map(Number);
      const minutes = h * 60 + m;
      const startMin = TL_START * 60;
      const endMin = TL_END * 60;
      if (minutes < startMin || minutes > endMin) return null;
      const totalMin = TL_HOURS * 60;
      return ((minutes - startMin) / totalMin) * 100;
    };

    const packLanes = (ts: Task[]) => {
      const sorted = [...ts]
        .filter((t) => t.time_start && taskPos(t.time_start) !== null)
        .sort((a, b) => (a.time_start ?? "").localeCompare(b.time_start ?? ""));
      const laneEnds: number[] = [];
      const out: { task: Task; lane: number; left: number; width: number }[] = [];
      const MIN_GAP = 8;
      for (const t of sorted) {
        const left = taskPos(t.time_start);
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
    };

    return (
      <div className="space-y-3">
        {toggle}

        <div className="card overflow-x-auto">
          <div className="min-w-[800px]">
            <div className="grid grid-cols-[180px_1fr_140px] border-b border-slate-200 bg-slate-50">
              <div className="px-3 py-2 text-xs font-semibold text-slate-600">
                팀원
              </div>
              <div className="relative h-8">
                {hours.map((h, i) => {
                  if (i === hours.length - 1) return null;
                  return (
                    <div
                      key={h}
                      className="absolute top-0 bottom-0 flex items-end border-l border-slate-200 pb-1 pl-1 text-[10px] text-slate-500"
                      style={{ left: `${(i / TL_HOURS) * 100}%` }}
                    >
                      {String(h).padStart(2, "0")}
                    </div>
                  );
                })}
              </div>
              <div className="border-l border-slate-200 px-2 py-2 text-xs font-semibold text-red-600">
                야근
              </div>
            </div>

            <ul className="divide-y divide-slate-100">
              {sortedProfiles.map((p) => {
                const userTasks = byUser[p.id] ?? [];
                const total = userTasks.length;
                const done = userTasks.filter((t) => t.done).length;
                const rate = total === 0 ? 0 : Math.round((done / total) * 100);
                const { packed, laneCount } = packLanes(userTasks);
                const rowHeight = Math.max(1, laneCount) * 26 + 8;
                const overtime = userTasks.filter((t) => {
                  if (!t.time_start) return false;
                  const [h, m] = t.time_start.split(":").map(Number);
                  return h * 60 + m > TL_END * 60;
                });

                return (
                  <li
                    key={p.id}
                    {...rowDragProps(p.id)}
                    className={cn(
                      "transition",
                      dragProfileId === p.id && "opacity-40",
                      overProfileId === p.id &&
                        dragProfileId !== p.id &&
                        "bg-blue-50"
                    )}
                  >
                    <div className="grid grid-cols-[180px_1fr_140px]">
                      <div className="flex items-center gap-2 px-3 py-2">
                        <DragHandle id={p.id} />
                        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                          {p.emoji ?? p.name.slice(0, 1) ?? "?"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {p.name || "이름 없음"}
                            </span>
                            {p.is_admin && (
                              <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-medium text-amber-700">
                                A
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {done}/{total} · {rate}%
                          </div>
                        </div>
                      </div>

                      <div
                        className="relative"
                        style={{ height: `${rowHeight}px` }}
                      >
                        {hours.map((h, i) => (
                          <div
                            key={h}
                            className="absolute top-0 bottom-0 border-l border-slate-100"
                            style={{ left: `${(i / TL_HOURS) * 100}%` }}
                          />
                        ))}

                        {packed.map(({ task, lane, left, width }) => {
                          const project = task.project_id
                            ? projectById[task.project_id]
                            : null;
                          const bg = project?.color ?? "#64748b";
                          return (
                            <div
                              key={task.id}
                              className={cn(
                                "absolute flex items-center gap-1 overflow-hidden rounded px-1.5 text-[11px] font-medium text-white shadow-sm",
                                task.done && "opacity-60"
                              )}
                              style={{
                                left: `${left}%`,
                                top: `${lane * 26 + 4}px`,
                                height: "22px",
                                width: `${width}%`,
                                backgroundColor: bg,
                              }}
                              title={`${task.time_start?.slice(0, 5)} ${task.content}`}
                            >
                              {task.done && (
                                <svg
                                  className="h-3 w-3 flex-shrink-0"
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
                              <span className="truncate">
                                {task.time_start?.slice(0, 5)}{" "}
                                {task.content || "(비어있음)"}
                              </span>
                              {task.carried_over && (
                                <span className="text-[10px]">↻</span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap content-start gap-1 border-l border-slate-100 px-2 py-2">
                        {overtime.length === 0 ? (
                          <span className="text-[10px] text-slate-300">-</span>
                        ) : (
                          overtime.map((t) => {
                            const project = t.project_id
                              ? projectById[t.project_id]
                              : null;
                            return (
                              <span
                                key={t.id}
                                className={cn(
                                  "inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px]",
                                  t.done
                                    ? "border-emerald-200 bg-emerald-50 text-slate-400 line-through"
                                    : "border-red-200 bg-red-50 text-red-700"
                                )}
                                title={`${t.time_start?.slice(0, 5)} ${t.content}`}
                              >
                                {project && (
                                  <span
                                    className="inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full"
                                    style={{ backgroundColor: project.color }}
                                  />
                                )}
                                <span className="text-red-500">
                                  {t.time_start?.slice(0, 5)}
                                </span>
                                <span className="truncate">
                                  {t.content || "(비어있음)"}
                                </span>
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {toggle}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sortedProfiles.map((p) => {
          const userTasks = byUser[p.id] ?? [];
          const total = userTasks.length;
          const done = userTasks.filter((t) => t.done).length;
          const rate = total === 0 ? 0 : Math.round((done / total) * 100);

          return (
            <div
              key={p.id}
              {...rowDragProps(p.id)}
              className={cn(
                "card p-4 transition",
                dragProfileId === p.id && "opacity-40",
                overProfileId === p.id &&
                  dragProfileId !== p.id &&
                  "ring-2 ring-blue-400"
              )}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <DragHandle id={p.id} />
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                    {p.emoji ?? p.name.slice(0, 1) ?? "?"}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">
                      {p.name || "이름 없음"}
                    </div>
                    <div className="text-xs text-slate-500">
                      {done}/{total} · {rate}%
                    </div>
                  </div>
                </div>
                {p.is_admin && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                    관리자
                  </span>
                )}
              </div>

              <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${rate}%` }}
                />
              </div>

              {userTasks.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  작성된 업무가 없습니다.
                </div>
              ) : (
                <ul className="space-y-2">
                  {userTasks.map((t) => {
                    const project = t.project_id ? projectById[t.project_id] : null;
                    const taskComments = commentsByTask[t.id] ?? [];
                    const isOpen = openTaskId === t.id;

                    return (
                      <li key={t.id} className="rounded-md border border-slate-100">
                        <div className="flex items-start gap-2 p-2 text-sm">
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${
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
                          <div className="min-w-0 flex-1">
                            <div
                              className={`truncate ${
                                t.done ? "text-slate-400 line-through" : "text-slate-800"
                              }`}
                            >
                              {t.content || (
                                <span className="text-slate-400">(비어있음)</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              {project && (
                                <span className="flex items-center gap-1">
                                  <span
                                    className="inline-block h-2 w-2 rounded-full"
                                    style={{ backgroundColor: project.color }}
                                  />
                                  {project.name}
                                </span>
                              )}
                              {t.time_start && (
                                <span>{t.time_start.slice(0, 5)}</span>
                              )}
                              {t.carried_over && (
                                <span className="text-amber-600">이월</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => setOpenTaskId(isOpen ? null : t.id)}
                            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
                            title="댓글"
                          >
                            💬 {taskComments.length > 0 && taskComments.length}
                          </button>
                        </div>

                        {isOpen && (
                          <TaskComments
                            taskId={t.id}
                            currentUserId={currentUserId}
                            comments={taskComments}
                            profileById={profileById}
                            onLocalAdd={addComment}
                            onLocalRemove={removeComment}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Project, Task, TaskUpdate } from "@/lib/types";
import { cn, todayISO } from "@/lib/utils";

type Props = {
  userId: string;
  date: string;
  initialTasks: Task[];
  projects: Project[];
  editable: boolean;
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function TaskTable({
  userId,
  date,
  initialTasks,
  projects,
  editable,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingIds, setEditingIds] = useState<Set<string>>(new Set());

  const isEditing = (id: string) => editingIds.has(id);
  const startEdit = (id: string) =>
    setEditingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  const endEdit = (id: string) =>
    setEditingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  const [nowStr, setNowStr] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const lastAddedRef = useRef<string | null>(null);
  const isToday = date === todayISO();

  useEffect(() => {
    if (!isToday) return;
    const id = setInterval(() => {
      const d = new Date();
      setNowStr(
        `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
      );
    }, 30_000);
    return () => clearInterval(id);
  }, [isToday]);

  const currentTaskId = useMemo(() => {
    if (!isToday) return null;
    const timed = tasks.filter((t) => t.time_start && t.time_start <= nowStr + ":59");
    if (timed.length === 0) return null;
    return timed.reduce((a, b) =>
      (a.time_start ?? "") > (b.time_start ?? "") ? a : b
    ).id;
  }, [tasks, nowStr, isToday]);

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const projectById = useMemo(() => {
    const m: Record<string, Project> = {};
    for (const p of projects) m[p.id] = p;
    return m;
  }, [projects]);

  function markSaving() {
    setStatus("saving");
  }
  function markSaved() {
    setStatus("saved");
    setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 1200);
  }
  function markError() {
    setStatus("error");
  }

  const scheduleSave = useCallback(
    (id: string, patch: TaskUpdate) => {
      if (timers.current[id]) clearTimeout(timers.current[id]);
      markSaving();
      timers.current[id] = setTimeout(async () => {
        const { error } = await supabase.from("tasks").update(patch).eq("id", id);
        if (error) markError();
        else markSaved();
      }, 500);
    },
    [supabase]
  );

  function updateLocal(id: string, patch: Partial<Task>) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function onChange(id: string, patch: Partial<Task>) {
    updateLocal(id, patch);
    scheduleSave(id, patch as TaskUpdate);
  }

  async function onToggleDone(id: string, done: boolean) {
    updateLocal(id, { done });
    if (done) {
      setCelebrateId(id);
      setTimeout(() => setCelebrateId((c) => (c === id ? null : c)), 700);
    }
    if (timers.current[id]) clearTimeout(timers.current[id]);
    markSaving();
    const { error } = await supabase.from("tasks").update({ done }).eq("id", id);
    if (error) markError();
    else markSaved();
  }

  async function addRow(timeStart: string | null = null) {
    const order_index =
      tasks.length > 0 ? Math.max(...tasks.map((t) => t.order_index ?? 0)) + 1 : 0;
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        date,
        content: "",
        memo: "",
        done: false,
        carried_over: false,
        carried_from: null,
        project_id: null,
        time_start: timeStart,
        time_end: null,
        order_index,
      })
      .select()
      .single();
    if (error || !data) {
      markError();
      return;
    }
    lastAddedRef.current = data.id;
    setTasks((prev) => [...prev, data as Task]);
    startEdit(data.id);
  }

  async function performDelete(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) markError();
  }

  async function persistOrder(list: Task[]) {
    markSaving();
    const updates = list.map((t, i) =>
      supabase.from("tasks").update({ order_index: i }).eq("id", t.id)
    );
    const results = await Promise.all(updates);
    if (results.some((r) => r.error)) markError();
    else markSaved();
  }

  async function moveRow(id: string, delta: -1 | 1) {
    const idx = tasks.findIndex((t) => t.id === id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= tasks.length) return;
    const next = [...tasks];
    [next[idx], next[target]] = [next[target], next[idx]];
    const reindexed = next.map((t, i) => ({ ...t, order_index: i }));
    setTasks(reindexed);
    await persistOrder(reindexed);
  }

  async function onDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const srcIdx = tasks.findIndex((t) => t.id === dragId);
    const dstIdx = tasks.findIndex((t) => t.id === targetId);
    if (srcIdx < 0 || dstIdx < 0) return;
    const next = [...tasks];
    const [moved] = next.splice(srcIdx, 1);
    next.splice(dstIdx, 0, moved);
    const reindexed = next.map((t, i) => ({ ...t, order_index: i }));
    setTasks(reindexed);
    setDragId(null);
    setOverId(null);
    await persistOrder(reindexed);
  }

  function onKeyDown(e: React.KeyboardEvent, id: string, field: string) {
    if (!editable) return;
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      addRow();
      return;
    }
    if (e.key === "Enter" && field === "content" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      addRow();
      return;
    }
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      moveRow(id, e.key === "ArrowUp" ? -1 : 1);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          {status === "saving" && "저장 중..."}
          {status === "saved" && "✓ 저장됨"}
          {status === "error" && (
            <span className="text-red-600">저장 실패 (다시 시도)</span>
          )}
          {status === "idle" && editable && (
            <>
              자동 저장 · <b>Enter</b> 새 행 · <b>Alt+↑/↓</b> 이동 · 드래그로 순서 변경
            </>
          )}
        </div>
        {editable && (
          <button
            type="button"
            onClick={() => addRow()}
            className="btn btn-primary !py-1 !text-xs"
          >
            + 행 추가
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[24px_110px_170px_1fr_60px_1fr_80px] gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 md:grid">
          <div></div>
          <div>시간대</div>
          <div>프로젝트</div>
          <div>내용</div>
          <div className="text-center">완료</div>
          <div>메모</div>
          <div></div>
        </div>

        {tasks.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            {editable
              ? "+ 행 추가 버튼으로 업무를 추가하세요."
              : "작성된 항목이 없습니다."}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tasks.map((t) => {
              const isNow = currentTaskId === t.id && !t.done;
              const editing = editable && isEditing(t.id);
              const project = t.project_id ? projectById[t.project_id] : null;
              return (
              <Fragment key={t.id}>
              <li
                onDragOver={(e) => {
                  if (!editable || !dragId) return;
                  e.preventDefault();
                  setOverId(t.id);
                }}
                onDrop={() => editable && onDrop(t.id)}
                onDragLeave={() => setOverId((v) => (v === t.id ? null : v))}
                className={cn(
                  "relative grid grid-cols-1 gap-2 px-3 py-1.5 md:grid-cols-[24px_110px_170px_1fr_60px_1fr_80px] md:items-center",
                  t.done && !editing && "bg-slate-50/50",
                  dragId === t.id && "opacity-40",
                  overId === t.id && dragId !== t.id && "bg-blue-50",
                  isNow && "bg-blue-50/70 ring-2 ring-inset ring-blue-400 animate-now-pulse",
                  celebrateId === t.id && "animate-celebrate",
                  !editing && editable && "cursor-pointer hover:bg-slate-50/70 transition"
                )}
                onDoubleClick={() => {
                  if (editable && !editing) startEdit(t.id);
                }}
              >
                {isNow && (
                  <span className="absolute -top-2 left-2 z-10 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                    NOW · {nowStr}
                  </span>
                )}
                <div className="flex md:justify-center">
                  {editable && (
                    <span
                      draggable
                      onDragStart={() => setDragId(t.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverId(null);
                      }}
                      className="cursor-grab select-none px-1 text-slate-300 hover:text-slate-600 active:cursor-grabbing"
                      title="드래그로 순서 변경"
                    >
                      ⋮⋮
                    </span>
                  )}
                </div>

                {editing ? (
                  <input
                    type="time"
                    className="input"
                    value={t.time_start ?? ""}
                    onChange={(e) =>
                      onChange(t.id, { time_start: e.target.value || null })
                    }
                    onKeyDown={(e) => onKeyDown(e, t.id, "time")}
                  />
                ) : (
                  <span
                    className={cn(
                      "text-sm tabular-nums",
                      t.time_start ? "font-semibold text-slate-800" : "text-slate-300"
                    )}
                  >
                    {t.time_start ? t.time_start.slice(0, 5) : "—"}
                  </span>
                )}

                {editing ? (
                  <div className="flex items-center gap-2">
                    {project && (
                      <span
                        className="inline-block h-3 w-3 flex-shrink-0 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                    )}
                    <select
                      className="input !py-1"
                      value={t.project_id ?? ""}
                      onChange={(e) =>
                        onChange(t.id, { project_id: e.target.value || null })
                      }
                      onKeyDown={(e) => onKeyDown(e, t.id, "project")}
                    >
                      <option value="">프로젝트</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : project ? (
                  <span className="inline-flex items-center gap-1.5 truncate text-sm text-slate-700">
                    <span
                      className="inline-block h-2 w-2 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="truncate">{project.name}</span>
                  </span>
                ) : (
                  <span className="text-sm text-slate-300">프로젝트 없음</span>
                )}

                {editing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      ref={(el) => {
                        if (el && lastAddedRef.current === t.id) {
                          el.focus();
                          lastAddedRef.current = null;
                        }
                      }}
                      className="input"
                      value={t.content}
                      placeholder="업무 내용"
                      onChange={(e) => onChange(t.id, { content: e.target.value })}
                      onKeyDown={(e) => onKeyDown(e, t.id, "content")}
                    />
                    {t.carried_over && (
                      <span
                        className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                        title={`${t.carried_from} 에서 이월`}
                      >
                        이월
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "truncate text-sm",
                        t.done
                          ? "text-slate-400 line-through"
                          : t.content
                          ? "font-medium text-slate-900"
                          : "text-slate-300"
                      )}
                    >
                      {t.content || "내용 없음"}
                    </span>
                    {t.carried_over && (
                      <span
                        className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                        title={`${t.carried_from} 에서 이월`}
                      >
                        이월
                      </span>
                    )}
                  </div>
                )}

                <div className="flex md:justify-center">
                  <input
                    type="checkbox"
                    checked={t.done}
                    disabled={!editable}
                    onChange={(e) => onToggleDone(t.id, e.target.checked)}
                    onKeyDown={(e) => onKeyDown(e, t.id, "done")}
                    className="h-5 w-5 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </div>

                {editing ? (
                  <input
                    type="text"
                    className="input"
                    value={t.memo}
                    placeholder="메모"
                    onChange={(e) => onChange(t.id, { memo: e.target.value })}
                    onKeyDown={(e) => onKeyDown(e, t.id, "memo")}
                  />
                ) : (
                  <span
                    className={cn(
                      "truncate text-sm",
                      t.memo ? "text-slate-600" : "text-slate-300"
                    )}
                  >
                    {t.memo || "메모 없음"}
                  </span>
                )}

                <div className="flex justify-end gap-1">
                  {editable && (
                    <>
                      {editing ? (
                        <button
                          type="button"
                          onClick={() => endEdit(t.id)}
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
                          title="확정 (편집 완료)"
                        >
                          확정
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(t.id)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 active:scale-95"
                          title="수정"
                        >
                          수정
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(t.id)}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      title="삭제"
                    >
                      ×
                    </button>
                    </>
                  )}
                </div>
              </li>
              </Fragment>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="업무 삭제"
        message="이 업무 항목을 삭제할까요?"
        confirmText="삭제"
        danger
        onConfirm={() => {
          if (confirmDeleteId) performDelete(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}

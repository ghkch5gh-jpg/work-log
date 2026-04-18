"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createProject,
  updateProject,
  deleteProject,
} from "@/app/actions/projects";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Project } from "@/lib/types";
import { dDayLabel } from "@/lib/utils";

const PRESET_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#64748b",
];

type Draft = { name: string; color: string; deadline: string };

export default function ProjectsAdmin({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newDraft, setNewDraft] = useState<Draft>({
    name: "",
    color: PRESET_COLORS[0],
    deadline: "",
  });
  const [editing, setEditing] = useState<Record<string, Draft>>({});

  function onAdd() {
    setErr(null);
    if (!newDraft.name.trim()) return setErr("프로젝트 이름을 입력하세요.");
    startTransition(async () => {
      const res = await createProject(
        newDraft.name,
        newDraft.color,
        newDraft.deadline || null
      );
      if ("error" in res && res.error) setErr(res.error);
      else {
        setNewDraft({ name: "", color: PRESET_COLORS[0], deadline: "" });
        router.refresh();
      }
    });
  }

  function onSave(id: string) {
    const draft = editing[id];
    if (!draft) return;
    startTransition(async () => {
      const res = await updateProject(
        id,
        draft.name,
        draft.color,
        draft.deadline || null
      );
      if ("error" in res && res.error) setErr(res.error);
      else {
        setEditing((e) => {
          const c = { ...e };
          delete c[id];
          return c;
        });
        router.refresh();
      }
    });
  }

  function onDelete(id: string) {
    startTransition(async () => {
      const res = await deleteProject(id);
      if ("error" in res && res.error) setErr(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            className="input max-w-xs"
            placeholder="프로젝트 이름"
            value={newDraft.name}
            onChange={(e) => setNewDraft({ ...newDraft, name: e.target.value })}
          />
          <ColorPicker
            value={newDraft.color}
            onChange={(c) => setNewDraft({ ...newDraft, color: c })}
          />
          <label className="flex items-center gap-1 text-xs text-slate-600">
            마감일
            <input
              type="date"
              className="input !py-1"
              value={newDraft.deadline}
              onChange={(e) =>
                setNewDraft({ ...newDraft, deadline: e.target.value })
              }
            />
          </label>
          <button
            onClick={onAdd}
            disabled={isPending}
            className="btn btn-primary"
          >
            + 추가
          </button>
        </div>
      </div>

      {err && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="card overflow-hidden">
        {initialProjects.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            등록된 프로젝트가 없습니다.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {initialProjects.map((p) => {
              const edit = editing[p.id];
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-2 p-3"
                >
                  {edit ? (
                    <>
                      <input
                        type="text"
                        className="input max-w-xs"
                        value={edit.name}
                        onChange={(e) =>
                          setEditing((s) => ({
                            ...s,
                            [p.id]: { ...edit, name: e.target.value },
                          }))
                        }
                      />
                      <ColorPicker
                        value={edit.color}
                        onChange={(c) =>
                          setEditing((s) => ({
                            ...s,
                            [p.id]: { ...edit, color: c },
                          }))
                        }
                      />
                      <input
                        type="date"
                        className="input !py-1 max-w-[160px]"
                        value={edit.deadline}
                        onChange={(e) =>
                          setEditing((s) => ({
                            ...s,
                            [p.id]: { ...edit, deadline: e.target.value },
                          }))
                        }
                      />
                      <button
                        onClick={() => onSave(p.id)}
                        disabled={isPending}
                        className="btn btn-primary"
                      >
                        저장
                      </button>
                      <button
                        onClick={() =>
                          setEditing((s) => {
                            const c = { ...s };
                            delete c[p.id];
                            return c;
                          })
                        }
                        className="btn"
                      >
                        취소
                      </button>
                    </>
                  ) : (
                    <>
                      <span
                        className="inline-block h-4 w-4 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-medium text-slate-900">{p.name}</span>
                      {p.deadline && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-600">
                          {dDayLabel(p.deadline)} ({p.deadline})
                        </span>
                      )}
                      <div className="ml-auto flex gap-2">
                        <button
                          className="btn"
                          onClick={() =>
                            setEditing((s) => ({
                              ...s,
                              [p.id]: {
                                name: p.name,
                                color: p.color,
                                deadline: p.deadline ?? "",
                              },
                            }))
                          }
                        >
                          수정
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => setConfirmDeleteId(p.id)}
                          disabled={isPending}
                        >
                          삭제
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="프로젝트 삭제"
        message="이 프로젝트를 삭제할까요?\n기존 업무의 프로젝트는 미지정 상태가 됩니다."
        confirmText="삭제"
        danger
        onConfirm={() => {
          if (confirmDeleteId) onDelete(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      {PRESET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className={`h-6 w-6 rounded-full border-2 transition ${
            value === c ? "border-slate-900" : "border-transparent"
          }`}
          style={{ backgroundColor: c }}
          aria-label={c}
        />
      ))}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 w-8 cursor-pointer rounded border border-slate-200"
      />
    </div>
  );
}

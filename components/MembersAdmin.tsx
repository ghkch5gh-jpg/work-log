"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateMember, deleteMember } from "@/app/actions/members";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Profile } from "@/lib/types";

export default function MembersAdmin({
  currentUserId,
  initialProfiles,
}: {
  currentUserId: string;
  initialProfiles: Profile[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Record<string, { name: string; is_admin: boolean }>>({});

  function onSave(id: string) {
    const draft = editing[id];
    if (!draft) return;
    startTransition(async () => {
      const res = await updateMember(id, draft.name, draft.is_admin);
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
      const res = await deleteMember(id);
      if ("error" in res && res.error) setErr(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        신규 팀원은 로그인 페이지에서 회원가입 시 자동으로 등록됩니다.
      </p>

      {err && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="card overflow-hidden">
        {initialProfiles.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            등록된 팀원이 없습니다.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {initialProfiles.map((p) => {
              const edit = editing[p.id];
              const isSelf = p.id === currentUserId;
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-3 p-3"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-base font-semibold text-blue-700">
                    {p.emoji ?? p.name.slice(0, 1) ?? "?"}
                  </div>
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
                      <label className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={edit.is_admin}
                          onChange={(e) =>
                            setEditing((s) => ({
                              ...s,
                              [p.id]: { ...edit, is_admin: e.target.checked },
                            }))
                          }
                        />
                        관리자
                      </label>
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
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-900">
                          {p.name || "(이름 없음)"}
                          {isSelf && (
                            <span className="ml-1 text-xs text-slate-500">(나)</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.is_admin ? "관리자" : "팀원"}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          className="btn"
                          onClick={() =>
                            setEditing((s) => ({
                              ...s,
                              [p.id]: { name: p.name, is_admin: p.is_admin },
                            }))
                          }
                        >
                          수정
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => setConfirmDeleteId(p.id)}
                          disabled={isPending || isSelf}
                          title={isSelf ? "본인 계정은 삭제할 수 없습니다" : ""}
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
        title="팀원 삭제"
        message="이 팀원을 삭제할까요?\n프로필과 해당 사용자의 모든 업무 기록이 함께 삭제됩니다."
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

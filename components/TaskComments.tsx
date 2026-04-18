"use client";

import { useMemo, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, TaskComment } from "@/lib/types";

const QUICK_EMOJIS = ["👍", "❤️", "🎉", "🔥", "👀", "💪"];

export default function TaskComments({
  taskId,
  currentUserId,
  comments,
  profileById,
  onLocalAdd,
  onLocalRemove,
}: {
  taskId: string;
  currentUserId: string;
  comments: TaskComment[];
  profileById: Record<string, Profile>;
  onLocalAdd: (c: TaskComment) => void;
  onLocalRemove: (id: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<TaskComment[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const displayPending = pending.filter(
    (p) => !comments.some((c) => c.id === p.id)
  );

  function submit(content: string) {
    const c = content.trim();
    if (!c) return;
    setErr(null);

    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `temp-${Date.now()}-${Math.random()}`;
    const optimistic: TaskComment = {
      id,
      task_id: taskId,
      user_id: currentUserId,
      content: c,
      created_at: new Date().toISOString(),
    };

    setPending((p) => [...p, optimistic]);
    setInput("");

    startTransition(async () => {
      const { error } = await supabase.from("task_comments").insert({
        id,
        task_id: taskId,
        user_id: currentUserId,
        content: c,
      });
      setPending((p) => p.filter((x) => x.id !== id));
      if (error) {
        setErr(error.message);
      } else {
        onLocalAdd(optimistic);
      }
    });
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(input);
    }
  }

  async function onDelete(id: string) {
    onLocalRemove(id);
    const { error } = await supabase
      .from("task_comments")
      .delete()
      .eq("id", id);
    if (error) setErr(error.message);
  }

  const all = [...comments, ...displayPending];

  return (
    <div className="border-t border-slate-100 bg-slate-50/60 p-2">
      {all.length > 0 && (
        <ul className="mb-2 space-y-1">
          {all.map((c) => {
            const author = profileById[c.user_id];
            const isMine = c.user_id === currentUserId;
            const isPending = displayPending.some((p) => p.id === c.id);
            return (
              <li
                key={c.id}
                className="group flex items-start gap-2 text-xs"
              >
                <span className="font-medium text-slate-700">
                  {author?.name ?? (isMine ? "나" : "?")}
                </span>
                <span
                  className={`flex-1 ${
                    isPending ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {c.content}
                  {isPending && (
                    <span className="ml-1 text-[10px] text-slate-400">
                      (전송중)
                    </span>
                  )}
                </span>
                {isMine && !isPending && (
                  <button
                    onClick={() => onDelete(c.id)}
                    className="text-slate-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100"
                    title="삭제"
                  >
                    ×
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center gap-1">
        <div className="flex gap-0.5">
          {QUICK_EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => submit(e)}
              className="rounded px-1 text-sm hover:bg-slate-200"
              title={`${e} 반응 추가`}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          type="text"
          className="input !py-1 !text-xs"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKey}
          placeholder="댓글 입력 후 Enter"
        />
      </div>
      {err && (
        <div className="mt-1 text-[11px] text-red-600">에러: {err}</div>
      )}
    </div>
  );
}

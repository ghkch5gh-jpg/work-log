"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateMyEmoji } from "@/app/actions/members";
import { cn } from "@/lib/utils";

const EMOJIS = [
  "😀", "😎", "🤓", "🥳", "🤠", "🤖", "👽", "🐶",
  "🐱", "🐭", "🐰", "🦊", "🐻", "🐼", "🐨", "🦁",
  "🐯", "🐸", "🐵", "🦄", "🐝", "🦉", "🐧", "🦋",
  "🍎", "🍊", "🍓", "🍑", "🥝", "🍇", "🍕", "🍔",
  "🍜", "🍣", "☕", "🍺", "🎂", "🌸", "🌻", "🌈",
  "🌟", "⭐", "⚡", "🔥", "💧", "🌊", "❄️", "☀️",
  "💎", "🎨", "🎸", "🎮", "⚽", "🏀", "🏆", "🎯",
  "🚀", "🛸", "🏠", "🏢", "🏗️", "📐", "📘", "📝",
  "💼", "💡", "❤️", "💙", "💚", "💜", "💛", "💯",
];

export default function EmojiPicker({
  children,
  currentEmoji,
  alignRight = false,
}: {
  children: React.ReactNode;
  currentEmoji: string | null;
  alignRight?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  function pick(emoji: string | null) {
    setErr(null);
    startTransition(async () => {
      const res = await updateMyEmoji(emoji);
      if (res && "error" in res && res.error) {
        setErr(res.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="transition hover:brightness-95"
        title="이모지 변경"
      >
        {children}
      </button>
      {open && (
        <div
          className={cn(
            "absolute top-full z-30 mt-1 w-[272px] rounded-md border border-slate-200 bg-white p-2 shadow-lg",
            alignRight ? "right-0" : "left-0"
          )}
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-700">내 이모지</span>
            <button
              type="button"
              onClick={() => pick(null)}
              className="text-[11px] text-slate-500 hover:text-slate-900"
            >
              초기화
            </button>
          </div>
          <div className="grid grid-cols-8 gap-1">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => pick(e)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded text-lg transition hover:bg-slate-100",
                  currentEmoji === e && "bg-blue-100 ring-1 ring-blue-400"
                )}
              >
                {e}
              </button>
            ))}
          </div>
          {err && (
            <div className="mt-2 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-700">
              {err}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

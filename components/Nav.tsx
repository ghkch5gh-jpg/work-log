"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import EmojiPicker from "@/components/EmojiPicker";
import { cn } from "@/lib/utils";

const mainLinks = [
  { href: "/today", label: "오늘" },
  { href: "/team", label: "팀 현황" },
];

const moreLinks = [
  { href: "/report", label: "리포트" },
  { href: "/history", label: "과거 기록" },
];

export default function Nav({
  userName,
  userEmoji,
  isAdmin,
}: {
  userName: string;
  userEmoji: string | null;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const moreActive = moreLinks.some(
    (l) => pathname === l.href || pathname.startsWith(l.href + "/")
  );

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/today" className="flex items-center">
          <span className="text-lg font-bold text-slate-900">
            디자인사업부 업무일지
          </span>
        </Link>

        <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
          {mainLinks.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.href + "/");
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition",
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                {l.label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              href="/admin"
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition",
                pathname.startsWith("/admin")
                  ? "bg-amber-50 text-amber-700"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              관리
            </Link>
          )}
        </nav>

        <div ref={ref} className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={cn(
              "flex items-center rounded-md px-2 py-1.5 text-sm font-medium transition",
              moreActive
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            )}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="더보기"
            title="더보기"
          >
            <svg
              className={cn("h-5 w-5 transition", open && "rotate-180")}
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          {open && (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1 w-40 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg"
            >
              {moreLinks.map((l) => {
                const active = pathname === l.href || pathname.startsWith(l.href + "/");
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    role="menuitem"
                    className={cn(
                      "block px-3 py-2 text-sm transition",
                      active
                        ? "bg-blue-50 font-medium text-blue-700"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <EmojiPicker currentEmoji={userEmoji} alignRight>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-base font-semibold text-blue-700">
            {userEmoji ?? userName.slice(0, 1) ?? "?"}
          </span>
        </EmojiPicker>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="text-sm text-slate-600">{userName}</span>
        </div>
        <form action="/auth/signout" method="post">
          <button className="btn text-xs" type="submit">
            로그아웃
          </button>
        </form>
      </div>
    </header>
  );
}

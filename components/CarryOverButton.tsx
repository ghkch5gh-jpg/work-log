"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { carryOverTasks } from "@/app/actions/carryover";

export default function CarryOverButton({
  fromDate,
  pending,
}: {
  fromDate: string;
  pending: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function handle() {
    if (pending === 0) {
      setMsg("어제 미완료 항목이 없습니다.");
      setTimeout(() => setMsg(null), 2000);
      return;
    }
    startTransition(async () => {
      const res = await carryOverTasks(fromDate);
      if ("error" in res && res.error) {
        setMsg(res.error);
      } else {
        setMsg(`${res.count ?? 0}개 항목을 이월했습니다.`);
        router.refresh();
      }
      setTimeout(() => setMsg(null), 2500);
    });
  }

  return (
    <div className="flex items-center gap-3">
      {msg && <span className="text-xs text-slate-600">{msg}</span>}
      <button
        type="button"
        onClick={handle}
        disabled={isPending}
        className="btn !py-1 !text-xs"
        title={`어제(${fromDate}) 미완료 ${pending}개 항목을 오늘로 이월`}
      >
        {isPending ? "이월중..." : `어제 미완료 이월 (${pending})`}
      </button>
    </div>
  );
}

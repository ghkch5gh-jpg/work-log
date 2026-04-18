"use client";

import { useRouter } from "next/navigation";
import { formatKorean, addDaysISO, todayISO } from "@/lib/utils";
import TaskTable from "@/components/TaskTable";
import type { Project, Task } from "@/lib/types";

type Props = {
  userId: string;
  date: string;
  tasks: Task[];
  projects: Project[];
};

export default function HistoryView({ userId, date, tasks, projects }: Props) {
  const router = useRouter();

  function go(to: string) {
    router.push(`/history?date=${to}`);
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <button className="btn" onClick={() => go(addDaysISO(date, -1))}>
          ← 이전 날
        </button>
        <input
          type="date"
          className="input max-w-[180px]"
          value={date}
          max={todayISO()}
          onChange={(e) => e.target.value && go(e.target.value)}
        />
        <button
          className="btn"
          onClick={() => go(addDaysISO(date, 1))}
          disabled={date >= todayISO()}
        >
          다음 날 →
        </button>
        <button className="btn" onClick={() => go(todayISO())}>
          오늘로
        </button>
        <div className="ml-auto text-sm font-medium text-slate-700">
          {formatKorean(date)}
        </div>
      </div>

      <TaskTable
        userId={userId}
        date={date}
        initialTasks={tasks}
        projects={projects}
        editable={false}
      />
    </div>
  );
}

import { createClient } from "@/lib/supabase/server";
import { todayISO, yesterdayISO, formatKorean } from "@/lib/utils";
import TaskTable from "@/components/TaskTable";
import CarryOverButton from "@/components/CarryOverButton";
import DeadlineBanner from "@/components/DeadlineBanner";
import PersonalTimeline from "@/components/PersonalTimeline";
import type { Project, Task } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const today = todayISO();
  const yesterday = yesterdayISO();

  const [{ data: tasks }, { data: projects }, { data: yesterdayTasks }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("user_id", user.id)
        .eq("date", today)
        .order("order_index", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase.from("projects").select("*").order("name"),
      supabase
        .from("tasks")
        .select("id, done")
        .eq("user_id", user.id)
        .eq("date", yesterday)
        .eq("done", false),
    ]);

  const pendingYesterday = yesterdayTasks?.length ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">오늘의 업무일지</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {formatKorean(today)}
          </h1>
        </div>
        <CarryOverButton fromDate={yesterday} pending={pendingYesterday} />
      </header>

      <DeadlineBanner projects={(projects ?? []) as Project[]} />

      <PersonalTimeline
        tasks={(tasks ?? []) as Task[]}
        projects={(projects ?? []) as Project[]}
      />

      <TaskTable
        userId={user.id}
        date={today}
        initialTasks={(tasks ?? []) as Task[]}
        projects={(projects ?? []) as Project[]}
        editable
      />
    </div>
  );
}

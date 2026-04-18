import { createClient } from "@/lib/supabase/server";
import ReportView from "@/components/ReportView";
import {
  todayISO,
  startOfWeekISO,
  addDaysISO,
  startOfMonthISO,
  endOfMonthISO,
} from "@/lib/utils";
import type { Project, Task } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  searchParams,
}: {
  searchParams: { mode?: string; date?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const mode = searchParams.mode === "month" ? "month" : "week";
  const date = searchParams.date ?? todayISO();

  const from = mode === "week" ? startOfWeekISO(date) : startOfMonthISO(date);
  const to = mode === "week" ? addDaysISO(from, 6) : endOfMonthISO(date);

  const [{ data: tasks }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", from)
      .lte("date", to)
      .order("date", { ascending: true })
      .order("order_index", { ascending: true }),
    supabase.from("projects").select("*").order("name"),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium text-slate-500">내 리포트</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {mode === "week" ? "주간" : "월간"} 리포트
        </h1>
      </header>

      <ReportView
        mode={mode}
        date={date}
        from={from}
        to={to}
        tasks={(tasks ?? []) as Task[]}
        projects={(projects ?? []) as Project[]}
      />
    </div>
  );
}

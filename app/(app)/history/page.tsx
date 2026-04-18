import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/utils";
import HistoryView from "@/components/HistoryView";
import type { Project, Task } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: { date?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const date = searchParams.date ?? todayISO();

  const [{ data: tasks }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", date)
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("projects").select("*").order("name"),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium text-slate-500">과거 기록 조회</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">업무일지 기록</h1>
      </header>

      <HistoryView
        userId={user.id}
        date={date}
        tasks={(tasks ?? []) as Task[]}
        projects={(projects ?? []) as Project[]}
      />
    </div>
  );
}

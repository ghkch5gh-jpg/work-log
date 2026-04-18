import { createClient } from "@/lib/supabase/server";
import { todayISO, formatKorean } from "@/lib/utils";
import TeamRealtime from "@/components/TeamRealtime";
import type { Profile, Project, Task, TaskComment } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const today = todayISO();

  const [{ data: profiles }, { data: projects }, { data: tasks }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .order("order_index", { ascending: true })
        .order("name", { ascending: true }),
      supabase.from("projects").select("*").order("name"),
      supabase.from("tasks").select("*").eq("date", today),
    ]);

  const taskIds = (tasks ?? []).map((t) => t.id);
  const { data: comments } = taskIds.length
    ? await supabase
        .from("task_comments")
        .select("*")
        .in("task_id", taskIds)
        .order("created_at", { ascending: true })
    : { data: [] as TaskComment[] };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium text-slate-500">팀 현황 (실시간)</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {formatKorean(today)}
        </h1>
      </header>

      <TeamRealtime
        date={today}
        currentUserId={user?.id ?? ""}
        isAdmin={
          (profiles ?? []).find((p) => p.id === user?.id)?.is_admin ?? false
        }
        initialProfiles={(profiles ?? []) as Profile[]}
        initialProjects={(projects ?? []) as Project[]}
        initialTasks={(tasks ?? []) as Task[]}
        initialComments={(comments ?? []) as TaskComment[]}
      />
    </div>
  );
}

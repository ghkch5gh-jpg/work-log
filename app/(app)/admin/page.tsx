import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProjectsAdmin from "@/components/ProjectsAdmin";
import MembersAdmin from "@/components/MembersAdmin";
import type { Profile, Project } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!me?.is_admin) redirect("/today");

  const [{ data: projects }, { data: profiles }] = await Promise.all([
    supabase.from("projects").select("*").order("name"),
    supabase.from("profiles").select("*").order("name"),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-medium text-slate-500">관리자</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">관리 페이지</h1>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">프로젝트 관리</h2>
        <ProjectsAdmin initialProjects={(projects ?? []) as Project[]} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">팀원 관리</h2>
        <MembersAdmin
          currentUserId={user.id}
          initialProfiles={(profiles ?? []) as Profile[]}
        />
      </section>
    </div>
  );
}

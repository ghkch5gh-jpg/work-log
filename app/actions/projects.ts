"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) return { error: "관리자 권한이 필요합니다." };
  return { supabase, user };
}

export async function createProject(
  name: string,
  color: string,
  deadline: string | null
) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  const trimmed = name.trim();
  if (!trimmed) return { error: "프로젝트 이름을 입력하세요." };

  const { error } = await auth.supabase
    .from("projects")
    .insert({ name: trimmed, color, deadline });
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/today");
  return { ok: true };
}

export async function updateProject(
  id: string,
  name: string,
  color: string,
  deadline: string | null
) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  const { error } = await auth.supabase
    .from("projects")
    .update({ name: name.trim(), color, deadline })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/today");
  return { ok: true };
}

export async function deleteProject(id: string) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  const { error } = await auth.supabase.from("projects").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/today");
  return { ok: true };
}

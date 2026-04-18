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

export async function updateMember(
  id: string,
  name: string,
  isAdmin: boolean
) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  const { error } = await auth.supabase
    .from("profiles")
    .update({ name: name.trim(), is_admin: isAdmin })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteMember(id: string) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  if (id === auth.user.id) {
    return { error: "본인 계정은 삭제할 수 없습니다." };
  }

  const { error } = await auth.supabase.from("profiles").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  return { ok: true };
}

export async function updateMyEmoji(emoji: string | null) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  const value = emoji && emoji.trim() !== "" ? emoji : null;

  const { error } = await supabase
    .from("profiles")
    .update({ emoji: value })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/");
  return { ok: true };
}

export async function reorderMembers(orderedIds: string[]) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth;

  const updates = orderedIds.map((id, index) =>
    auth.supabase.from("profiles").update({ order_index: index }).eq("id", id)
  );
  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };

  revalidatePath("/team");
  revalidatePath("/admin");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createComment(taskId: string, content: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  const trimmed = content.trim();
  if (!trimmed) return { error: "내용을 입력하세요." };

  const { error } = await supabase
    .from("task_comments")
    .insert({ task_id: taskId, user_id: user.id, content: trimmed });
  if (error) return { error: error.message };

  revalidatePath("/team");
  return { ok: true };
}

export async function deleteComment(id: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  const { error } = await supabase
    .from("task_comments")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/team");
  return { ok: true };
}

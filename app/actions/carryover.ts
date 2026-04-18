"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addDaysISO } from "@/lib/utils";

export async function carryOverTasks(fromDate: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  const toDate = addDaysISO(fromDate, 1);

  const { data: source, error: srcErr } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", user.id)
    .eq("date", fromDate)
    .eq("done", false);

  if (srcErr) return { error: srcErr.message };
  if (!source || source.length === 0) {
    return { count: 0 };
  }

  const { data: existing } = await supabase
    .from("tasks")
    .select("content, carried_from")
    .eq("user_id", user.id)
    .eq("date", toDate)
    .eq("carried_from", fromDate);

  const alreadySet = new Set((existing ?? []).map((e) => e.content));

  const rows = source
    .filter((t) => !alreadySet.has(t.content))
    .map((t, i) => ({
      user_id: user.id,
      date: toDate,
      time_start: t.time_start,
      time_end: t.time_end,
      project_id: t.project_id,
      content: t.content,
      memo: "",
      done: false,
      carried_over: true,
      carried_from: fromDate,
      order_index: t.order_index ?? i,
    }));

  if (rows.length === 0) return { count: 0 };

  const { error: insErr } = await supabase.from("tasks").insert(rows);
  if (insErr) return { error: insErr.message };

  revalidatePath("/today");
  return { count: rows.length };
}

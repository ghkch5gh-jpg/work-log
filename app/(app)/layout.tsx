import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Nav from "@/components/Nav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const fallback = user.email?.split("@")[0] ?? "사용자";
  const displayName = profile?.name?.trim() ? profile.name : fallback;

  return (
    <div className="min-h-dvh bg-slate-50">
      <Nav
        userName={displayName}
        userEmoji={profile?.emoji ?? null}
        isAdmin={profile?.is_admin ?? false}
      />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

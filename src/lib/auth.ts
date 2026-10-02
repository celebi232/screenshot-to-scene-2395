import { redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { db, type Profile } from "./garden";

// Uygulama sayfaları için istemci tarafı giriş kontrolü (ssr: false rotalarda)
export async function requireUser() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw redirect({ to: "/auth" });
  return { user: data.user };
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await db.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      return { id: u.user.id, profile: (data ?? null) as Profile | null };
    },
  });
}

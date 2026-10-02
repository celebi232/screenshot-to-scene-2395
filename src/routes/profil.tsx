import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/AppShell";
import { ProfileView } from "@/components/ProfileView";
import { requireUser, useMe } from "@/lib/auth";
import { CITIES } from "@/lib/cities";
import { db } from "@/lib/garden";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/profil")({
  ssr: false,
  beforeLoad: requireUser,
  head: () => ({
    meta: [
      { title: "Profilim — Tarla" },
      { name: "description", content: "Profiliniz, şehriniz, yetiştirdiğiniz ürünler ve paylaşımlarınız." },
      { property: "og:title", content: "Profilim — Tarla" },
      { property: "og:description", content: "Bahçıvan profili." },
    ],
  }),
  component: MyProfile,
});

function MyProfile() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const me = useMe();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");

  useEffect(() => {
    const p = me.data?.profile;
    if (p) {
      setName(p.display_name ?? "");
      setCity(p.city ?? "");
      setBio(p.bio ?? "");
    }
  }, [me.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await db
        .from("profiles")
        .update({ display_name: name.trim(), city: city.trim(), bio: bio.trim() || null, updated_at: new Date().toISOString() })
        .eq("id", me.data!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profil güncellendi");
      setEdit(false);
      qc.invalidateQueries();
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (!me.data) return <AppShell>{null}</AppShell>;

  return (
    <AppShell>
      <PageHeader
        title="Profil"
        right={
          <div className="flex gap-2">
            <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setEdit((e) => !e)}>
              {edit ? "Vazgeç" : "Düzenle"}
            </button>
            <button
              className="btn-ghost px-2.5 py-1 text-xs"
              onClick={async () => {
                await supabase.auth.signOut();
                nav({ to: "/auth" });
              }}
            >
              Çıkış
            </button>
          </div>
        }
      />
      {edit && (
        <div className="mx-4 mt-4 clay-card animate-settle space-y-3 p-4">
          <input className="field" placeholder="Adınız" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="field" list="cities-p" placeholder="Şehir" value={city} onChange={(e) => setCity(e.target.value)} />
          <datalist id="cities-p">
            {CITIES.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <textarea className="field" rows={2} placeholder="Kısa tanıtım" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} />
          <button className="btn-clay w-full" disabled={!city.trim() || save.isPending} onClick={() => save.mutate()}>
            Kaydet
          </button>
        </div>
      )}
      <ProfileView userId={me.data.id} me={me.data.id} />
    </AppShell>
  );
}

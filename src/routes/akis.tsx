import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/AppShell";
import { PostCard, type Post } from "@/components/PostCard";
import { requireUser, useMe } from "@/lib/auth";
import { useCrops, usePlantings } from "@/lib/queries";
import { db } from "@/lib/garden";
import { supabase } from "@/integrations/supabase/client";

export const POST_SELECT =
  "*, author:profiles!posts_user_id_profiles_fkey(display_name, city), likes(user_id), comments(count)";

export const Route = createFileRoute("/akis")({
  ssr: false,
  beforeLoad: requireUser,
  head: () => ({
    meta: [
      { title: "Akış — Tarla" },
      { name: "description", content: "Bahçıvanların günlük bahçe fotoğrafları, beğeniler ve yorumlar." },
      { property: "og:title", content: "Akış — Tarla" },
      { property: "og:description", content: "Günlük bahçe paylaşımları." },
    ],
  }),
  component: Feed,
});

function Feed() {
  const qc = useQueryClient();
  const me = useMe();
  const crops = useCrops();
  const mine = usePlantings(me.data?.id);
  const [tab, setTab] = useState<"all" | "following">("all");
  const [composing, setComposing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [cropId, setCropId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const posts = useQuery({
    queryKey: ["posts", tab, me.data?.id],
    enabled: !!me.data,
    queryFn: async () => {
      let q = db.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(50);
      if (tab === "following") {
        const { data: f } = await db.from("follows").select("following_id").eq("follower_id", me.data!.id);
        const ids = (f ?? []).map((r: any) => r.following_id);
        if (ids.length === 0) return [];
        q = q.in("user_id", ids);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data as Post[];
    },
  });

  const share = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Fotoğraf seçin");
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${me.data!.id}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from("garden-photos").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;
      const { error } = await db.from("posts").insert({
        user_id: me.data!.id,
        image_path: path,
        caption: caption.trim() || null,
        crop_id: cropId || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Paylaşıldı");
      setComposing(false);
      setFile(null);
      setCaption("");
      setCropId("");
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const myCrops = Array.from(new Set((mine.data ?? []).map((p) => p.crop_id)));

  return (
    <AppShell>
      <PageHeader
        title="Akış"
        right={
          <button className="btn-clay px-3 py-1.5 text-xs" onClick={() => setComposing((c) => !c)}>
            {composing ? "Kapat" : "+ Fotoğraf paylaş"}
          </button>
        }
      />

      {composing && (
        <div className="mx-4 mt-4 animate-settle clay-card space-y-3 p-4">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button
            onClick={() => fileRef.current?.click()}
            className="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-dashed border-line bg-paper text-sm text-soil-soft"
          >
            {file ? <img src={URL.createObjectURL(file)} alt="" className="h-full w-full object-cover" /> : "Bugünkü bahçe fotoğrafını seç"}
          </button>
          <textarea className="field" rows={2} placeholder="Bugün bahçede neler oldu?" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={500} />
          {myCrops.length > 0 && (
            <select className="field" value={cropId} onChange={(e) => setCropId(e.target.value)}>
              <option value="">Ürün etiketi (isteğe bağlı)</option>
              {myCrops.map((id) => (
                <option key={id} value={id}>
                  {crops.data?.map.get(id)?.name}
                </option>
              ))}
            </select>
          )}
          <button className="btn-clay w-full" disabled={!file || share.isPending} onClick={() => share.mutate()}>
            {share.isPending ? "Yükleniyor…" : "Paylaş"}
          </button>
        </div>
      )}

      <div className="mx-4 mt-4 grid grid-cols-2 rounded-lg border border-line bg-surface p-1">
        {(["all", "following"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md py-1.5 font-display text-xs font-bold ${tab === t ? "bg-soil text-paper" : "text-soil-soft"}`}
          >
            {t === "all" ? "Herkes" : "Takip ettiklerim"}
          </button>
        ))}
      </div>

      <div className="space-y-4 px-4 pt-4">
        {posts.data?.length === 0 && (
          <p className="clay-card p-4 text-sm text-soil-soft">
            {tab === "following" ? "Takip ettiğiniz kimse henüz paylaşım yapmadı." : "Henüz paylaşım yok. İlk fotoğrafı sen paylaş!"}
          </p>
        )}
        {posts.data?.map((p) => (
          <PostCard key={p.id} post={p} me={me.data!.id} crop={p.crop_id ? crops.data?.map.get(p.crop_id) : undefined} />
        ))}
      </div>
    </AppShell>
  );
}

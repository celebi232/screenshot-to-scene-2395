import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { db, photoUrl, type Crop } from "@/lib/garden";

export type Post = {
  id: string;
  user_id: string;
  image_path: string;
  caption: string | null;
  crop_id: string | null;
  created_at: string;
  author?: { display_name: string | null; city: string | null };
  likes: { user_id: string }[];
  comments: { count: number }[];
};

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)} dk önce`;
  if (m < 1440) return `${Math.floor(m / 60)} saat önce`;
  return `${Math.floor(m / 1440)} gün önce`;
}

export function PostCard({ post, me, crop }: { post: Post; me: string; crop?: Crop | undefined }) {
  const qc = useQueryClient();
  const [url, setUrl] = useState("");
  const [showC, setShowC] = useState(false);
  const [text, setText] = useState("");
  const liked = post.likes.some((l) => l.user_id === me);

  useEffect(() => {
    photoUrl(post.image_path).then(setUrl);
  }, [post.image_path]);

  const like = useMutation({
    mutationFn: async () =>
      liked
        ? db.from("likes").delete().eq("post_id", post.id).eq("user_id", me)
        : db.from("likes").insert({ post_id: post.id, user_id: me }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts"] }),
  });

  const comments = useQuery({
    queryKey: ["comments", post.id],
    enabled: showC,
    queryFn: async () => {
      const { data } = await db
        .from("comments")
        .select("id, body, created_at, user_id, author:profiles!comments_user_id_profiles_fkey(display_name)")
        .eq("post_id", post.id)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const addComment = useMutation({
    mutationFn: async () => db.from("comments").insert({ post_id: post.id, user_id: me, body: text.trim() }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["comments", post.id] });
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
  });

  return (
    <div className="clay-card animate-settle overflow-hidden">
      {url ? (
        <img src={url} alt={post.caption ?? "Bahçe fotoğrafı"} className="aspect-[4/3] w-full object-cover" loading="lazy" />
      ) : (
        <div className="aspect-[4/3] w-full bg-sand/70" />
      )}
      <div className="p-3">
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-full bg-sand font-display text-xs font-bold">
            {(post.author?.display_name ?? "?").slice(0, 1).toUpperCase()}
          </div>
          <Link to="/kullanici/$userId" params={{ userId: post.user_id }} className="flex-1">
            <div className="font-display text-sm font-semibold leading-tight">{post.author?.display_name ?? "Bahçıvan"}</div>
            <div className="font-mono text-[10px] text-soil-soft">
              {ago(post.created_at)} {post.author?.city ? `· ${post.author.city}` : ""}
            </div>
          </Link>
          {crop && (
            <span className="rounded-full border border-accent/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-accent">
              {crop.name}
            </span>
          )}
        </div>
        {post.caption && <p className="mt-2 text-[13px] leading-snug text-soil/85">{post.caption}</p>}
        <div className="mt-3 flex items-center gap-4 text-soil-soft">
          <button onClick={() => like.mutate()} className={`flex items-center gap-1.5 font-mono text-[11px] ${liked ? "text-accent" : ""}`}>
            <span className={`size-2 rounded-full ${liked ? "bg-accent" : "border border-soil-soft"}`} />
            {post.likes.length} beğeni
          </button>
          <button onClick={() => setShowC((s) => !s)} className="flex items-center gap-1.5 font-mono text-[11px]">
            <span className="size-1.5 rounded-full bg-soil-soft/50" />
            {post.comments[0]?.count ?? 0} yorum
          </button>
        </div>
        {showC && (
          <div className="mt-3 space-y-2 border-t border-line/70 pt-3">
            {comments.data?.map((c) => (
              <p key={c.id} className="text-[12px]">
                <b className="font-display">{c.author?.display_name ?? "Bahçıvan"}</b> {c.body}
              </p>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) addComment.mutate();
              }}
              className="flex gap-2"
            >
              <input className="field py-1.5" placeholder="Yorum yaz…" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
              <button className="btn-clay px-3 py-1.5 text-xs" disabled={!text.trim()}>
                Gönder
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

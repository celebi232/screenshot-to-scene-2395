import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { db, fmtDate, progress, stage, type Profile } from "@/lib/garden";
import { useCrops, usePlantings } from "@/lib/queries";
import { PostCard, type Post } from "./PostCard";
import { POST_SELECT } from "@/routes/akis";

export function ProfileView({ userId, me }: { userId: string; me: string }) {
  const qc = useQueryClient();
  const crops = useCrops();
  const plantings = usePlantings(userId);
  const isMe = userId === me;

  const data = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const [p, followers, following, amI] = await Promise.all([
        db.from("profiles").select("*").eq("id", userId).maybeSingle(),
        db.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId),
        db.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId),
        db.from("follows").select("follower_id").eq("follower_id", me).eq("following_id", userId).maybeSingle(),
      ]);
      return {
        profile: p.data as Profile | null,
        followers: followers.count ?? 0,
        following: following.count ?? 0,
        isFollowing: !!amI.data,
      };
    },
  });

  const posts = useQuery({
    queryKey: ["posts", "user", userId],
    queryFn: async () => {
      const { data } = await db.from("posts").select(POST_SELECT).eq("user_id", userId).order("created_at", { ascending: false });
      return (data ?? []) as Post[];
    },
  });

  const follow = useMutation({
    mutationFn: async () =>
      data.data?.isFollowing
        ? db.from("follows").delete().eq("follower_id", me).eq("following_id", userId)
        : db.from("follows").insert({ follower_id: me, following_id: userId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile", userId] }),
  });

  const p = data.data?.profile;

  return (
    <div className="px-4 pt-4">
      <div className="flex items-center gap-3">
        <div className="grid size-14 -skew-x-6 place-items-center rounded-lg bg-soil font-display text-xl font-extrabold text-paper">
          {(p?.display_name ?? "?").slice(0, 1).toUpperCase()}
        </div>
        <div className="flex-1">
          <div className="font-display text-xl font-extrabold leading-tight">{p?.display_name ?? "Bahçıvan"}</div>
          <div className="font-mono text-[11px] text-soil-soft">
            @{p?.username} {p?.city ? `· ${p.city}` : ""}
          </div>
        </div>
        {!isMe && (
          <button
            onClick={() => follow.mutate()}
            disabled={follow.isPending}
            className={data.data?.isFollowing ? "btn-ghost" : "btn-clay px-3 py-2 text-xs"}
          >
            {data.data?.isFollowing ? "Takiptesin" : "Takip et"}
          </button>
        )}
      </div>
      {p?.bio && <p className="mt-3 text-sm text-soil/85">{p.bio}</p>}
      <div className="mt-4 grid grid-cols-3 border-y border-line/70 py-3 text-center">
        <Num v={posts.data?.length ?? 0} l="Gönderi" />
        <Num v={data.data?.followers ?? 0} l="Takipçi" />
        <Num v={data.data?.following ?? 0} l="Takip" />
      </div>

      <h2 className="mt-5 text-base font-bold">Yetiştirdikleri</h2>
      <div className="mt-2 space-y-2">
        {plantings.data?.length === 0 && <p className="text-sm text-soil-soft">Aktif ekim yok.</p>}
        {plantings.data?.map((pl) => {
          const c = crops.data?.map.get(pl.crop_id);
          if (!c) return null;
          const pr = progress(pl, c);
          return (
            <div key={pl.id} className="clay-card flex items-center gap-3 p-3">
              <span className="text-xl">{c.emoji}</span>
              <div className="flex-1">
                <div className="flex justify-between">
                  <span className="font-display text-sm font-bold">{c.name}</span>
                  <span className="font-mono text-[10px] text-soil-soft">{stage(pr.pct)}</span>
                </div>
                <div className="mt-1.5 h-1 rounded-full bg-line/70">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${pr.pct}%` }} />
                </div>
                <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-soil-soft">Hasat · {fmtDate(pr.harvest)}</div>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-5 text-base font-bold">Paylaşımlar</h2>
      <div className="mt-2 space-y-4 pb-6">
        {posts.data?.length === 0 && <p className="text-sm text-soil-soft">Henüz paylaşım yok.</p>}
        {posts.data?.map((post) => (
          <PostCard key={post.id} post={post} me={me} crop={post.crop_id ? crops.data?.map.get(post.crop_id) : undefined} />
        ))}
      </div>
    </div>
  );
}

function Num({ v, l }: { v: number; l: string }) {
  return (
    <div>
      <div className="font-display text-lg font-extrabold">{v}</div>
      <div className="text-[10px] text-soil-soft">{l}</div>
    </div>
  );
}

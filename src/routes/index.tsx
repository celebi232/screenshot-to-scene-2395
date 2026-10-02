import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell, SectionTitle } from "@/components/AppShell";
import { requireUser, useMe } from "@/lib/auth";
import { useCrops, usePlantings, useWeather } from "@/lib/queries";
import { db, dailyTasks, fmtDate, irrigationVerdict, progress, stage } from "@/lib/garden";
import { askNotificationPermission, notifyOnce } from "@/lib/notify";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: requireUser,
  head: () => ({
    meta: [
      { title: "Bugün — Tarla" },
      { name: "description", content: "Şehrinizin hava durumu, bugünkü sulama kararı, bakım görevleri ve ekim ilerlemesi." },
      { property: "og:title", content: "Bugün — Tarla" },
      { property: "og:description", content: "Hava durumuna göre sulama kararı ve bahçe takibi." },
    ],
  }),
  component: Home,
});

function Home() {
  const qc = useQueryClient();
  const me = useMe();
  const city = me.data?.profile?.city ?? null;
  const weather = useWeather(city);
  const crops = useCrops();
  const plantings = usePlantings(me.data?.id);
  const list = plantings.data ?? [];
  const verdict = irrigationVerdict(weather.data, list);
  const todayStr = new Date().toISOString().slice(0, 10);

  const done = useQuery({
    queryKey: ["tasks-done", me.data?.id, todayStr],
    enabled: !!me.data?.id,
    queryFn: async () => {
      const { data } = await db.from("care_tasks").select("title").eq("due_date", todayStr).eq("done", true);
      return new Set<string>((data ?? []).map((r: any) => r.title));
    },
  });

  const tasks = useMemo(
    () => (crops.data ? dailyTasks(list, crops.data.map, verdict) : []),
    [crops.data, list, verdict.needed],
  );

  const complete = useMutation({
    mutationFn: async (t: { key: string; planting_id: string }) => {
      await db.from("care_tasks").insert({
        user_id: me.data!.id,
        planting_id: t.planting_id,
        title: t.key,
        task_type: t.key.split("-")[0],
        due_date: todayStr,
        done: true,
      });
      if (t.key.startsWith("su-"))
        await db.from("plantings").update({ last_watered_at: new Date().toISOString() }).eq("id", t.planting_id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks-done"] }),
  });

  // Hasat yaklaşınca bildirim
  useEffect(() => {
    if (!crops.data) return;
    askNotificationPermission();
    for (const p of list) {
      const c = crops.data.map.get(p.crop_id);
      if (!c) continue;
      const { left } = progress(p, c);
      if (left <= 7)
        notifyOnce(
          `hasat-${p.id}`,
          `${c.emoji} ${c.name} hasadı yaklaşıyor`,
          left > 0 ? `Tahmini hasada ${left} gün kaldı.` : "Hasat zamanı geldi!",
        );
    }
  }, [crops.data, list]);

  const w = weather.data;
  const t0 = w?.days[0];
  const month = new Date().getMonth() + 1;
  const seasonal = (crops.data?.list ?? []).filter((c) => c.planting_months.includes(month)).slice(0, 6);

  return (
    <AppShell>
      <div className="glass sticky top-0 z-20 border-b border-line/70 px-4 pb-3 pt-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[22px] font-extrabold leading-none tracking-tight">{city ?? "Şehir seçin"}</h1>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-soil-soft">
            Bugün · {new Date().toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="grid size-9 -skew-x-12 place-items-center rounded-[4px] bg-soil font-display text-sm font-extrabold text-paper">
            {w ? `${w.temp}°` : "–"}
          </div>
          <div className="grid flex-1 grid-cols-3 gap-2">
            <Stat v={t0 ? `${t0.rainProb}%` : "–"} l="Yağmur" />
            <Stat v={t0 ? t0.rainMm.toFixed(1) : "–"} l="mm" />
            <Stat v={w ? `${w.humidity}%` : "–"} l="Nem" />
          </div>
        </div>
        {weather.isError && <p className="mt-2 text-xs text-destructive">Hava durumu alınamadı. Şehri profilden kontrol edin.</p>}
      </div>

      <div className="px-4 pt-4">
        <div key={verdict.title} className="relative animate-stamp overflow-hidden rounded-xl bg-soil p-4 text-paper ring-1 ring-soil/10">
          <div className="absolute -left-8 -top-10 size-32 rotate-12 bg-paper/5" />
          <div className={`absolute -bottom-14 right-2 size-40 -rotate-12 ${verdict.needed ? "bg-accent/15" : "bg-moss/25"}`} />
          <div className="relative">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-paper/55">Sulama Kararı</div>
            <div className="mt-1 inline-flex items-center gap-2">
              <span className={`size-2 rounded-full ${verdict.needed ? "bg-accent" : "bg-moss"}`} />
              <span className="font-display text-2xl font-extrabold tracking-tight">{verdict.title}</span>
            </div>
            <p className="mt-2 text-[13px] leading-snug text-paper/75">{verdict.reason}</p>
            {w && (
              <div className="mt-3 flex gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-paper/50">
                {w.days.slice(1).map((d) => (
                  <span key={d.date}>
                    {new Date(d.date).toLocaleDateString("tr-TR", { weekday: "short" })} {d.tMax}° · {d.rainProb}%
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 px-4">
        <SectionTitle title="Bugünkü İşler" meta={`${tasks.length} görev`} />
        <div className="mt-2 divide-y divide-line/70 border-y border-line/70">
          {tasks.length === 0 && <p className="py-3 text-sm text-soil-soft">Bugün için görev yok.</p>}
          {tasks.map((t) => {
            const isDone = done.data?.has(t.key);
            return (
              <button
                key={t.key}
                disabled={isDone || complete.isPending}
                onClick={() => complete.mutate(t)}
                className="flex w-full items-center gap-3 py-2.5 text-left"
              >
                <span
                  className={`size-5 shrink-0 rounded-full border-2 ${isDone ? "border-moss bg-moss" : "border-accent"}`}
                />
                <div className="flex-1">
                  <div className={`text-sm font-semibold leading-tight ${isDone ? "text-soil-soft line-through" : ""}`}>
                    {t.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-soil-soft">{t.detail}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <div className="px-4">
          <SectionTitle title="Ekim İlerlemesi" meta={`${list.length} aktif`} />
        </div>
        <div className="no-scrollbar mt-2 flex gap-3 overflow-x-auto px-4 pb-1">
          {list.length === 0 && (
            <Link to="/ekimlerim" className="clay-card w-full p-4 text-sm text-soil-soft">
              Henüz ekim yok. <span className="font-semibold text-accent">İlk ürününü ekle →</span>
            </Link>
          )}
          {list.map((p, i) => {
            const c = crops.data?.map.get(p.crop_id);
            if (!c) return null;
            const pr = progress(p, c);
            return (
              <div key={p.id} style={{ animationDelay: `${i * 60}ms` }} className="clay-card w-44 shrink-0 animate-settle p-3">
                <div className="flex items-center gap-2">
                  <span>{c.emoji}</span>
                  <div className="font-display text-sm font-bold">{c.name}</div>
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-soil-soft">{stage(pr.pct)}</div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1 flex-1 rounded-full bg-line/70">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${pr.pct}%` }} />
                  </div>
                  <span className="font-mono text-[10px] font-medium">{pr.left > 0 ? `${pr.left} gün` : "Hazır"}</span>
                </div>
                <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-soil-soft">
                  Hasat · {fmtDate(pr.harvest)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 px-4 pb-6">
        <SectionTitle title="Sezon İçin Tohum" meta={new Date().toLocaleDateString("tr-TR", { month: "long" })} />
        <div className="no-scrollbar mt-2 flex gap-3 overflow-x-auto pb-1">
          {seasonal.map((c) => (
            <Link key={c.id} to="/tohumlar" search={{ urun: c.id }} className="clay-card w-40 shrink-0 p-3">
              <div className="font-display text-sm font-bold">
                {c.emoji} {c.name}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-soil-soft">{c.growth_days} günde hasat</div>
              <div className="mt-2 flex justify-between text-[10px]">
                <span className="text-soil-soft">Bitki başı</span>
                <span className="font-mono">{c.area_per_plant_m2} m²</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-soil-soft">Tohum</span>
                <span className="font-mono">{c.seed_grams_per_m2} g/m²</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ v, l }: { v: string; l: string }) {
  return (
    <div>
      <div className="font-mono text-base leading-none">{v}</div>
      <div className="text-[10px] leading-tight text-soil-soft">{l}</div>
    </div>
  );
}

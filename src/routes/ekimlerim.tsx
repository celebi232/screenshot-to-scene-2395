import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/AppShell";
import { requireUser, useMe } from "@/lib/auth";
import { useCrops, usePlantings } from "@/lib/queries";
import { db, fmtDate, progress, stage, type Crop } from "@/lib/garden";

export const Route = createFileRoute("/ekimlerim")({
  ssr: false,
  beforeLoad: requireUser,
  head: () => ({
    meta: [
      { title: "Ekimlerim — Tarla" },
      { name: "description", content: "Ektiğiniz ürünler, yetişme süreleri, tahmini hasat tarihleri ve bakım bilgileri." },
      { property: "og:title", content: "Ekimlerim — Tarla" },
      { property: "og:description", content: "Ekim ve hasat takibi." },
    ],
  }),
  component: Plantings,
});

function Plantings() {
  const qc = useQueryClient();
  const me = useMe();
  const crops = useCrops();
  const plantings = usePlantings(me.data?.id);
  const [open, setOpen] = useState(false);
  const [cropId, setCropId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [area, setArea] = useState("2");
  const [detail, setDetail] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("plantings").insert({
        user_id: me.data!.id,
        crop_id: cropId,
        planted_on: date,
        area_m2: Number(area) || 1,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ekim eklendi");
      setOpen(false);
      setCropId("");
      qc.invalidateQueries({ queryKey: ["plantings"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const harvest = useMutation({
    mutationFn: async (id: string) => db.from("plantings").update({ harvested: true }).eq("id", id),
    onSuccess: () => {
      toast.success("Hasat edildi olarak işaretlendi");
      qc.invalidateQueries({ queryKey: ["plantings"] });
    },
  });

  const selected = crops.data?.map.get(cropId);

  return (
    <AppShell>
      <PageHeader
        title="Ekimlerim"
        right={
          <button className="btn-clay px-3 py-1.5 text-xs" onClick={() => setOpen((o) => !o)}>
            {open ? "Kapat" : "+ Ekim ekle"}
          </button>
        }
      />

      {open && (
        <div className="mx-4 mt-4 animate-settle clay-card space-y-3 p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-soil-soft">Ne ektin?</div>
          <div className="grid grid-cols-4 gap-2">
            {crops.data?.list.map((c) => (
              <button
                key={c.id}
                onClick={() => setCropId(c.id)}
                className={`rounded-lg border p-2 text-center ${
                  cropId === c.id ? "border-accent bg-accent/10" : "border-line bg-paper"
                }`}
              >
                <div className="text-xl">{c.emoji}</div>
                <div className="mt-0.5 truncate text-[10px] font-semibold">{c.name}</div>
              </button>
            ))}
          </div>
          {selected && (
            <p className="text-xs text-soil-soft">
              Ortalama yetişme süresi <b className="text-soil">{selected.growth_days} gün</b> · tahmini hasat{" "}
              <b className="text-soil">
                {fmtDate(new Date(new Date(date).getTime() + selected.growth_days * 86400000))}
              </b>
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-soil-soft">
              Ekim tarihi
              <input type="date" className="field mt-1" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="text-xs text-soil-soft">
              Alan (m²)
              <input type="number" min="0.1" step="0.1" className="field mt-1" value={area} onChange={(e) => setArea(e.target.value)} />
            </label>
          </div>
          <button className="btn-clay w-full" disabled={!cropId || add.isPending} onClick={() => add.mutate()}>
            Kaydet
          </button>
        </div>
      )}

      <div className="space-y-3 px-4 pt-4">
        {plantings.data?.length === 0 && !open && (
          <p className="clay-card p-4 text-sm text-soil-soft">Henüz ekim eklemediniz. Sağ üstten ilk ürününüzü ekleyin.</p>
        )}
        {plantings.data?.map((p) => {
          const c = crops.data?.map.get(p.crop_id);
          if (!c) return null;
          const pr = progress(p, c);
          const isOpen = detail === p.id;
          return (
            <div key={p.id} className="clay-card animate-settle p-4">
              <button className="w-full text-left" onClick={() => setDetail(isOpen ? null : p.id)}>
                <div className="flex items-baseline justify-between">
                  <div className="font-display text-lg font-bold">
                    {c.emoji} {c.name}
                  </div>
                  <span className="font-mono text-[10px] text-soil-soft">
                    {new Date(p.planted_on).toLocaleDateString("tr-TR")} · {p.area_m2} m²
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-soil-soft">
                  {stage(pr.pct)} · {c.growth_days} günlük ürün
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-line/70">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${pr.pct}%` }} />
                  </div>
                  <span className="font-mono text-[11px]">{pr.pct}%</span>
                </div>
                <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-soil-soft">
                  <span>Hasat · {fmtDate(pr.harvest)}</span>
                  <span className={pr.left <= 7 ? "text-accent" : ""}>
                    {pr.left > 0 ? `${pr.left} gün kaldı` : "Hasat zamanı"}
                  </span>
                </div>
              </button>
              {isOpen && <CareInfo c={c} />}
              {isOpen && (
                <button className="btn-ghost mt-3 w-full" onClick={() => harvest.mutate(p.id)}>
                  Hasat ettim
                </button>
              )}
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}

export function CareInfo({ c }: { c: Crop }) {
  const rows = [
    ["Sulama", c.water_need],
    ["Gübre", c.fertilizer],
    ["Güneş", c.sun_need],
    ["Sıcaklık", `${c.temp_min}–${c.temp_max}°C`],
  ];
  return (
    <div className="mt-3 border-t border-line/70 pt-3">
      <div className="divide-y divide-line/60">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-3 py-1.5 text-[12px]">
            <span className="w-16 shrink-0 text-soil-soft">{k}</span>
            <span className="font-medium">{v}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 rounded-lg bg-sand/60 p-2.5 text-[12px] leading-snug">{c.care_notes}</p>
    </div>
  );
}

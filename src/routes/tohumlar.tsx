import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { AppShell, PageHeader } from "@/components/AppShell";
import { requireUser, useMe } from "@/lib/auth";
import { useCrops } from "@/lib/queries";
import { CareInfo } from "./ekimlerim";

const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export const Route = createFileRoute("/tohumlar")({
  ssr: false,
  beforeLoad: requireUser,
  validateSearch: z.object({ urun: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Tohumlar — Tarla" },
      { name: "description", content: "Şehrinize ve mevsime uygun ürünler, gerekli alan ve tohum miktarı hesaplayıcı." },
      { property: "og:title", content: "Tohumlar — Tarla" },
      { property: "og:description", content: "Mevsime uygun tohumlar ve miktar hesaplama." },
    ],
  }),
  component: Seeds,
});

function Seeds() {
  const { urun } = Route.useSearch();
  const me = useMe();
  const crops = useCrops();
  const [showAll, setShowAll] = useState(false);
  const [sel, setSel] = useState<string | null>(urun ?? null);
  const [area, setArea] = useState("5");
  const month = new Date().getMonth() + 1;
  const all = crops.data?.list ?? [];
  const list = showAll ? all : all.filter((c) => c.planting_months.includes(month));

  return (
    <AppShell>
      <PageHeader
        title="Tohumlar"
        right={<span className="font-mono text-[10px] uppercase tracking-[0.14em] text-soil-soft">{me.data?.profile?.city}</span>}
      />
      <div className="px-4 pt-4">
        <p className="text-sm text-soil-soft">
          {showAll ? "Tüm ürünler" : `${MONTHS[month - 1]} ayında ekilebilecek ürünler`} · Türkiye iklimine göre genel takvim.
        </p>
        <button className="mt-2 font-display text-xs font-bold text-accent" onClick={() => setShowAll((s) => !s)}>
          {showAll ? "Yalnızca bu ay" : "Tümünü göster →"}
        </button>
      </div>

      <div className="space-y-3 px-4 pt-3">
        {list.length === 0 && <p className="clay-card p-4 text-sm text-soil-soft">Bu ay için öneri yok.</p>}
        {list.map((c) => {
          const open = sel === c.id;
          const a = Number(area) || 0;
          const plants = Math.max(1, Math.floor(a / c.area_per_plant_m2));
          const grams = a * c.seed_grams_per_m2;
          return (
            <div key={c.id} className="clay-card p-4">
              <button className="w-full text-left" onClick={() => setSel(open ? null : c.id)}>
                <div className="flex items-baseline justify-between">
                  <div className="font-display text-base font-bold">
                    {c.emoji} {c.name}
                  </div>
                  <span className="font-mono text-[10px] text-soil-soft">{c.growth_days} gün</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <Cell l="Bitki başı" v={`${c.area_per_plant_m2} m²`} />
                  <Cell l="Tohum" v={`${c.seed_grams_per_m2} g/m²`} />
                  <Cell l="Ekim" v={c.planting_months.map((m) => MONTHS[m - 1]).join(", ")} />
                </div>
              </button>

              {open && (
                <div className="mt-3 animate-settle space-y-3">
                  <div className="rounded-lg bg-soil p-3 text-paper">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-paper/55">Bahçem için hesapla</div>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-20 rounded-md bg-paper/10 px-2 py-1.5 font-mono text-sm text-paper outline-none"
                      />
                      <span className="text-sm text-paper/70">m² alan için</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div>
                        <div className="font-display text-2xl font-extrabold">{plants}</div>
                        <div className="text-[11px] text-paper/60">yaklaşık bitki</div>
                      </div>
                      <div>
                        <div className="font-display text-2xl font-extrabold">
                          {grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${grams.toFixed(1)} g`}
                        </div>
                        <div className="text-[11px] text-paper/60">önerilen tohum</div>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg border border-moss/30 bg-moss/10 p-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-moss">Kendi tohumunu elde et</div>
                    <p className="mt-1 text-[12px] leading-snug">{c.seed_saving}</p>
                  </div>
                  <CareInfo c={c} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}

function Cell({ l, v }: { l: string; v: string }) {
  return (
    <div>
      <div className="text-soil-soft">{l}</div>
      <div className="truncate font-mono font-medium">{v}</div>
    </div>
  );
}

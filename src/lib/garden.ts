import { supabase } from "@/integrations/supabase/client";
import type { Weather } from "./weather.functions";

// Tablolar için gevşek tipli istemci
export const db = supabase as any;

export type Crop = {
  id: string;
  name: string;
  emoji: string;
  growth_days: number;
  water_need: string;
  water_days_interval: number;
  fertilizer: string;
  fertilizer_days_interval: number;
  sun_need: string;
  temp_min: number;
  temp_max: number;
  care_notes: string;
  planting_months: number[];
  area_per_plant_m2: number;
  seed_grams_per_m2: number;
  seed_saving: string;
};

export type Planting = {
  id: string;
  user_id: string;
  crop_id: string;
  planted_on: string;
  area_m2: number;
  notes: string | null;
  harvested: boolean;
  last_watered_at: string | null;
};

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  city: string | null;
  bio: string | null;
};

const DAY = 86400000;
export const today = () => new Date(new Date().toDateString());

export function progress(p: Planting, c: Crop) {
  const start = new Date(p.planted_on);
  const harvest = new Date(start.getTime() + c.growth_days * DAY);
  const elapsed = Math.floor((today().getTime() - start.getTime()) / DAY);
  const left = Math.ceil((harvest.getTime() - today().getTime()) / DAY);
  const pct = Math.max(0, Math.min(100, Math.round((elapsed / c.growth_days) * 100)));
  return { harvest, left, pct, elapsed };
}

export function stage(pct: number) {
  if (pct < 15) return "Çimlenme";
  if (pct < 45) return "Fide / büyüme";
  if (pct < 75) return "Çiçeklenme";
  if (pct < 100) return "Olgunlaşma";
  return "Hasat zamanı";
}

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

export type Verdict = { needed: boolean; title: string; reason: string };

export function irrigationVerdict(w: Weather | undefined, plantings: Planting[]): Verdict {
  if (!w) return { needed: false, title: "Hava durumu bekleniyor", reason: "Şehir verisi yükleniyor." };
  const t = w.days[0]!;
  const tm = w.days[1];
  if (plantings.length === 0)
    return { needed: false, title: "Henüz ekim yok", reason: "Ekimlerim sekmesinden ilk ürününüzü ekleyin." };
  if (t.rainMm >= 3 || t.rainProb >= 60)
    return {
      needed: false,
      title: "Bugün Sulama Gereksiz",
      reason: `Bugün %${t.rainProb} yağış ihtimali, ~${t.rainMm.toFixed(1)} mm yağmur bekleniyor.`,
    };
  if (tm && (tm.rainMm >= 5 || tm.rainProb >= 70))
    return {
      needed: false,
      title: "Bugün Sulama Gereksiz",
      reason: `Yarın ~${tm.rainMm.toFixed(1)} mm yağmur bekleniyor; beklemek daha iyi.`,
    };
  const hot = t.tMax >= 30;
  return {
    needed: true,
    title: "Bugün Sulama Gerekli",
    reason: `Yağış beklenmiyor (%${t.rainProb}), en yüksek ${t.tMax}°C. ${
      hot ? "Sıcak gün: sabah erken veya akşamüstü sulayın." : "Sabah saatlerinde dipten sulayın."
    }`,
  };
}

export type Task = { key: string; title: string; detail: string; planting_id: string };

export function dailyTasks(plantings: Planting[], crops: Map<string, Crop>, verdict: Verdict): Task[] {
  const out: Task[] = [];
  for (const p of plantings) {
    const c = crops.get(p.crop_id);
    if (!c) continue;
    const { elapsed, left } = progress(p, c);
    if (verdict.needed && elapsed % c.water_days_interval === 0)
      out.push({ key: `su-${p.id}`, title: `${c.name} — sulama`, detail: c.water_need, planting_id: p.id });
    if (elapsed > 0 && elapsed % c.fertilizer_days_interval === 0)
      out.push({ key: `gubre-${p.id}`, title: `${c.name} — gübreleme`, detail: c.fertilizer, planting_id: p.id });
    if (left <= 7 && left >= -7)
      out.push({
        key: `hasat-${p.id}`,
        title: `${c.name} — hasat kontrolü`,
        detail: left > 0 ? `${left} gün kaldı` : "Hasat zamanı geldi",
        planting_id: p.id,
      });
  }
  return out;
}

export async function photoUrl(path: string) {
  const { data } = await supabase.storage.from("garden-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? "";
}

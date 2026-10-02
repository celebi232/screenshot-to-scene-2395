import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Hava durumu sağlayıcısı: Open-Meteo (anahtar gerektirmez).
// Başka bir sağlayıcıya geçmek için yalnızca fetchForecast'ı değiştirin;
// anahtar gerekirse process.env üzerinden handler içinde okuyun.

export type DayForecast = {
  date: string;
  tMax: number;
  tMin: number;
  rainProb: number;
  rainMm: number;
};

export type Weather = {
  city: string;
  temp: number;
  humidity: number;
  wind: number;
  days: DayForecast[];
};

async function geocode(city: string) {
  const r = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr&countryCode=TR`,
  );
  const j = (await r.json()) as { results?: { latitude: number; longitude: number; name: string }[] };
  const hit = j.results?.[0];
  if (!hit) throw new Error("Şehir bulunamadı");
  return { lat: hit.latitude, lon: hit.longitude, name: hit.name };
}

async function fetchForecast(lat: number, lon: number) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum` +
    `&timezone=Europe%2FIstanbul&forecast_days=4`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("Hava durumu alınamadı");
  return (await r.json()) as any;
}

export const getWeather = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ city: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data }): Promise<Weather> => {
    const g = await geocode(data.city);
    const f = await fetchForecast(g.lat, g.lon);
    const d = f.daily;
    return {
      city: g.name,
      temp: Math.round(f.current.temperature_2m),
      humidity: Math.round(f.current.relative_humidity_2m),
      wind: Math.round(f.current.wind_speed_10m),
      days: d.time.map((t: string, i: number) => ({
        date: t,
        tMax: Math.round(d.temperature_2m_max[i]),
        tMin: Math.round(d.temperature_2m_min[i]),
        rainProb: d.precipitation_probability_max[i] ?? 0,
        rainMm: d.precipitation_sum[i] ?? 0,
      })),
    };
  });

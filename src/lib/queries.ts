import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { db, type Crop, type Planting } from "./garden";
import { getWeather } from "./weather.functions";

export function useCrops() {
  return useQuery({
    queryKey: ["crops"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await db.from("crops").select("*").order("name");
      if (error) throw error;
      const list = data as Crop[];
      return { list, map: new Map(list.map((c) => [c.id, c])) };
    },
  });
}

export function usePlantings(userId: string | undefined) {
  return useQuery({
    queryKey: ["plantings", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await db
        .from("plantings")
        .select("*")
        .eq("user_id", userId)
        .eq("harvested", false)
        .order("planted_on", { ascending: false });
      if (error) throw error;
      return data as Planting[];
    },
  });
}

export function useWeather(city: string | null | undefined) {
  const fn = useServerFn(getWeather);
  return useQuery({
    queryKey: ["weather", city],
    enabled: !!city,
    staleTime: 30 * 60 * 1000,
    queryFn: () => fn({ data: { city: city! } }),
  });
}

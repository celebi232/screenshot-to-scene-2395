import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { CITIES } from "@/lib/cities";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Giriş yap — Tarla" },
      { name: "description", content: "Tarla'ya giriş yapın veya şehrinizi seçerek kayıt olun." },
      { property: "og:title", content: "Giriş yap — Tarla" },
      { property: "og:description", content: "Tarla'ya giriş yapın veya şehrinizi seçerek kayıt olun." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        nav({ to: "/" });
      } else {
        if (!city.trim()) throw new Error("Lütfen şehrinizi seçin veya yazın.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name || email.split("@")[0], city: city.trim() },
          },
        });
        if (error) throw error;
        if (data.session) nav({ to: "/" });
        else toast.success("E-postanızı kontrol edin", { description: "Hesabınızı onaylamak için bağlantıya tıklayın." });
      }
    } catch (err: any) {
      toast.error(err.message ?? "Bir hata oluştu");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error("Google ile giriş başarısız");
    else if (!r.redirected) nav({ to: "/" });
  }

  return (
    <div className="min-h-screen bg-paper px-5 py-10">
      <div className="mx-auto w-full max-w-[400px]">
        <div className="animate-stamp">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-soil-soft">Bahçe defteri</div>
          <h1 className="mt-1 text-4xl font-black tracking-tight">Tarla</h1>
          <p className="mt-2 text-sm text-soil-soft">
            Hava durumuna göre sulama kararı, ekim ve hasat takibi.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 rounded-lg border border-line bg-surface p-1">
          {(["in", "up"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md py-2 font-display text-sm font-bold ${
                mode === m ? "bg-soil text-paper" : "text-soil-soft"
              }`}
            >
              {m === "in" ? "Giriş yap" : "Kayıt ol"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === "up" && (
            <>
              <input className="field" placeholder="Adınız" value={name} onChange={(e) => setName(e.target.value)} />
              <div>
                <input
                  className="field"
                  list="cities"
                  placeholder="Şehriniz (seçin veya yazın)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
                <datalist id="cities">
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name} />
                  ))}
                </datalist>
              </div>
            </>
          )}
          <input
            className="field"
            type="email"
            placeholder="E-posta"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="field"
            type="password"
            placeholder="Şifre (en az 6 karakter)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button className="btn-clay w-full" disabled={busy}>
            {busy ? "Bekleyin…" : mode === "in" ? "Giriş yap" : "Kayıt ol"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 font-mono text-[10px] uppercase text-soil-soft">
          <span className="h-px flex-1 bg-line" /> veya <span className="h-px flex-1 bg-line" />
        </div>
        <button onClick={google} className="btn-ghost w-full py-2.5">
          Google ile devam et
        </button>
      </div>
    </div>
  );
}

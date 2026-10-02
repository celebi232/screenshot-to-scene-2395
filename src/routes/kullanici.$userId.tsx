import { createFileRoute, useRouter } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { ProfileView } from "@/components/ProfileView";
import { requireUser, useMe } from "@/lib/auth";

export const Route = createFileRoute("/kullanici/$userId")({
  ssr: false,
  beforeLoad: requireUser,
  head: () => ({
    meta: [
      { title: "Bahçıvan profili — Tarla" },
      { name: "description", content: "Bahçıvanın yetiştirdiği ürünler, ilerlemesi ve paylaşımları." },
      { property: "og:title", content: "Bahçıvan profili — Tarla" },
      { property: "og:description", content: "Yetiştirilen ürünler ve paylaşımlar." },
    ],
  }),
  component: UserPage,
});

function UserPage() {
  const { userId } = Route.useParams();
  const me = useMe();
  const router = useRouter();
  return (
    <AppShell>
      <PageHeader
        title="Bahçıvan"
        right={
          <button className="font-display text-xs font-bold text-accent" onClick={() => router.history.back()}>
            ← Geri
          </button>
        }
      />
      {me.data && <ProfileView userId={userId} me={me.data.id} />}
    </AppShell>
  );
}

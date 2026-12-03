import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listNotifications } from "@/lib/queries";
import { getLiveSummary, getSidebarData } from "@/lib/sidebar-data";
import { NAV_COOKIE } from "@/lib/sidebar-types";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Portal admin",
  robots: { index: false, follow: false },
};

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/admin/login");

  const [notifications, sidebar, live, jar] = await Promise.all([
    listNotifications(user),
    getSidebarData(user),
    getLiveSummary(user),
    cookies(),
  ]);

  return (
    <AdminShell
      accountName={user.role === "empresa" ? user.username : "Maria Paula"}
      accountRole={user.role === "empresa" ? "Admin de empresa" : "Acceso total"}
      showDocs={user.role === "super"}
      sidebar={sidebar}
      live={live}
      initialRail={jar.get(NAV_COOKIE)?.value === "rail"}
      notifications={notifications}
    >
      {children}
    </AdminShell>
  );
}

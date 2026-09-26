import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth/roles";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = {
  title: "Admin · ParaFikra",
  description: "Tableau de bord d'administration ParaFikra",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ view?: string; gmail?: string }> }) {
  const session = await getStaffSession();
  if (!session) redirect("/login?next=/admin");
  if (session.role !== "admin") redirect("/confirmation");
  const params = await searchParams;
  return <AdminShell initialView={["catalog", "products"].includes(params.view ?? "") ? "products" : params.view === "settings" ? "settings" : undefined} gmailResult={params.gmail} />;
}

import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth/roles";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = {
  title: "Admin · ParaFikra",
  description: "Tableau de bord d'administration ParaFikra",
};

export default async function AdminPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login?next=/admin");
  if (session.role !== "admin") redirect("/confirmation");
  return <AdminShell />;
}

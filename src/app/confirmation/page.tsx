import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth/roles";
import { ConfirmationShell } from "@/components/confirmation/confirmation-shell";

export const metadata = {
  title: "Confirmation · ParaFikra",
  description: "Espace confirmateur de commandes ParaFikra",
};

export default async function ConfirmationPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login?next=/confirmation");
  if (session.role !== "admin" && session.role !== "confirmateur")
    redirect("/login");
  return <ConfirmationShell />;
}

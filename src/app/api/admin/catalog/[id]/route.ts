import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";
import { reviewProduct } from "@/lib/catalog/review";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, status, session } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const { id } = await params;
  try {
    const body = await req.json();
    const product = await db.$transaction(tx => reviewProduct(tx, id, body, session!.userId), { isolationLevel: "Serializable" });
    return NextResponse.json({ product });
  } catch (error: any) {
    return NextResponse.json({ error: error.code === "P2034" ? "Stock modifié simultanément. Actualisez et réessayez." : error.message }, { status: 409 });
  }
}

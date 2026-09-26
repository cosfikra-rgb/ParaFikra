import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/roles";

/**
 * PATCH /api/inventory/:id
 * body: { action: "add" | "subtract" | "set", value: number, reason?: string, note?: string }
 *
 * Updates the inventory quantity and records an InventoryMovement audit row.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  const productState = await db.product.findUnique({ where: { id }, select: { importKey: true } });
  if (productState?.importKey) return NextResponse.json({ error: "Gérez le stock des lots via Produits → Modifier." }, { status: 409 });
  const body = await req.json();
  const { action, value, reason, note } = body as {
    action: "add" | "subtract" | "set";
    value: number;
    reason?: string;
    note?: string;
  };

  if (!["add", "subtract", "set"].includes(action)) {
    return NextResponse.json({ error: "Action invalide" }, { status: 400 });
  }
  if (typeof value !== "number" || Number.isNaN(value)) {
    return NextResponse.json({ error: "Valeur invalide" }, { status: 400 });
  }

  const inventory = await db.inventory.findUnique({
    where: { productId: id },
  });
  if (!inventory)
    return NextResponse.json(
      { error: "Stock introuvable" },
      { status: 404 },
    );

  let newQty: number;
  let delta: number;
  if (action === "add") {
    newQty = inventory.quantity + value;
    delta = value;
  } else if (action === "subtract") {
    newQty = Math.max(0, inventory.quantity - value);
    delta = -Math.min(value, inventory.quantity);
  } else {
    // set
    newQty = Math.max(0, value);
    delta = newQty - inventory.quantity;
  }

  const [updated] = await db.$transaction([
    db.inventory.update({
      where: { productId: id },
      data: { quantity: newQty },
    }),
    db.inventoryMovement.create({
      data: {
        type: action,
        delta,
        resultingQty: newQty,
        reason: reason ?? null,
        note: note ?? null,
        inventoryId: inventory.id,
      },
    }),
  ]);

  const product = await db.product.findUnique({
    where: { id },
    include: { inventory: true, images: true, colors: true, category: true },
  });

  return NextResponse.json({ inventory: updated, product });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error, status } = await requireStaff(["admin"]);
  if (error) return NextResponse.json({ error }, { status });
  // The URL id is the product id; resolve the inventory record first.
  const inventory = await db.inventory.findUnique({
    where: { productId: id },
  });
  if (!inventory) {
    return NextResponse.json({ movements: [] });
  }
  const movements = await db.inventoryMovement.findMany({
    where: { inventoryId: inventory.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ movements });
}

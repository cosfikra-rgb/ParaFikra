"use client";

import { useEffect, useRef } from "react";
import { trackMetaEvent } from "@/lib/meta/pixel";

export function MetaProductView({
  id,
  name,
  category,
  value,
}: {
  id: string;
  name: string;
  category?: string;
  value: number;
}) {
  const trackedId = useRef<string | null>(null);
  useEffect(() => {
    if (trackedId.current === id) return;
    trackMetaEvent("ViewContent", {
      content_ids: [id],
      content_name: name,
      content_category: category,
      content_type: "product",
      contents: [{ id, quantity: 1, item_price: Number(value || 0) }],
      value: Number(value || 0),
      currency: "DZD",
    });
    trackedId.current = id;
  }, [category, id, name, value]);
  return null;
}

export function MetaCategoryView({
  id,
  name,
  productIds,
}: {
  id: string;
  name: string;
  productIds: string[];
}) {
  const trackedId = useRef<string | null>(null);
  useEffect(() => {
    if (trackedId.current === id) return;
    trackMetaEvent(
      "ViewCategory",
      {
        category_id: id,
        content_name: name,
        content_category: name,
        content_ids: productIds,
        content_type: "product_group",
      },
      { custom: true },
    );
    trackedId.current = id;
  }, [id, name, productIds]);
  return null;
}

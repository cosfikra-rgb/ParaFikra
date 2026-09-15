import {
  Sparkles,
  Droplet,
  Pill,
  Sun,
  Wind,
  Baby,
  Heart,
  Stethoscope,
  Flower2,
  Bone,
  Leaf,
  ShieldPlus,
  type LucideIcon,
} from "lucide-react";

/** Map of icon names (stored in DB) → lucide components. */
const ICONS: Record<string, LucideIcon> = {
  Sparkles,
  Droplet,
  Pill,
  Sun,
  Wind,
  Baby,
  Heart,
  Stethoscope,
  Flower2,
  Bone,
  Leaf,
  ShieldPlus,
};

export function resolveCategoryIcon(name: string | null | undefined): LucideIcon {
  if (name && ICONS[name]) return ICONS[name];
  return Sparkles;
}

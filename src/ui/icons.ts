import {
  Apple,
  Bandage,
  Bath,
  Bed,
  Coffee,
  GlassWater,
  Glasses,
  Hand,
  Moon,
  Package,
  Radio,
  RotateCcw,
  Smartphone,
  Snowflake,
  Sun,
  Tv,
  User,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

const itemIcons = {
  Apple,
  Bandage,
  Bath,
  Bed,
  Coffee,
  GlassWater,
  Glasses,
  Hand,
  Moon,
  Package,
  Radio,
  RotateCcw,
  Smartphone,
  Snowflake,
  Sun,
  Tv,
  User,
  Users,
  Utensils,
} as const;

export type ItemIconName = keyof typeof itemIcons;

export function iconFor(name: string | undefined): LucideIcon {
  if (name && name in itemIcons) return itemIcons[name as ItemIconName];
  return Package;
}

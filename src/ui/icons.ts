import {
  Apple,
  ArrowLeft,
  Bandage,
  Bath,
  Bed,
  Bell,
  Coffee,
  Ear,
  Ellipsis,
  GlassWater,
  Glasses,
  Hand,
  Moon,
  Package,
  Radio,
  RotateCcw,
  RotateCw,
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
  ArrowLeft,
  Bandage,
  Bath,
  Bed,
  Bell,
  Coffee,
  Ear,
  Ellipsis,
  GlassWater,
  Glasses,
  Hand,
  Moon,
  Package,
  Radio,
  RotateCcw,
  RotateCw,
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

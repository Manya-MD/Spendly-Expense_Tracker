import { Utensils, Car, ShoppingBag, Home, Gamepad2, Heart, Plane, BookOpen, Zap, Wallet, type LucideIcon } from "lucide-react";

export interface Category {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string; // chart token reference
  hex: string; // for recharts (resolved at runtime via CSS var fallback)
}

export const CATEGORIES: Category[] = [
  { id: "food", label: "Food & Dining", icon: Utensils, color: "var(--chart-1)", hex: "#ef4458" },
  { id: "transport", label: "Transport", icon: Car, color: "var(--chart-2)", hex: "#38bdf8" },
  { id: "shopping", label: "Shopping", icon: ShoppingBag, color: "var(--chart-3)", hex: "#facc15" },
  { id: "housing", label: "Housing & Bills", icon: Home, color: "var(--chart-4)", hex: "#4ade80" },
  { id: "entertainment", label: "Entertainment", icon: Gamepad2, color: "var(--chart-5)", hex: "#a78bfa" },
  { id: "health", label: "Health", icon: Heart, color: "var(--chart-6)", hex: "#fb923c" },
  { id: "travel", label: "Travel", icon: Plane, color: "var(--chart-2)", hex: "#22d3ee" },
  { id: "education", label: "Education", icon: BookOpen, color: "var(--chart-4)", hex: "#34d399" },
  { id: "utilities", label: "Utilities", icon: Zap, color: "var(--chart-3)", hex: "#fde047" },
  { id: "other", label: "Other", icon: Wallet, color: "var(--chart-5)", hex: "#c084fc" },
];

export const getCategory = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

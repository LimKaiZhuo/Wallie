import {
  Apple,
  BusFront,
  House,
  ShoppingBag,
  ReceiptText,
  Popcorn,
  HeartPulse,
  Ellipsis,
  Plane,
  Coffee,
  PawPrint,
  Gift,
  Utensils,
  ShoppingBasket,
  Banknote,
  Landmark,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
export const icons: Record<string, LucideIcon> = {
  food: Apple,
  dining: Utensils,
  groceries: ShoppingBasket,
  ride: BusFront,
  home: House,
  shop: ShoppingBag,
  bills: ReceiptText,
  fun: Popcorn,
  health: HeartPulse,
  other: Ellipsis,
  travel: Plane,
  coffee: Coffee,
  pets: PawPrint,
  gift: Gift,
  Income: Banknote,
  Interest: Landmark,
  Payout: TrendingUp,
};
export function Glyph({ name }: { name: string }) {
  const Icon = icons[name] || Ellipsis;
  return (
    <span className={"glyph " + name}>
      <Icon size={21} aria-hidden="true" />
    </span>
  );
}

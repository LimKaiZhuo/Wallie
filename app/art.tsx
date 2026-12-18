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
  other: ReceiptText,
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
export function Mark() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="tile" x1="0" y1="0" x2=".7" y2="1">
          <stop stopColor="#26c4a2" />
          <stop offset="1" stopColor="#00745f" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#tile)" />
      <path fill="#c5ffdb" d="M7 14l10 3 4 12-4 6zM23 12l7 7 3 10-4 6z" />
      <path fill="white" d="M13 28l10-16 4 8-10 15zM25 27l8-12 8-2-12 22z" />
    </svg>
  );
}
// A folded note in flight. Its only movement is the confirmation of new income.
export function Flight({ arriving }: { arriving: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 174" className="flight">
      <defs>
        <linearGradient id="wing" x1=".24" x2=".72" y2="1">
          <stop stopColor="#75e7c6" />
          <stop offset=".46" stopColor="#25b89b" />
          <stop offset="1" stopColor="#078174" />
        </linearGradient>
        <linearGradient id="front" x1=".8" y1=".04" x2=".4" y2="1">
          <stop stopColor="#b9fff0" />
          <stop offset=".52" stopColor="#6ce1bd" />
          <stop offset="1" stopColor="#31bb9d" />
        </linearGradient>
        <linearGradient id="fold" x1=".2" y1=".75" x2=".86" y2=".15">
          <stop stopColor="#096454" />
          <stop offset="1" stopColor="#20ae95" />
        </linearGradient>
        <radialGradient id="shadow">
          <stop stopColor="#287669" stopOpacity=".21" />
          <stop offset="1" stopColor="#298a78" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="glint" x1=".2" y1=".2" x2=".6" y2="1">
          <stop stopColor="#fff6cf" />
          <stop offset="1" stopColor="#ffcd73" />
        </linearGradient>
      </defs>
      <ellipse fill="url(#shadow)" cx="130" cy="148" rx="71" ry="11" />
      <path
        d="M0 152 C33 157 75 121 52 108 C30 96 28 140 66 130 Q85 126 97 108"
        fill="none"
        stroke="#60ac9c"
        strokeDasharray="3 7"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="145" cy="75" r="60" fill="#e1f6eb" />
      <circle cx="149" cy="72" r="48" fill="#cff0df" />
      <path d="M49 58l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="url(#glint)" />
      <circle cx="79" cy="39" r="3" fill="#61be9c" />
      <g className={arriving ? "arrive" : ""}>
        <path d="M62 75L198 20 108 92z" fill="url(#wing)" />
        <path d="M108 92L198 20 116 126z" fill="url(#fold)" />
        <path d="M116 126l8-31 74-75z" fill="#096853" />
        <path d="M116 126l8-31 21 13z" fill="#108777" />
        <path d="M124 95L198 20 166 132z" fill="url(#front)" />
        <path
          d="M62 75l136-55-74 75 42 37"
          stroke="#fff"
          strokeOpacity=".68"
          strokeWidth="1.4"
          fill="none"
          strokeLinejoin="round"
        />
        <path d="M108 92l90-72" stroke="#b7f7da" strokeWidth="1.2" />
      </g>
      <path d="M194 101l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#e7b24c" />
    </svg>
  );
}

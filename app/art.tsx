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
// Layered cut-paper landscape. No images, remote calls or motion at rest.
export function Landscape({ arriving }: { arriving: boolean }) {
  return (
    <svg
      className="land"
      viewBox="0 0 540 270"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2=".6">
          <stop stopColor="#b8efe2" />
          <stop offset=".6" stopColor="#d2f5df" />
          <stop offset="1" stopColor="#ffe7b4" />
        </linearGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ff9572" />
          <stop offset="1" stopColor="#ffda83" />
        </linearGradient>
        <linearGradient id="ridge" x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#6bccba" />
          <stop offset="1" stopColor="#208984" />
        </linearGradient>
        <linearGradient id="hill" x1="0" y1=".4" x2=".9" y2=".7">
          <stop stopColor="#0a766c" />
          <stop offset="1" stopColor="#085b58" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0h540v270H0z" />
      <circle cx="441" cy="89" r="68" fill="#fff6cc" opacity=".36" />
      <circle cx="441" cy="89" r="47" fill="url(#sun)" />
      <path d="M254 142l86-42 61 13 57-31 82 33v110H0v-78z" fill="#9dd8bf" />
      <path d="M0 159q119 25 218 6t154-39 168-59v160H0z" fill="url(#ridge)" />
      <path d="M0 138q81 2 180 26c107 26 217-13 360-48v154H0" fill="#168e82" />
      <path d="M0 150q144 40 286 22t254-35v133H0z" fill="url(#hill)" />
      <path
        d="M0 152q144 40 286 22t254-35"
        stroke="#ccfff3"
        opacity=".3"
        fill="none"
      />
      <g
        className={arriving ? "arrive" : ""}
        transform="translate(347 57) rotate(-10)"
      >
        <path
          d="M-52 27Q-96 31-84 59T-5 52"
          stroke="#fff"
          strokeWidth="1.8"
          strokeDasharray="4 6"
          fill="none"
          opacity=".82"
        />
        <path d="M-19 25L56 0 8 32z" fill="#fff" />
        <path d="M8 32L56 0 17 39 9 50z" fill="#72afaa" />
        <path d="M9 50l7-17 9 5z" fill="#377b76" />
        <path d="M15 33L56 0 36 50z" fill="#fffdf2" />
      </g>
    </svg>
  );
}
export function Pocket() {
  return (
    <svg
      className="pocket"
      width="120"
      height="106"
      viewBox="0 0 120 106"
      aria-hidden="true"
    >
      <ellipse cx="59" cy="94" rx="40" ry="5" fill="#e6efed" />
      <g transform="rotate(-8 60 55)">
        <rect x="20" y="32" width="78" height="53" rx="12" fill="#055f58" />
        <path d="M27 39L74 12q6-4 10 2l12 24z" fill="#76d3b0" />
        <path d="M32 38L84 22l6 19" fill="#d0f8cd" />
        <circle cx="55" cy="29" r="15" fill="#ef9852" />
        <circle
          cx="55"
          cy="27"
          r="14"
          fill="#ffd680"
          stroke="#ffebae"
          strokeWidth="2"
        />
        <path
          d="M46 24l5 8 5-11 3 11 6-8"
          fill="none"
          stroke="#c87b2e"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M20 40q2 3 8 3h60q12 0 12 12v23q0 11-11 11H31q-11 0-11-11z"
          fill="#20af93"
        />
        <path d="M20 44l67 45H32q-12 0-12-12z" fill="#11977f" />
        <rect x="76" y="55" width="28" height="20" rx="9" fill="#007566" />
        <circle cx="86" cy="65" r="3" fill="#dafff4" />
      </g>
    </svg>
  );
}

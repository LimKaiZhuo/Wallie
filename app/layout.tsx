import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Wallie",
  description: "Your monthly spending, savings goals and daily allowance.",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-SG">
      <body>{children}</body>
    </html>
  );
}

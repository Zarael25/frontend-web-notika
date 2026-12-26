import type { Metadata } from "next";
import { readTheme } from "@/shared/ui/theme";
import type { ReactNode } from "react";
import "@fontsource-variable/outfit";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Notika · Panel de administración",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" data-theme={await readTheme()}>
      <body>{children}</body>
    </html>
  );
}

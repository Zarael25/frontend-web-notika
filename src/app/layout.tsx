import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Brand } from "@/shared/ui/Brand";
import { ThemePicker } from "@/shared/ui/ThemePicker";
import type { ReactNode } from "react";
import "@fontsource-variable/outfit";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Notika · Panel de administración",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get("notika-theme")?.value;
  const theme = saved === "light" || saved === "dark" ? saved : "system";
  return (
    <html lang="es" data-theme={theme}>
      <body>
        <header className="topbar">
          <div className="wrap">
            <Brand />
            <ThemePicker initial={theme} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}

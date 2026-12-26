import type { ReactNode } from "react";
import { Brand } from "@/shared/ui/Brand";
import { ThemePicker } from "@/shared/ui/ThemePicker";
import { readTheme } from "@/shared/ui/theme";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Brand />
          <ThemePicker initial={await readTheme()} />
        </div>
      </header>
      {children}
    </>
  );
}

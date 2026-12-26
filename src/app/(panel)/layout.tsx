import type { ReactNode } from "react";
import { Shell } from "@/modules/navigation/Shell";
import { readTheme } from "@/shared/ui/theme";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  return <Shell theme={await readTheme()}>{children}</Shell>;
}

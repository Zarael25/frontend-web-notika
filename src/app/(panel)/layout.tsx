import { requireAccount } from "@/modules/auth/server";
import { SessionProvider } from "@/modules/auth/session";
import type { ReactNode } from "react";
import { Shell } from "@/modules/navigation/Shell";
import { readTheme } from "@/shared/ui/theme";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const account = await requireAccount();
  return <SessionProvider account={account}><Shell theme={await readTheme()}>{children}</Shell></SessionProvider>;
}

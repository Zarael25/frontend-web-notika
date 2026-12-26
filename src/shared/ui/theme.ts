import { cookies } from "next/headers";

export async function readTheme() {
  const saved = (await cookies()).get("notika-theme")?.value;
  return saved === "light" || saved === "dark" ? saved : "system";
}

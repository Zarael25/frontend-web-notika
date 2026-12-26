import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { webRoles, type WebAccount } from "./account";

export const panelCookie = "notika_panel";
export const validToken = /^[a-f0-9]{24}\.[a-f0-9]{64}$/;

export async function authRequest(action: "web/login" | "me" | "logout", body?: string) {
  const headers = new Headers({ "X-Notika-Client": "web" });
  if (action !== "web/login") {
    const token = (await cookies()).get(panelCookie)?.value;
    if (!token || !validToken.test(token)) return new Response(null, { status: 401 });
    headers.set("Cookie", "notika_web=" + token);
  }
  if (body) headers.set("Content-Type", "application/json");
  const api = process.env.NOTIKA_API_URL || "http://127.0.0.1:4000/api/v1";
  return fetch(api + "/auth/" + action, {
    method: action === "me" ? "GET" : "POST", body, headers,
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  }).catch(() => new Response(null, { status: 503 }));
}

export const currentAccount = cache(async (): Promise<WebAccount | null> => {
  const response = await authRequest("me");
  if (!response.ok) return null;
  const { channel, systemRole, displayName, expiresAt } = await response.json();
  if (channel !== "web" || !["owner", "assistant"].includes(systemRole) ||
      typeof displayName !== "string" || !(Date.parse(expiresAt) > Date.now())) return null;
  const owner = systemRole === "owner";
  const { role, scope, label } = owner ? webRoles.owner : webRoles.assistant;
  return {
    role, scope, label, name: displayName, expiresAt,
    // Navigation for sample classes only. Real class permissions belong to the API.
    access: owner ? undefined : {
      enabled: true, assigned: true, compare: true, edit: true, reports: false, audit: false,
    },
  };
});

export async function requireAccount() {
  return (await currentAccount()) ?? redirect("/");
}

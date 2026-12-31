import { cookies } from "next/headers";
import { panelCookie, validToken } from "@/modules/auth/server";

export async function POST(request: Request) {
  const origin = process.env.NOTIKA_WEB_ORIGIN || "http://127.0.0.1:3000";
  if (request.headers.get("origin") !== origin || request.headers.get("x-notika-client") !== "web")
    return new Response(null, { status: 403 });
  const token = (await cookies()).get(panelCookie)?.value;
  if (!token || !validToken.test(token)) return new Response(null, { status: 401 });
  const api = process.env.NOTIKA_API_URL || "http://127.0.0.1:4000/api/v1";
  try {
    const response = await fetch(api + "/classroom/oauth", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000),
      headers: { Cookie: "notika_web=" + token, "X-Notika-Client": "web", "Content-Type": "application/json" },
      body: await request.text(),
    });
    return new Response(response.body, { status: response.status,
      headers: { "Cache-Control": "no-store", "Content-Type": "application/json" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

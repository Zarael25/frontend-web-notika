import { cookies } from "next/headers";
import { panelCookie, validToken } from "@/modules/auth/server";

async function forward(request: Request) {
  const { method } = request;
  const origin = process.env.NOTIKA_WEB_ORIGIN || "http://127.0.0.1:3000";
  if (method !== "GET" && (request.headers.get("origin") !== origin ||
      request.headers.get("x-notika-client") !== "web")) return new Response(null, { status: 403 });
  const token = (await cookies()).get(panelCookie)?.value;
  if (!token || !validToken.test(token)) return new Response(null, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if ((method === "PUT" && !id) || (id !== null && !/^[a-f0-9]{24}$/.test(id)))
    return new Response(null, { status: 400 });
  const resource = new URL(request.url).searchParams.get("resource");
  if (resource !== null && (!id || (method === "PUT" ? resource !== "current-period" : resource !== "years")))
    return new Response(null, { status: 400 });
  const api = process.env.NOTIKA_API_URL || "http://127.0.0.1:4000/api/v1";
  try {
    const response = await fetch(api + "/institutions" + (id ? "/" + id : "") + (resource ? "/" + resource : ""), {
      method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { Cookie: "notika_web=" + token, "X-Notika-Client": "web", "Content-Type": "application/json" },
      body: method === "GET" ? undefined : await request.text(),
    });
    return new Response(response.body, { status: response.status,
      headers: { "Cache-Control": "no-store", "Content-Type": "application/json" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PUT };

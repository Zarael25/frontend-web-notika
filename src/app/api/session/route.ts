import { NextResponse } from "next/server";
import { authRequest, currentAccount, panelCookie, validToken } from "@/modules/auth/server";

function reply(status: number) {
  return new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
}

function allowed(request: Request) {
  const origin = process.env.NOTIKA_WEB_ORIGIN || "http://127.0.0.1:3000";
  return request.headers.get("origin") === origin && request.headers.get("x-notika-client") === "web";
}

export async function POST(request: Request) {
  if (!allowed(request)) return reply(403);
  const input = await request.json().catch(() => null);
  if (typeof input?.username !== "string" || typeof input.password !== "string") return reply(400);
  const { username, password } = input;
  const api = await authRequest("web/login", JSON.stringify({ username, password }));
  if (!api.ok) return reply(api.status);
  const token = api.headers.getSetCookie().find(item => item.startsWith("notika_web="))
    ?.split(";")[0].slice("notika_web=".length);
  const { channel, expiresAt } = await api.json();
  if (!token || !validToken.test(token) || channel !== "web" || !(Date.parse(expiresAt) > Date.now()))
    return reply(502);
  const response = reply(204);
  response.cookies.set(panelCookie, token, {
    httpOnly: true, sameSite: "strict", path: "/", expires: new Date(expiresAt),
    secure: process.env.NODE_ENV === "production" || request.url.startsWith("https:"),
  });
  return response;
}

export async function DELETE(request: Request) {
  if (!allowed(request)) return reply(403);
  const api = await authRequest("logout");
  if (!api.ok && api.status !== 401) return reply(api.status);
  const response = reply(204);
  response.cookies.delete(panelCookie);
  return response;
}

export async function GET() {
  const account = await currentAccount();
  if (!account) return reply(401);
  return NextResponse.json({ expiresAt: account.expiresAt, role: account.role },
    { headers: { "Cache-Control": "no-store" } });
}

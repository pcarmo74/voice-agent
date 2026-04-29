import type { NextRequest } from "next/server";
import { removeAuthCookies } from "next-firebase-auth-edge/lib/next/cookies";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return removeAuthCookies(request.headers, {
    cookieName: "__session",
    cookieSerializeOptions: {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
    },
  });
}

import type { NextRequest } from "next/server";
import { setAuthCookies } from "next-firebase-auth-edge/lib/next/cookies";

export const dynamic = "force-dynamic";

/**
 * Exchanges a Firebase ID token (sent as `Authorization: Bearer <token>`)
 * for the signed `__session` cookie that the auth middleware reads.
 *
 * Must mirror the cookie config in src/middleware.ts.
 */
export async function POST(request: NextRequest) {
  return setAuthCookies(request.headers, {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    cookieName: "__session",
    cookieSignatureKeys: [
      process.env.COOKIE_SECRET_CURRENT ?? "",
      process.env.COOKIE_SECRET_PREVIOUS ?? "",
    ],
    cookieSerializeOptions: {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 12 * 60 * 60 * 24,
    },
    serviceAccount: {
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID ?? "",
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL ?? "",
      privateKey: (process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? "").replace(
        /\\n/g,
        "\n",
      ),
    },
  });
}

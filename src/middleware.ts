import { NextRequest, NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PREFIXES = ["/api/webhooks/", "/api/cron/", "/api/ads/admob-ssv"];
const ALLOWED_ORIGINS = new Set([
  "https://intubedrama.com",
  "https://www.intubedrama.com",
  "https://reels.intubemedia.com",
]);

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com https://checkout.razorpay.com https://www.googletagmanager.com https://www.google-analytics.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: data: https:",
  "connect-src 'self' https://accounts.google.com https://api.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com",
  "frame-src 'self' https://accounts.google.com https://api.razorpay.com https://checkout.razorpay.com https://www.youtube.com https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

function isSameOriginAllowed(request: NextRequest, originHeader: string): boolean {
  try {
    const origin = new URL(originHeader).origin;
    if (origin === request.nextUrl.origin) return true;
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "");
    if (host && origin === `${proto}://${host}`) return true;
    return ALLOWED_ORIGINS.has(origin);
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  if (request.headers.has("next-action")) {
    return NextResponse.json({ error: { message: "Forbidden" } }, { status: 403 });
  }

  const pathname = request.nextUrl.pathname;
  const isApi = pathname.startsWith("/api/");

  if (
    isApi &&
    MUTATING_METHODS.has(request.method) &&
    !CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const origin = request.headers.get("origin");
    if (origin && !isSameOriginAllowed(request, origin)) {
      return NextResponse.json({ error: { message: "Forbidden origin" } }, { status: 403 });
    }
  }

  const response = NextResponse.next();

  if (pathname.startsWith("/api/admin/") || pathname.startsWith("/api/auth/")) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  if (!isApi) {
    response.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
    response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

    const code = request.nextUrl.searchParams.get("ref")?.trim();
    if (code && /^[a-z\d_-]{2,64}$/i.test(code)) {
      response.cookies.set("ref", code.toUpperCase(), {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        maxAge: 30 * 24 * 60 * 60,
        path: "/",
      });
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, middleware } from "@/middleware";

describe("security and referral middleware", () => {
  it("matches pages and API routes while skipping static assets", () => {
    expect(config.matcher).toEqual(["/((?!_next/static|_next/image|favicon.ico).*)"]);
  });

  it("blocks Next-Action server-action header including falsy '0'", () => {
    const req = new NextRequest("https://intubedrama.com/login", {
      method: "POST",
      headers: { "next-action": "0" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("blocks cross-origin mutating API requests", () => {
    const req = new NextRequest("https://intubedrama.com/api/admin/users", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("allows same-origin mutating API requests and sets no-store on admin/auth APIs", () => {
    const req = new NextRequest("https://intubedrama.com/api/admin/users", {
      method: "POST",
      headers: { origin: "https://intubedrama.com" },
    });
    const res = middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("exempts webhook endpoints from Origin CSRF checks", () => {
    const req = new NextRequest("https://intubedrama.com/api/webhooks/subscriptions/razorpay", {
      method: "POST",
      headers: { origin: "https://api.razorpay.com" },
    });
    const res = middleware(req);
    expect(res.status).toBe(200);
  });

  it("sets CSP and Permissions-Policy on HTML pages and stores valid ref cookie", () => {
    const req = new NextRequest("https://intubedrama.com/?ref=md123456");
    const res = middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("object-src 'none'");
    expect(res.headers.get("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(res.cookies.get("ref")?.value).toBe("MD123456");
  });
});

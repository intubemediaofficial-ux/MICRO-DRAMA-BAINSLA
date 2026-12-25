import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/microdrama";
  process.env.SESSION_SECRET ??= "test-session-secret-123456";
  process.env.STREAM_TOKEN_SECRET ??= "test-stream-secret-123456";
  process.env.MEDIA_DIR ??= "./public/media";
});

import { mediaContentType } from "@/server/media";
import { getClientIp } from "@/server/rate-limit";
import { THEME_DEFAULTS, ThemeSchema } from "@/server/site-config";

describe("security hardening helpers", () => {
  it("prefers x-real-ip over spoofable x-forwarded-for", () => {
    const req = new Request("https://intubedrama.com/api/auth/request", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-real-ip": "9.9.9.9",
      },
    });
    expect(getClientIp(req)).toBe("9.9.9.9");
  });

  it("uses rightmost x-forwarded-for entry when x-real-ip is absent", () => {
    const req = new Request("https://intubedrama.com/api/auth/request", {
      headers: { "x-forwarded-for": "spoofed-ip, 203.0.113.10" },
    });
    expect(getClientIp(req)).toBe("203.0.113.10");
  });

  it("serves webp, gif, and avif with proper image MIME types", () => {
    expect(mediaContentType("admin/poster/a.webp")).toBe("image/webp");
    expect(mediaContentType("admin/content/a.gif")).toBe("image/gif");
    expect(mediaContentType("admin/poster/a.avif")).toBe("image/avif");
  });

  it("strips dangerous CSS constructs from theme customCss", () => {
    const parsed = ThemeSchema.parse({
      ...THEME_DEFAULTS,
      customCss:
        "</style><script>alert(1)</script>@import url(https://evil.example); body{background:expression(1);color:javascript:alert(1)}",
    });
    expect(parsed.customCss).not.toContain("<");
    expect(parsed.customCss.toLowerCase()).not.toContain("@import");
    expect(parsed.customCss.toLowerCase()).not.toContain("expression(");
    expect(parsed.customCss.toLowerCase()).not.toContain("javascript:");
  });
});

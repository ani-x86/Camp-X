// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth-token";
import { middleware } from "@/middleware";

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-characters";
});

function makeRequest(path: string, cookieValue?: string): NextRequest {
  const req = new NextRequest(`http://localhost:3000${path}`);
  if (cookieValue) {
    req.cookies.set(SESSION_COOKIE_NAME, cookieValue);
  }
  return req;
}

describe("middleware onboarding gate", () => {
  it("redirects unauthenticated users to /login", async () => {
    const res = await middleware(makeRequest("/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
  });

  it("redirects users with mustChangePassword=true to /onboarding/password", async () => {
    const token = await signSessionToken({
      sub: "u1",
      role: "student",
      tv: 0,
      mcp: true,
      np: true,
    });
    const res = await middleware(makeRequest("/dashboard", token));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/onboarding/password");
  });

  it("redirects users missing phone to /onboarding/phone", async () => {
    const token = await signSessionToken({
      sub: "u1",
      role: "student",
      tv: 1,
      mcp: false,
      np: true,
    });
    const res = await middleware(makeRequest("/dashboard", token));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/onboarding/phone");
  });

  it("allows onboarded users to access /dashboard and redirects away from /login", async () => {
    const token = await signSessionToken({
      sub: "u1",
      role: "student",
      tv: 1,
      mcp: false,
      np: false,
    });
    const dashRes = await middleware(makeRequest("/dashboard", token));
    expect(dashRes.status).toBe(200);

    const loginRes = await middleware(makeRequest("/login", token));
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get("location")).toContain("/dashboard");
  });
});

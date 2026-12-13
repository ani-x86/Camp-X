import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "campx_session";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export interface SessionPayload {
  sub: string;
  role: "student" | "admin";
  tv: number;
  mcp: boolean;
  np: boolean;
}

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    tv: payload.tv,
    mcp: payload.mcp,
    np: payload.np,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "student" && payload.role !== "admin") ||
      typeof payload.tv !== "number" ||
      typeof payload.mcp !== "boolean" ||
      typeof payload.np !== "boolean"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
      tv: payload.tv,
      mcp: payload.mcp,
      np: payload.np,
    };
  } catch {
    return null;
  }
}

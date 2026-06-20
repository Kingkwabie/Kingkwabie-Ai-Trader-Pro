import * as oidc from "openid-client";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  getOidcConfig,
  createOidcSession,
  deleteOidcSession,
  clearOidcSession,
  getOidcSessionId,
  SESSION_COOKIE,
  SESSION_TTL,
  ISSUER_URL,
  type OidcSessionData,
} from "../lib/replit-auth.js";

const router = Router();
const OIDC_COOKIE_TTL = 10 * 60 * 1000;

function getOrigin(req: Request): string {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers["host"] || "localhost";
  return `${proto}://${host}`;
}

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

function setOidcCookie(res: Response, name: string, value: string) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: OIDC_COOKIE_TTL,
  });
}

function getSafeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

async function upsertUser(claims: Record<string, unknown>) {
  const replitId = claims.sub as string;
  const firstName = (claims.first_name as string) || null;
  const lastName = (claims.last_name as string) || null;
  const email = (claims.email as string) || null;
  const profileImageUrl = ((claims.profile_image_url || claims.picture) as string) || null;
  const displayName = [firstName, lastName].filter(Boolean).join(" ") || email?.split("@")[0] || "User";

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.replitId, replitId))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(usersTable)
      .set({ firstName, lastName, profileImageUrl, updatedAt: new Date() })
      .where(eq(usersTable.replitId, replitId))
      .returning();
    return updated;
  }

  // Check if email already exists (user previously registered with email/password)
  if (email) {
    const [byEmail] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);

    if (byEmail) {
      // Link this Replit account to the existing user
      const [linked] = await db
        .update(usersTable)
        .set({ replitId, firstName, lastName, profileImageUrl, updatedAt: new Date() })
        .where(eq(usersTable.id, byEmail.id))
        .returning();
      return linked;
    }
  }

  // Auto-activate bot for KINGKWABIE identity
  const isKingkwabie = [displayName, firstName, lastName, email]
    .some((v) => v?.toUpperCase().includes("KINGKWABIE"));

  // Create new user
  const [created] = await db
    .insert(usersTable)
    .values({
      email: email ?? `replit_${replitId}@placeholder.local`,
      name: displayName,
      firstName,
      lastName,
      profileImageUrl,
      replitId,
      passwordHash: null,
      botActivated: isKingkwabie ? "true" : "false",
    })
    .returning();
  return created;
}

// GET /auth/user — returns current OIDC user state
router.get("/auth/user", (req: Request, res: Response) => {
  if (req.isAuthenticated()) {
    res.json({ user: req.user });
  } else {
    res.json({ user: null });
  }
});

// GET /login — start OIDC flow
router.get("/login", async (req: Request, res: Response) => {
  try {
    const config = await getOidcConfig();
    const callbackUrl = `${getOrigin(req)}/api/callback`;
    const returnTo = getSafeReturnTo(req.query.returnTo);

    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

    const redirectTo = oidc.buildAuthorizationUrl(config, {
      redirect_uri: callbackUrl,
      scope: "openid email profile offline_access",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "login consent",
      state,
      nonce,
    });

    setOidcCookie(res, "code_verifier", codeVerifier);
    setOidcCookie(res, "nonce", nonce);
    setOidcCookie(res, "state", state);
    setOidcCookie(res, "return_to", returnTo);

    res.redirect(redirectTo.href);
  } catch (err: any) {
    req.log.error({ err }, "OIDC login error");
    res.redirect("/login?error=oidc_unavailable");
  }
});

// GET /callback — OIDC callback
router.get("/callback", async (req: Request, res: Response) => {
  try {
    const config = await getOidcConfig();
    const callbackUrl = `${getOrigin(req)}/api/callback`;
    const codeVerifier = req.cookies?.code_verifier;
    const nonce = req.cookies?.nonce;
    const expectedState = req.cookies?.state;

    if (!codeVerifier || !expectedState) {
      res.redirect("/api/login");
      return;
    }

    const currentUrl = new URL(
      `${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`,
    );

    const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedNonce: nonce,
      expectedState,
      idTokenExpected: true,
    });

    res.clearCookie("code_verifier", { path: "/" });
    res.clearCookie("nonce", { path: "/" });
    res.clearCookie("state", { path: "/" });

    const returnTo = getSafeReturnTo(req.cookies?.return_to);
    res.clearCookie("return_to", { path: "/" });

    const claims = tokens.claims();
    if (!claims) {
      res.redirect("/api/login");
      return;
    }

    const dbUser = await upsertUser(claims as unknown as Record<string, unknown>);

    const now = Math.floor(Date.now() / 1000);
    const sessionData: OidcSessionData = {
      user: {
        id: claims.sub,
        email: dbUser.email,
        firstName: dbUser.firstName,
        lastName: dbUser.lastName,
        profileImageUrl: dbUser.profileImageUrl,
      },
      platformUserId: dbUser.id,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : (claims.exp as number),
    };

    const sid = await createOidcSession(sessionData);
    setSessionCookie(res, sid);
    res.redirect(returnTo || "/dashboard");
  } catch (err: any) {
    req.log.error({ err }, "OIDC callback error");
    res.redirect("/login?error=callback_failed");
  }
});

// GET /logout — clear OIDC session
router.get("/logout", async (req: Request, res: Response) => {
  try {
    const config = await getOidcConfig();
    const origin = getOrigin(req);
    const sid = getOidcSessionId(req);
    await clearOidcSession(res, sid);

    const endSessionUrl = oidc.buildEndSessionUrl(config, {
      client_id: process.env.REPL_ID!,
      post_logout_redirect_uri: origin,
    });
    res.redirect(endSessionUrl.href);
  } catch {
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.redirect("/");
  }
});

export default router;

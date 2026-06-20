import { type Request, type Response, type NextFunction } from "express";
import { getOidcSession, getOidcSessionId, clearOidcSession, type OidcUser, type OidcSessionData } from "../lib/replit-auth.js";

declare global {
  namespace Express {
    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: OidcUser;
      userId?: number;
    }
    export interface AuthedRequest {
      user: OidcUser;
      userId: number;
    }
  }
}

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  const sid = getOidcSessionId(req);
  if (!sid) {
    next();
    return;
  }

  const session = await getOidcSession(sid);
  if (!session?.user?.id) {
    await clearOidcSession(res, sid);
    next();
    return;
  }

  req.user = session.user;
  req.userId = session.platformUserId;
  next();
}

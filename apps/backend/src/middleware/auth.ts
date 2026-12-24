import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RevokedTokenModel } from '../models/RevokedToken.js';
import { UserModel } from '../models/User.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export type TokenScope = 'dashboard' | 'extension';

export interface AuthJwtPayload {
  sub: string;
  email: string;
  scope: TokenScope;
  tokenVersion: number;
  jti: string;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        email: string;
        scope: TokenScope;
        jti: string;
        exp: number;
      };
    }
  }
}

export function issueJwtToken(params: {
  userId: string;
  email: string;
  scope: TokenScope;
  tokenVersion: number;
}): { token: string; jti: string } {
  const jti = crypto.randomUUID();
  const expiresIn =
    params.scope === 'extension' ? env.extensionJwtExpiresIn : env.jwtExpiresIn;

  const token = jwt.sign(
    {
      sub: params.userId,
      email: params.email,
      scope: params.scope,
      tokenVersion: params.tokenVersion,
      jti,
    },
    env.jwtSecret,
    {
      expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
    }
  );
  return { token, jti };
}

export function requireAuth(allowedScopes: TokenScope[] = ['dashboard']) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or invalid Authorization header');
      }
      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Missing authentication token');
      }

      let decoded: AuthJwtPayload;
      try {
        decoded = jwt.verify(token, env.jwtSecret) as AuthJwtPayload;
      } catch {
        throw new UnauthorizedError('Invalid or expired authentication token');
      }

      if (!decoded.sub || !decoded.jti || !decoded.scope) {
        throw new UnauthorizedError('Malformed authentication token');
      }

      if (!allowedScopes.includes(decoded.scope)) {
        throw new ForbiddenError('Token scope is not permitted for this endpoint');
      }

      const revoked = await RevokedTokenModel.exists({ jti: decoded.jti });
      if (revoked) {
        throw new UnauthorizedError('Session has been logged out');
      }

      const user = await UserModel.findById(decoded.sub).select('tokenVersion email');
      if (!user || user.tokenVersion !== decoded.tokenVersion) {
        throw new UnauthorizedError('Session is no longer valid');
      }

      req.auth = {
        userId: user._id.toString(),
        email: user.email,
        scope: decoded.scope,
        jti: decoded.jti,
        exp: decoded.exp || Math.floor(Date.now() / 1000) + 3600,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

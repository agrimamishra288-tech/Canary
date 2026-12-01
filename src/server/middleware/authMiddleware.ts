import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { User, type UserRole } from '../models/User.ts';
import { AppError } from './errorHandler.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    department: string;
  };
}

interface AccessTokenClaims {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Provide a Bearer access token.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token is empty.', 401);
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenClaims;
    if (decoded.type !== 'access' || !decoded.sub) {
      throw new AppError('Invalid access token type.', 401);
    }

    const user = await User.findById(decoded.sub).select('name email role department isActive');
    if (!user || !user.isActive) {
      throw new AppError('User account is disabled or no longer exists.', 401);
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('Invalid or expired access token.', 401));
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required.', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Access denied. Role '${req.user.role}' lacks permission; requires ${allowedRoles.join(' or ')}.`,
          403
        )
      );
      return;
    }

    next();
  };
}

export function verifyRefreshOrigin(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  const requestedWith = req.headers['x-requested-with'];

  // Allow non-browser CLI clients that don't send Origin, or verified same-origin browser calls
  if (!origin) {
    next();
    return;
  }

  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) {
      next();
      return;
    }
    if (requestedWith === 'CanaryTrapSPA') {
      next();
      return;
    }
    next(new AppError('Cross-origin refresh request blocked.', 403));
  } catch {
    next(new AppError('Invalid request origin.', 403));
  }
}

import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { User, type IUser } from '../models/User.ts';

function signAccessToken(user: IUser): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

function signRefreshToken(user: IUser): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
}

function setRefreshCookie(req: Request, res: Response, refreshToken: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `canary_refresh=${encodeURIComponent(refreshToken)}; Path=/; Max-Age=${Math.floor(maxAgeMs / 1000)}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.cookie('canary_refresh', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: maxAgeMs,
      path: '/',
    });
  }
}

function clearRefreshCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      'canary_refresh=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned'
    );
  } else {
    res.clearCookie('canary_refresh', { path: '/' });
  }
}

async function issueSessionTokens(req: Request, res: Response, user: IUser) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const refreshHash = await bcrypt.hash(refreshToken, 10);

  user.refreshTokenHash = refreshHash;
  user.lastLoginAt = new Date();
  await user.save();

  setRefreshCookie(req, res, refreshToken);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    },
  };
}

export async function getBootstrapStatus(_req: Request, res: Response): Promise<void> {
  const adminCount = await User.countDocuments({ role: 'admin' });
  const totalUsers = await User.countDocuments();
  res.json({
    success: true,
    data: {
      hasSocLead: adminCount > 0,
      requiresPasscode: Boolean(env.SOC_LEAD_PASSCODE),
      totalUsers,
    },
  });
}

export async function bootstrapSocLead(req: Request, res: Response): Promise<void> {
  const { name, email, password, passcode } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    passcode?: string;
  };

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError('Name, email, and password are required.', 400);
  }

  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  const existingAdminCount = await User.countDocuments({ role: 'admin' });
  if (existingAdminCount > 0) {
    throw new AppError(
      'SOC Lead account has already been claimed. Please sign in or request promotion from an existing SOC Lead.',
      403
    );
  }

  if (env.SOC_LEAD_PASSCODE && passcode !== env.SOC_LEAD_PASSCODE) {
    throw new AppError('Invalid SOC_LEAD_PASSCODE.', 403);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const adminUser = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role: 'admin',
    department: 'SOC Command',
  });

  const session = await issueSessionTokens(req, res, adminUser);
  res.status(201).json({
    success: true,
    message: 'SOC Lead (Admin) account initialized.',
    data: session,
  });
}

export async function registerAnalyst(req: Request, res: Response): Promise<void> {
  const { name, email, password, department } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    department?: string;
  };

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError('Name, email, and password are required.', 400);
  }

  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An operator with that email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'analyst',
    department: typeof department === 'string' && department.trim() ? department.trim() : 'Threat Detection',
  });

  const session = await issueSessionTokens(req, res, user);
  res.status(201).json({
    success: true,
    message: 'Security Analyst registered successfully.',
    data: session,
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email?: string; password?: string };

  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('This operator account has been deactivated by a SOC Lead.', 403);
  }

  const session = await issueSessionTokens(req, res, user);
  res.json({
    success: true,
    message: 'Authenticated successfully.',
    data: session,
  });
}

export async function refreshSession(req: Request, res: Response): Promise<void> {
  const tokenFromCookie = req.cookies?.canary_refresh as string | undefined;
  const tokenFromBody = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
  const refreshToken = tokenFromCookie || tokenFromBody;

  if (!refreshToken) {
    throw new AppError('Refresh token missing.', 401);
  }

  let decoded: { sub: string; type: string };
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string; type: string };
  } catch {
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  if (decoded.type !== 'refresh' || !decoded.sub) {
    throw new AppError('Invalid refresh token payload.', 401);
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw new AppError('Session revoked or user unavailable.', 401);
  }

  const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
  if (!matches) {
    throw new AppError('Refresh token rotation mismatch. Please sign in again.', 401);
  }

  const session = await issueSessionTokens(req, res, user);
  res.json({
    success: true,
    data: session,
  });
}

export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  const tokenFromCookie = req.cookies?.canary_refresh as string | undefined;

  if (req.user?.id) {
    await User.updateOne({ _id: req.user.id }, { $set: { refreshTokenHash: null } });
  } else if (tokenFromCookie) {
    try {
      const decoded = jwt.verify(tokenFromCookie, env.JWT_REFRESH_SECRET) as { sub?: string };
      if (decoded.sub) {
        await User.updateOne({ _id: decoded.sub }, { $set: { refreshTokenHash: null } });
      }
    } catch {
      // Ignore invalid cookie on logout
    }
  }

  clearRefreshCookie(req, res);
  res.json({
    success: true,
    message: 'Signed out cleanly.',
  });
}

export async function getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({
    success: true,
    data: req.user,
  });
}

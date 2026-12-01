import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { User } from '../models/User.ts';

export async function listUsers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const users = await User.find()
    .select('name email role department isActive lastLoginAt createdAt')
    .sort({ role: 1, createdAt: -1 });

  res.json({
    success: true,
    data: users,
  });
}

export async function updateUserAccess(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { role, isActive } = req.body as { role?: 'analyst' | 'admin'; isActive?: boolean };

  if (id === req.user?.id) {
    throw new AppError('SOC Lead cannot modify or deactivate their own active session.', 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('Operator not found.', 404);
  }

  if (role === 'analyst' || role === 'admin') {
    user.role = role;
  }
  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
    if (!isActive) {
      user.refreshTokenHash = null;
    }
  }

  await user.save();
  res.json({
    success: true,
    message: 'Operator access updated.',
    data: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
    },
  });
}

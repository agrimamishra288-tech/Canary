import { Router } from 'express';
import {
  bootstrapSocLead,
  getBootstrapStatus,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  registerAnalyst,
} from '../controllers/authController.ts';
import { authenticate, verifyRefreshOrigin } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/bootstrap-status', asyncHandler(getBootstrapStatus));
router.post('/bootstrap-admin', asyncHandler(bootstrapSocLead));
router.post('/register', asyncHandler(registerAnalyst));
router.post('/login', asyncHandler(login));
router.post('/refresh', verifyRefreshOrigin, asyncHandler(refreshSession));
router.post('/logout', verifyRefreshOrigin, asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(getCurrentUser));

export default router;

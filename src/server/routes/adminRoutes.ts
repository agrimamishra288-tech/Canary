import { Router } from 'express';
import { listUsers, updateUserAccess } from '../controllers/adminController.ts';
import { authenticate, authorize } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/users', asyncHandler(listUsers));
router.patch('/users/:id', asyncHandler(updateUserAccess));

export default router;

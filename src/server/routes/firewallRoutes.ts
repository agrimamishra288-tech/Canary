import { Router } from 'express';
import {
  createFirewallRule,
  deleteFirewallRule,
  listFirewallRules,
  toggleFirewallRule,
} from '../controllers/firewallController.ts';
import { authenticate, authorize } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.use(authenticate);

router.get('/', authorize('analyst', 'admin'), asyncHandler(listFirewallRules));
router.post('/', authorize('admin'), asyncHandler(createFirewallRule));
router.patch('/:id/toggle', authorize('admin'), asyncHandler(toggleFirewallRule));
router.delete('/:id', authorize('admin'), asyncHandler(deleteFirewallRule));

export default router;

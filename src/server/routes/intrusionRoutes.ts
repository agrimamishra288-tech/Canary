import { Router } from 'express';
import {
  analyzeIntrusion,
  deleteIntrusion,
  getAggregatedAnalytics,
  getIntrusionById,
  listIntrusions,
  updateIntrusionStatus,
} from '../controllers/intrusionController.ts';
import { authenticate, authorize } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.use(authenticate);

router.get('/', authorize('analyst', 'admin'), asyncHandler(listIntrusions));
router.get('/analytics/summary', authorize('analyst', 'admin'), asyncHandler(getAggregatedAnalytics));
router.get('/:id', authorize('analyst', 'admin'), asyncHandler(getIntrusionById));
router.patch('/:id/status', authorize('analyst', 'admin'), asyncHandler(updateIntrusionStatus));
router.post('/:id/analyze', authorize('analyst', 'admin'), asyncHandler(analyzeIntrusion));
router.delete('/:id', authorize('admin'), asyncHandler(deleteIntrusion));

export default router;

import { Router } from 'express';
import {
  createCanaryToken,
  createDecoyRoute,
  deleteCanaryToken,
  deleteDecoyRoute,
  listCanaryTokens,
  listDecoyRoutes,
  updateDecoyRoute,
} from '../controllers/decoyController.ts';
import { authenticate, authorize } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.use(authenticate, authorize('analyst', 'admin'));

router.get('/routes', asyncHandler(listDecoyRoutes));
router.post('/routes', asyncHandler(createDecoyRoute));
router.patch('/routes/:id', asyncHandler(updateDecoyRoute));
router.delete('/routes/:id', asyncHandler(deleteDecoyRoute));

router.get('/tokens', asyncHandler(listCanaryTokens));
router.post('/tokens', asyncHandler(createCanaryToken));
router.delete('/tokens/:id', asyncHandler(deleteCanaryToken));

export default router;

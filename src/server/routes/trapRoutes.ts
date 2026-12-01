import { Router, type NextFunction, type Request, type Response } from 'express';
import { honeypotMiddlewareChain } from '../middleware/honeypotChain.ts';
import { DecoyRoute, type IDecoyRoute } from '../models/DecoyRoute.ts';

const router = Router();

// Static flagship trap endpoints
router.all('/api/v1/admin/export-db', ...honeypotMiddlewareChain);
router.all('/wp-login', ...honeypotMiddlewareChain);
router.all('/wp-login.php', ...honeypotMiddlewareChain);
router.all('/api/v1/secrets/env', ...honeypotMiddlewareChain);
router.all('/phpmyadmin', ...honeypotMiddlewareChain);
router.all('/api/v1/users/dump', ...honeypotMiddlewareChain);
router.all('/api/v1/canary/:token', ...honeypotMiddlewareChain);
router.all('/.env', ...honeypotMiddlewareChain);

// Dynamic DecoyRoute trap matcher for newly deployed analyst/SOC Lead decoys
const RESERVED_PREFIXES = [
  '/api/auth',
  '/api/decoys',
  '/api/intrusions',
  '/api/firewall',
  '/api/admin',
  '/api/health',
  '/socket.io',
];

export async function dynamicDecoyMatcher(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (RESERVED_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
      next();
      return;
    }

    const upperMethod = req.method.toUpperCase() as IDecoyRoute['method'];
    const match = await DecoyRoute.findOne({
      path: req.path,
      isActive: true,
      $or: [{ method: 'ANY' }, { method: upperMethod }],
    }).select('_id');

    if (!match) {
      next();
      return;
    }

    // Execute full 4-stage middleware chain
    let idx = 0;
    const runNext = (err?: unknown): void => {
      if (err) {
        next(err);
        return;
      }
      const layer = honeypotMiddlewareChain[idx++];
      if (!layer) {
        next();
        return;
      }
      layer(req, res, runNext);
    };
    runNext();
  } catch (err) {
    next(err);
  }
}

export default router;

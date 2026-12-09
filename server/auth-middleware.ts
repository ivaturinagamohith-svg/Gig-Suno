import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './security.js';
import type { AccountRole } from './session.js';

export function requireRole(role: AccountRole) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.session.identity) {
      next(new HttpError(401, 'Please sign in to continue.', 'AUTHENTICATION_REQUIRED'));
      return;
    }
    if (req.session.identity.role !== role) {
      next(new HttpError(403, 'You do not have permission to access this resource.', 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export const requireWorker = requireRole('worker');
export const requireOwner = requireRole('owner');
export const requireAdminDemo = requireRole('admin_demo');

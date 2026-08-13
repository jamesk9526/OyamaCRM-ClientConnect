import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { StaffRole } from '@prisma/client'
import { config } from './config.js'
import { HttpError } from './http.js'

export interface AuthUser { id: string; email: string; firstName: string; lastName: string; role: StaffRole }
export interface AuthRequest extends Request { user?: AuthUser }

export function createToken(user: AuthUser): string {
  return jwt.sign(user, config.JWT_SECRET, { expiresIn: '12h', issuer: 'oyama-client-connect' })
}

export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return next(new HttpError(401, 'Authentication required'))
  try {
    req.user = jwt.verify(token, config.JWT_SECRET, { issuer: 'oyama-client-connect' }) as AuthUser
    next()
  } catch { next(new HttpError(401, 'Session expired or invalid')) }
}

export const requireRole = (...roles: StaffRole[]) => (req: AuthRequest, _res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'You do not have permission to perform this action'))
  next()
}

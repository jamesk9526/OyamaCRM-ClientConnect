import type { Request } from 'express'
import { prisma } from './db.js'
import type { AuthRequest } from './auth.js'
import type { Prisma } from '@prisma/client'

export async function audit(req: Request, action: string, entityType: string, entityId?: string, metadata?: Record<string, unknown>): Promise<void> {
  const authReq = req as AuthRequest
  await prisma.auditEvent.create({ data: {
    actorId: authReq.user?.id,
    action,
    entityType,
    entityId,
    ipAddress: req.ip,
    metadata: metadata as Prisma.InputJsonValue | undefined
  } })
}

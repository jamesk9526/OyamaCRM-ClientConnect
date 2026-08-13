import type { NextFunction, Request, Response } from 'express'
import { ZodError, type ZodType } from 'zod'

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export const validateBody = <T>(schema: ZodType<T>) => (req: Request, _res: Response, next: NextFunction) => {
  try {
    req.body = schema.parse(req.body)
    next()
  } catch (error) { next(error) }
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(400).json({ error: 'Validation failed', details: error.issues })
    return
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : ''
  if (code === 'P2002') {
    res.status(409).json({ error: 'A record with that value already exists' })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'An unexpected server error occurred' })
}

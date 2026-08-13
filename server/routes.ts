import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { timingSafeEqual } from 'node:crypto'
import { AppointmentStatus, ClientStatus, StaffRole } from '@prisma/client'
import { prisma } from './db.js'
import { createToken, requireAuth, requireRole, type AuthRequest } from './auth.js'
import { audit } from './audit.js'
import { HttpError, validateBody } from './http.js'
import { appointmentInputSchema, clientInputSchema, initialAdminSchema, loginSchema, noteInputSchema, pregnancyInputSchema, staffInputSchema, visitInputSchema } from '../shared/contracts.js'
import { config } from './config.js'

export const api = Router()
const asyncRoute = (handler: (req: AuthRequest, res: import('express').Response) => Promise<unknown>) =>
  (req: AuthRequest, res: import('express').Response, next: import('express').NextFunction) => { void handler(req, res).catch(next) }

const dateOrNull = (value?: string | null) => value ? new Date(`${value}T00:00:00.000Z`) : null
const paramId = (req: AuthRequest) => String(req.params.id)
const clientDates = (body: Record<string, unknown>) => ({
  ...body,
  dateOfBirth: dateOrNull(body.dateOfBirth as string | undefined),
  intakeDate: dateOrNull(body.intakeDate as string | undefined) ?? undefined,
  email: body.email || null
})

api.get('/health', asyncRoute(async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`
  res.json({ status: 'ok', service: 'oyama-client-connect-api', timestamp: new Date().toISOString() })
}))

api.post('/auth/login', validateBody(loginSchema), asyncRoute(async (req, res) => {
  const user = await prisma.staffUser.findUnique({ where: { email: req.body.email } })
  if (!user?.active || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect')
  }
  await prisma.staffUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
  const publicUser = { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, role: user.role }
  req.user = publicUser
  await audit(req, 'LOGIN', 'StaffUser', user.id)
  res.json({ token: createToken(publicUser), user: publicUser })
}))

api.get('/setup/status', asyncRoute(async (_req, res) => {
  res.json({ requiresAdmin: await prisma.staffUser.count() === 0 })
}))

api.post('/setup/admin', validateBody(initialAdminSchema), asyncRoute(async (req, res) => {
  const suppliedToken = Buffer.from(req.body.setupToken)
  const expectedToken = Buffer.from(config.SETUP_TOKEN)
  if (suppliedToken.length !== expectedToken.length || !timingSafeEqual(suppliedToken, expectedToken)) {
    throw new HttpError(403, 'The setup token is incorrect')
  }

  const user = await prisma.$transaction(async (transaction) => {
    const [{ acquired }] = await transaction.$queryRaw<Array<{ acquired: number }>>`SELECT GET_LOCK('oyama_initial_admin', 10) AS acquired`
    if (Number(acquired) !== 1) throw new HttpError(503, 'Initial administrator setup is busy; try again')
    try {
      if (await transaction.staffUser.count() !== 0) throw new HttpError(409, 'Initial setup is already complete')
      return transaction.staffUser.create({ data: {
        email: req.body.email,
        passwordHash: await bcrypt.hash(req.body.password, 12),
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        role: 'ADMIN'
      }, select: { id: true, email: true, firstName: true, lastName: true, role: true } })
    } finally {
      await transaction.$queryRaw`SELECT RELEASE_LOCK('oyama_initial_admin')`
    }
  })

  req.user = user
  await audit(req, 'INITIAL_ADMIN_CREATE', 'StaffUser', user.id)
  res.status(201).json({ token: createToken(user), user })
}))

api.use(requireAuth)
api.get('/auth/me', asyncRoute(async (req, res) => res.json({ user: req.user })))

api.get('/dashboard', asyncRoute(async (_req, res) => {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const end = new Date(start); end.setDate(end.getDate() + 7)
  const [activeClients, appointmentsToday, upcomingAppointments, recentClients, servicesThisMonth] = await Promise.all([
    prisma.client.count({ where: { status: 'ACTIVE' } }),
    prisma.appointment.count({ where: { startsAt: { gte: start, lt: new Date(start.getTime() + 86400000) }, status: { in: ['SCHEDULED', 'CONFIRMED'] } } }),
    prisma.appointment.findMany({ where: { startsAt: { gte: start, lt: end }, status: { in: ['SCHEDULED', 'CONFIRMED'] } }, orderBy: { startsAt: 'asc' }, take: 8, include: { client: { select: { id: true, firstName: true, lastName: true, clientNumber: true } } } }),
    prisma.client.findMany({ where: { status: { not: 'ARCHIVED' } }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, clientNumber: true, firstName: true, lastName: true, status: true, intakeDate: true } }),
    prisma.serviceRecord.count({ where: { providedAt: { gte: new Date(start.getFullYear(), start.getMonth(), 1) } } })
  ])
  res.json({ activeClients, appointmentsToday, servicesThisMonth, upcomingAppointments, recentClients })
}))

api.get('/clients', asyncRoute(async (req, res) => {
  const q = String(req.query.q ?? '').trim()
  const status = String(req.query.status ?? '') as ClientStatus
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 25))
  const where = {
    ...(Object.values(ClientStatus).includes(status) ? { status } : { status: { not: ClientStatus.ARCHIVED } }),
    ...(q ? { OR: [
      { firstName: { contains: q } },
      { lastName: { contains: q } },
      { preferredName: { contains: q } },
      { phone: { contains: q } },
      ...(Number.isInteger(Number(q)) ? [{ clientNumber: Number(q) }] : [])
    ] } : {})
  }
  const [items, total] = await Promise.all([
    prisma.client.findMany({ where, orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }], skip: (page - 1) * pageSize, take: pageSize, include: { _count: { select: { visits: true, appointments: true } } } }),
    prisma.client.count({ where })
  ])
  res.json({ items, total, page, pageSize, pages: Math.ceil(total / pageSize) })
}))

api.post('/clients', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(clientInputSchema), asyncRoute(async (req, res) => {
  const client = await prisma.client.create({ data: clientDates(req.body) as never })
  await audit(req, 'CREATE', 'Client', client.id, { clientNumber: client.clientNumber })
  res.status(201).json(client)
}))

api.get('/clients/:id', asyncRoute(async (req, res) => {
  const client = await prisma.client.findUnique({ where: { id: paramId(req) }, include: {
    pregnancies: { orderBy: { createdAt: 'desc' } },
    appointments: { orderBy: { startsAt: 'desc' }, take: 20, include: { staff: { select: { firstName: true, lastName: true } } } },
    visits: { orderBy: { occurredAt: 'desc' }, take: 30, include: { staff: { select: { firstName: true, lastName: true } }, services: { include: { serviceType: true } } } },
    notes: { orderBy: { createdAt: 'desc' }, take: 30, include: { author: { select: { firstName: true, lastName: true } } } }
  } })
  if (!client) throw new HttpError(404, 'Client not found')
  res.json(client)
}))

api.put('/clients/:id', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(clientInputSchema), asyncRoute(async (req, res) => {
  const client = await prisma.client.update({ where: { id: paramId(req) }, data: clientDates(req.body) as never })
  await audit(req, 'UPDATE', 'Client', client.id)
  res.json(client)
}))

api.post('/clients/:id/archive', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR), asyncRoute(async (req, res) => {
  const client = await prisma.client.update({ where: { id: paramId(req) }, data: { status: 'ARCHIVED', archivedAt: new Date() } })
  await audit(req, 'ARCHIVE', 'Client', client.id)
  res.json(client)
}))

api.post('/clients/:id/pregnancies', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(pregnancyInputSchema), asyncRoute(async (req, res) => {
  const data = req.body
  const pregnancy = await prisma.pregnancy.create({ data: {
    ...data, clientId: paramId(req),
    estimatedDueDate: dateOrNull(data.estimatedDueDate), lastMenstrualPeriod: dateOrNull(data.lastMenstrualPeriod),
    pregnancyTestDate: dateOrNull(data.pregnancyTestDate), outcomeDate: dateOrNull(data.outcomeDate)
  } })
  await audit(req, 'CREATE', 'Pregnancy', pregnancy.id, { clientId: paramId(req) })
  res.status(201).json(pregnancy)
}))

api.post('/clients/:id/notes', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(noteInputSchema), asyncRoute(async (req, res) => {
  const note = await prisma.caseNote.create({ data: { ...req.body, clientId: paramId(req), authorId: req.user!.id }, include: { author: { select: { firstName: true, lastName: true } } } })
  await audit(req, 'CREATE', 'CaseNote', note.id, { clientId: paramId(req) })
  res.status(201).json(note)
}))

api.post('/clients/:id/visits', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(visitInputSchema), asyncRoute(async (req, res) => {
  const { services, ...data } = req.body
  const visit = await prisma.visit.create({ data: {
    ...data, clientId: paramId(req), staffId: req.user!.id,
    occurredAt: data.occurredAt ? new Date(data.occurredAt) : undefined,
    followUpAt: data.followUpAt ? new Date(data.followUpAt) : null,
    services: { create: services.map((service: { serviceTypeId: string; quantity: number; note?: string | null }) => ({ ...service, clientId: paramId(req) })) }
  }, include: { services: { include: { serviceType: true } }, staff: { select: { firstName: true, lastName: true } } } })
  await audit(req, 'CREATE', 'Visit', visit.id, { clientId: paramId(req) })
  res.status(201).json(visit)
}))

api.get('/appointments', asyncRoute(async (req, res) => {
  const from = req.query.from ? new Date(String(req.query.from)) : new Date()
  const to = req.query.to ? new Date(String(req.query.to)) : new Date(from.getTime() + 30 * 86400000)
  const appointments = await prisma.appointment.findMany({ where: { startsAt: { gte: from, lte: to } }, orderBy: { startsAt: 'asc' }, include: { client: { select: { id: true, clientNumber: true, firstName: true, lastName: true } }, staff: { select: { firstName: true, lastName: true } } } })
  res.json(appointments)
}))

api.post('/appointments', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), validateBody(appointmentInputSchema), asyncRoute(async (req, res) => {
  const appointment = await prisma.appointment.create({ data: { ...req.body, startsAt: new Date(req.body.startsAt), endsAt: new Date(req.body.endsAt) } })
  await audit(req, 'CREATE', 'Appointment', appointment.id, { clientId: appointment.clientId })
  res.status(201).json(appointment)
}))

api.patch('/appointments/:id/status', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR, StaffRole.NURSE, StaffRole.ADVOCATE), asyncRoute(async (req, res) => {
  const status = String(req.body.status) as AppointmentStatus
  if (!Object.values(AppointmentStatus).includes(status)) throw new HttpError(400, 'Invalid appointment status')
  const appointment = await prisma.appointment.update({ where: { id: paramId(req) }, data: { status } })
  await audit(req, 'UPDATE_STATUS', 'Appointment', appointment.id, { status })
  res.json(appointment)
}))

api.get('/service-types', asyncRoute(async (_req, res) => {
  res.json(await prisma.serviceType.findMany({ where: { active: true }, orderBy: [{ category: 'asc' }, { name: 'asc' }] }))
}))

api.post('/service-types', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR), asyncRoute(async (req, res) => {
  const name = String(req.body.name ?? '').trim()
  if (!name || name.length > 150) throw new HttpError(400, 'Service name is required')
  const service = await prisma.serviceType.create({ data: { name, description: req.body.description, category: req.body.category } })
  await audit(req, 'CREATE', 'ServiceType', service.id)
  res.status(201).json(service)
}))

api.get('/staff', requireRole(StaffRole.ADMIN, StaffRole.DIRECTOR), asyncRoute(async (_req, res) => {
  res.json(await prisma.staffUser.findMany({ orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }], select: { id: true, email: true, firstName: true, lastName: true, role: true, active: true, lastLoginAt: true, createdAt: true } }))
}))

api.post('/staff', requireRole(StaffRole.ADMIN), validateBody(staffInputSchema), asyncRoute(async (req, res) => {
  const { password, ...data } = req.body
  const user = await prisma.staffUser.create({ data: { ...data, passwordHash: await bcrypt.hash(password, 12) }, select: { id: true, email: true, firstName: true, lastName: true, role: true, active: true } })
  await audit(req, 'CREATE', 'StaffUser', user.id, { role: user.role })
  res.status(201).json(user)
}))

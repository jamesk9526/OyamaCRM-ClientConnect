import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { prisma } from './db.js'
import { api } from './routes.js'
import { errorHandler } from './http.js'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    const allowed = config.CORS_ORIGINS.split(',').map((item) => item.trim())
    if (!origin || allowed.includes(origin) || origin === 'null') callback(null, true)
    else callback(new Error('Origin is not allowed'))
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))
app.use(express.json({ limit: '1mb' }))
app.use('/api', api)
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }))
app.use(errorHandler)

async function bootstrapAdmin(): Promise<void> {
  if (!config.BOOTSTRAP_ADMIN_EMAIL || !config.BOOTSTRAP_ADMIN_PASSWORD) return
  if (await prisma.staffUser.count() > 0) return
  await prisma.staffUser.create({ data: {
    email: config.BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
    passwordHash: await bcrypt.hash(config.BOOTSTRAP_ADMIN_PASSWORD, 12),
    firstName: config.BOOTSTRAP_ADMIN_FIRST_NAME,
    lastName: config.BOOTSTRAP_ADMIN_LAST_NAME,
    role: 'ADMIN'
  } })
  console.log(`Bootstrap administrator created: ${config.BOOTSTRAP_ADMIN_EMAIL}`)
}

async function start(): Promise<void> {
  await prisma.$connect()
  await bootstrapAdmin()
  app.listen(config.PORT, config.HOST, () => console.log(`Oyama Client Connect API listening on ${config.HOST}:${config.PORT}`))
}

void start().catch(async (error) => {
  console.error('Server failed to start', error)
  await prisma.$disconnect()
  process.exit(1)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { void prisma.$disconnect().finally(() => process.exit(0)) })
}

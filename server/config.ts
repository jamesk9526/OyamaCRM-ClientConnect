import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().startsWith('mysql://', 'DATABASE_URL must use a MySQL connection URL'),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().default(8556),
  HOST: z.string().default('127.0.0.1'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
  BOOTSTRAP_ADMIN_FIRST_NAME: z.string().default('System'),
  BOOTSTRAP_ADMIN_LAST_NAME: z.string().default('Administrator')
})

export const config = envSchema.parse(process.env)

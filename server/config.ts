import 'dotenv/config'
import { z } from 'zod'
import { databaseEnvSchema, databaseUrlFromConfig } from '../shared/database-config.js'

const envSchema = databaseEnvSchema.and(z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().default(8556),
  HOST: z.string().default('127.0.0.1'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  SETUP_TOKEN: z.string().min(32)
}))

const parsed = envSchema.parse(process.env)

export const config = {
  ...parsed,
  databaseUrl: databaseUrlFromConfig(parsed)
}

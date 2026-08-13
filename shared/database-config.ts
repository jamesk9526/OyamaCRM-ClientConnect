import { z } from 'zod'

export const databaseEnvSchema = z.object({
  DATABASE_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DATABASE_NAME: z.string().trim().regex(/^[A-Za-z0-9_$-]+$/, 'DATABASE_NAME contains unsupported characters'),
  DATABASE_USER: z.string().trim().min(1),
  DATABASE_PASSWORD: z.string().min(1)
})

export type DatabaseConfig = z.infer<typeof databaseEnvSchema>

export function readDatabaseConfig(environment: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  return databaseEnvSchema.parse(environment)
}

export function databaseUrlFromConfig(config: DatabaseConfig): string {
  const host = config.DATABASE_HOST.includes(':') && !config.DATABASE_HOST.startsWith('[')
    ? `[${config.DATABASE_HOST}]`
    : config.DATABASE_HOST

  return `mysql://${encodeURIComponent(config.DATABASE_USER)}:${encodeURIComponent(config.DATABASE_PASSWORD)}@${host}:${config.DATABASE_PORT}/${encodeURIComponent(config.DATABASE_NAME)}`
}

export function databaseUrlFromEnv(environment: NodeJS.ProcessEnv = process.env): string {
  return databaseUrlFromConfig(readDatabaseConfig(environment))
}

import 'dotenv/config'
import { defineConfig } from 'prisma/config'
import { databaseUrlFromEnv } from './shared/database-config.js'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: databaseUrlFromEnv() }
})

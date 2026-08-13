import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { createGzip } from 'node:zlib'
import { readDatabaseConfig } from '../shared/database-config.js'

async function backup(): Promise<void> {
  const databaseConfig = readDatabaseConfig()
  const database = databaseConfig.DATABASE_NAME
  const outputDirectory = path.resolve(process.argv[2] ?? './backups')
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
  const safeDatabase = database.replace(/[^a-zA-Z0-9_-]/g, '_')
  const outputPath = path.join(outputDirectory, `${safeDatabase}_${timestamp}.sql.gz`)

  await mkdir(outputDirectory, { recursive: true, mode: 0o700 })

  const dump = spawn('mysqldump', [
    '--single-transaction',
    '--routines',
    '--triggers',
    '--set-gtid-purged=OFF',
    '--host', databaseConfig.DATABASE_HOST,
    '--port', String(databaseConfig.DATABASE_PORT),
    '--user', databaseConfig.DATABASE_USER,
    '--databases', database
  ], {
    env: { ...process.env, MYSQL_PWD: databaseConfig.DATABASE_PASSWORD },
    stdio: ['ignore', 'pipe', 'inherit']
  })

  const gzip = createGzip({ level: 9 })
  const output = createWriteStream(outputPath, { mode: 0o600 })
  dump.stdout.pipe(gzip).pipe(output)

  await new Promise<void>((resolve, reject) => {
    dump.once('error', reject)
    dump.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`mysqldump exited with code ${code ?? 'unknown'}`)))
    output.once('error', reject)
  })

  console.log(`MySQL backup created: ${outputPath}`)
}

void backup().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})

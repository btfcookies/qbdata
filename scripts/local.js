// `npm run local`: the site against a throwaway Supabase in Docker. Never touches the live database.
import { execSync } from 'node:child_process'
import { parseEnv } from 'node:util'
import { createServer } from 'vite'

try {
  execSync('supabase start', { stdio: 'inherit' })
} catch {
  console.error('\nSupabase did not start. Is Docker running?')
  process.exit(1)
}

const local = parseEnv(execSync('supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))

// These take priority over .env.local, so a hosted project's keys there are not used.
Object.assign(process.env, {
  VITE_SUPABASE_URL: local.API_URL,
  VITE_SUPABASE_ANON_KEY: local.ANON_KEY,
  // Read by api/admin.ts.
  SUPABASE_URL: local.API_URL,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
  ADMIN_SECRET: 'local',
})

const server = await createServer()
await server.listen()
server.printUrls()
console.log(`  Database: ${local.STUDIO_URL}`)

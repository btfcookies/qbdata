import react from '@vitejs/plugin-react'
import { text } from 'node:stream/consumers'
import { defineConfig, type Plugin } from 'vite'

/** Serves api/admin.ts in development, as Vercel does when deployed. */
function adminApi(): Plugin {
  return {
    name: 'admin-api',
    configureServer(server) {
      server.middlewares.use('/api/admin', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const { POST } = await server.ssrLoadModule('/api/admin.ts')
          const response: Response = await POST(
            new Request('http://localhost/api/admin', {
              method: 'POST',
              headers: { authorization: req.headers.authorization ?? '' },
              body: await text(req),
            }),
          )
          res.writeHead(response.status, { 'content-type': 'application/json' })
          res.end(await response.text())
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

export default defineConfig({ plugins: [react(), adminApi()] })

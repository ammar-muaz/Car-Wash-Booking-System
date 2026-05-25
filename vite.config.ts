import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'

function loadDotEnv(): Record<string, string> {
  try {
    const raw = readFileSync(new URL('.env', import.meta.url), 'utf8')
    const env: Record<string, string> = {}
    raw.split(/\r?\n/).forEach((line) => {
      if (!line || line.startsWith('#')) return
      const idx = line.indexOf('=')
      if (idx < 0) return
      env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim()
    })
    return env
  } catch {
    return {}
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'analyze-car-api',
      configureServer(server) {
        const env = loadDotEnv()
        const apiKey = env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || ''

        server.middlewares.use('/api/analyze-car', (req, res) => {
          if (req.method !== 'POST') {
            res.statusCode = 405
            res.end(JSON.stringify({ error: 'Method not allowed' }))
            return
          }

          let body = ''
          req.on('data', (chunk: Buffer) => { body += chunk.toString() })
          req.on('end', async () => {
            try {
              if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set in .env')

              const { imageBase64, mediaType } = JSON.parse(body)

              const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                  'x-api-key': apiKey,
                  'anthropic-version': '2023-06-01',
                  'content-type': 'application/json',
                },
                body: JSON.stringify({
                  model: 'claude-haiku-4-5-20251001',
                  max_tokens: 64,
                  messages: [{
                    role: 'user',
                    content: [
                      {
                        type: 'image',
                        source: { type: 'base64', media_type: mediaType, data: imageBase64 },
                      },
                      {
                        type: 'text',
                        text: 'Analyze this car image and classify how dirty it is. Choose exactly one: "Clean" (minimal dust), "Moderate" (noticeable dirt or grime), or "Very Dirty" (heavy mud or thick stains). Respond with ONLY valid JSON and nothing else: {"dirtLevel":"Clean"} or {"dirtLevel":"Moderate"} or {"dirtLevel":"Very Dirty"}',
                      },
                    ],
                  }],
                }),
              })

              if (!anthropicRes.ok) {
                const errText = await anthropicRes.text()
                throw new Error(`Anthropic API error: ${errText}`)
              }

              const aiData = await anthropicRes.json() as { content?: { text: string }[] }
              const rawText = (aiData.content?.[0]?.text ?? '').trim()

              let dirtLevel: 'Clean' | 'Moderate' | 'Very Dirty' = 'Moderate'
              try {
                const parsed = JSON.parse(rawText) as { dirtLevel: string }
                if (['Clean', 'Moderate', 'Very Dirty'].includes(parsed.dirtLevel)) {
                  dirtLevel = parsed.dirtLevel as 'Clean' | 'Moderate' | 'Very Dirty'
                }
              } catch {
                if (rawText.includes('Very Dirty')) dirtLevel = 'Very Dirty'
                else if (rawText.includes('Clean')) dirtLevel = 'Clean'
              }

              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ dirtLevel }))
            } catch (err) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
            }
          })
        })
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})

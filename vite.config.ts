import path from 'path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { handleGeminiRequest } from './server/gemini';

const MAX_DEV_BODY_BYTES = 4_500_000;

async function readNodeBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_DEV_BODY_BYTES) {
      throw new Error('too_large');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function geminiDevApiPlugin() {
  return {
    name: 'gemini-dev-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
        const pathName = (req.url || '').split('?')[0];
        if (pathName !== '/api/gemini') {
          next();
          return;
        }

        try {
          const body = await readNodeBody(req);
          const host = req.headers.host || 'localhost';
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(', '));
          }
          const method = req.method || 'GET';
          const request = new Request(`http://${host}${req.url}`, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' ? undefined : body,
          });
          const response = await handleGeminiRequest(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          const tooLarge = error instanceof Error && error.message === 'too_large';
          console.error('gemini dev endpoint failed');
          res.statusCode = tooLarge ? 413 : 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: tooLarge ? 'too_large' : 'upstream_failed' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  // Dev-server process only. Do not add GEMINI_API_KEY to `define` — that inlines it
  // into the public JS bundle. The /api/gemini handler reads it from the environment.
  if (env.GEMINI_API_KEY) process.env['GEMINI_API_KEY'] = env.GEMINI_API_KEY;
  if (env.SUPABASE_URL) process.env['SUPABASE_URL'] = env.SUPABASE_URL;
  if (env.SUPABASE_ANON_KEY) process.env['SUPABASE_ANON_KEY'] = env.SUPABASE_ANON_KEY;

  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), geminiDevApiPlugin()],
    define: {
      'process.env.SUPABASE_URL': JSON.stringify(env.SUPABASE_URL),
      'process.env.SUPABASE_ANON_KEY': JSON.stringify(env.SUPABASE_ANON_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});

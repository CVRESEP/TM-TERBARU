import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function loadDevVars() {
  const env = { ...process.env };
  const devVarsPath = path.resolve(process.cwd(), '.dev.vars');
  if (fs.existsSync(devVarsPath)) {
    const lines = fs.readFileSync(devVarsPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (key && !env[key]) env[key] = val;
    }
  }
  return env;
}

function cloudflareApiDevPlugin() {
  return {
    name: 'cloudflare-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        if (!urlPath.startsWith('/api/')) return next();

        const routeName = urlPath.replace(/^\/api\//, '').replace(/[^a-z0-9_-]/gi, '');
        const handlerFile = path.resolve(process.cwd(), 'functions', 'api', `${routeName}.js`);
        if (!fs.existsSync(handlerFile)) return next();

        try {
          const mod = await import(`${pathToFileURL(handlerFile).href}?t=${Date.now()}`);
          const method = (req.method || 'GET').toUpperCase();
          const handler = method === 'POST' ? mod.onRequestPost : method === 'GET' ? mod.onRequestGet : mod.onRequest;
          if (!handler) {
            res.statusCode = 405;
            res.end(JSON.stringify({ success: false, message: 'Method Not Allowed' }));
            return;
          }

          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const bodyBuf = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) {
              for (const item of v) headers.append(k, item);
            } else if (v !== undefined) {
              headers.set(k, v);
            }
          }

          const fullUrl = `http://${req.headers.host || 'localhost:5173'}${req.url}`;
          const webReq = new Request(fullUrl, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' ? undefined : bodyBuf,
          });

          const env = loadDevVars();
          const webRes = await handler({ request: webReq, env });

          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const outBuf = Buffer.from(await webRes.arrayBuffer());
          res.end(outBuf);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ success: false, message: err.message || 'Local API error' }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cloudflareApiDevPlugin()],
});

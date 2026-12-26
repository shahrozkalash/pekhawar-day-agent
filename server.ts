import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  generateDecisionNarrative,
  parseRomanUrduWithVertex,
  readVertexConfig,
  validateNarrativePayload,
} from './server/vertexGemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Lightweight status endpoint — never exposes credentials, project ID, or secrets
  app.get('/api/health', (_req, res) => {
    const config = readVertexConfig();
    res.json({
      ok: true,
      geminiMode: 'vertex-ai-adc',
      configured: config.configured,
      usesApiKey: false,
    });
  });

  // Server-only Vertex AI narrative grounded in real mock-data plan outputs
  app.post('/api/agent/narrative', async (req, res) => {
    const payload = validateNarrativePayload(req.body);
    if (!payload) {
      res.status(400).json({
        source: 'rule-based-fallback',
        available: false,
        reasonCode: 'invalid-response',
        message: 'Invalid plan summary payload supplied to the server.',
      });
      return;
    }

    const result = await generateDecisionNarrative(payload);
    res.json(result);
  });

  // Optional server-side Vertex AI parser for Roman Urdu free text
  app.post('/api/agent/parse-roman-urdu', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 400) {
      res.status(400).json({
        source: 'rule-based-fallback',
        available: false,
        reasonCode: 'invalid-response',
        message: 'Please provide between 1 and 400 characters of text.',
      });
      return;
    }

    const result = await parseRomanUrduWithVertex(rawText);
    res.json(result);
  });

  // Catch-all 404 for unknown API routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API route not found.' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (!indexFile.startsWith(distDir + path.sep) || !fs.existsSync(indexFile)) {
        res.status(404).send('Build output not found. Run npm run build first.');
        return;
      }
      res.sendFile(indexFile);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const config = readVertexConfig();
    console.log(
      `Pekhawar Day Agent server listening on http://0.0.0.0:${PORT} (mode=${
        IS_PRODUCTION ? 'production' : 'development'
      }, vertexConfigured=${config.configured}, usesApiKey=false)`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pekhawar Day Agent server:', err);
  process.exit(1);
});

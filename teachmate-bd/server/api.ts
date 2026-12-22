import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const BASE_DIR = process.cwd();

export const app = express();
app.set('trust proxy', 1);

// Normalize Netlify serverless function prefix when proxied via /api/*
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.url.startsWith('/.netlify/functions/api')) {
    req.url = req.url.slice('/.netlify/functions/api'.length) || '/';
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get('/api/download-standalone', (_req: Request, res: Response) => {
  const staticDistCandidates = [
    path.resolve(BASE_DIR, 'dist', 'downloads', 'teachmate-bd-complete.html'),
    path.resolve(BASE_DIR, '..', 'dist', 'downloads', 'teachmate-bd-complete.html'),
  ];
  // On Netlify or production static serving, redirect to the static CDN download
  if (
    process.env.NETLIFY === 'true' ||
    (process.env.NODE_ENV === 'production' && staticDistCandidates.some((p) => fs.existsSync(p)))
  ) {
    res.redirect(302, '/downloads/teachmate-bd-complete.html');
    return;
  }

  const bundleCandidates = [
    path.resolve(BASE_DIR, 'teachmate-bd-complete.html'),
    path.resolve(BASE_DIR, '..', 'teachmate-bd-complete.html'),
  ];
  const bundlePath = bundleCandidates.find((p) => fs.existsSync(p));
  if (!bundlePath) {
    res.status(404).json({
      error: 'Standalone HTML bundle has not been generated yet. Run npm run build:single.',
    });
    return;
  }
  res.download(bundlePath, 'teachmate-bd-complete.html');
});

app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export function createApiApp(): express.Express {
  return app;
}

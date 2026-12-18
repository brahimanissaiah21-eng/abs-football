import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DATA_DIR } from './db.js';
import { registerAuthRoutes } from './auth.js';
import { registerRoutes } from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind the host's HTTPS proxy
app.use(cors({ origin: process.env.ABS_CORS_ORIGIN?.split(',') || true }));
app.use(express.json({ limit: '1mb' }));
app.use((_, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' });
  next();
});

const IMG = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(DATA_DIR, 'uploads'),
    filename: (_, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + IMG[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_, file, cb) => cb(IMG[file.mimetype] ? null : new Error('bad_file_type'), !!IMG[file.mimetype]),
});

app.use('/uploads', express.static(path.join(DATA_DIR, 'uploads'), { index: false, dotfiles: 'deny' }));
app.get('/api/health', (_, res) => res.json({ ok: true }));
registerAuthRoutes(app, upload);
registerRoutes(app);

// Serve the built frontend when present (single-process deployment).
const dist = path.join(__dirname, '..', '..', 'web', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, {
    setHeaders: (res, file) => {
      if (file.endsWith('sw.js') || file.endsWith('index.html')) res.set('Cache-Control', 'no-cache');
      if (file.endsWith('.webmanifest')) res.set('Content-Type', 'application/manifest+json');
    },
  }));
  app.get(/^(?!\/api|\/uploads).*/, (_, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  if (err?.message === 'bad_file_type' || err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: err.message === 'bad_file_type' ? 'bad_file_type' : 'file_too_large' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3001;
  app.listen(port, () => console.log(`ABS Football server on :${port}`));
}

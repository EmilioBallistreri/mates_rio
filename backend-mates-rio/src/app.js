const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const apiRoutes = require('./routes');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const { getAllowedOrigin } = require('../../frontend-mates-rio/api/_admin-auth-helper');

const app = express();
app.disable('x-powered-by');

// CORS con allowlist segura (nunca combina origin: '*' con credentials: true)
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const allowed = getAllowedOrigin({ headers: { origin } });
    if (allowed) return callback(null, true);
    return callback(new Error('Origen no permitido por política CORS'));
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Ruta informativa de la API (antes de archivos estáticos)
app.get('/api/info', (req, res) => {
  res.json({
    status: 'online',
    project: 'Mates Río API Backend',
    version: '1.0.0',
    documentation: '/api/health',
    timestamp: new Date().toISOString()
  });
});

// Rutas de la API
app.use('/api', apiRoutes);

// Bloquear acceso estático a código fuente serverless, archivos temporales, dependencias y metadatos internos
app.use((req, res, next) => {
  const reqPath = (req.path || '').toLowerCase();
  if (
    reqPath.startsWith('/api/') ||
    reqPath === '/api' ||
    reqPath.startsWith('/scratch/') ||
    reqPath === '/scratch' ||
    reqPath.startsWith('/node_modules/') ||
    reqPath.startsWith('/.vscode/') ||
    reqPath === '/package.json' ||
    reqPath === '/package-lock.json' ||
    reqPath === '/serve.json' ||
    reqPath === '/readme.md'
  ) {
    return res.status(404).json({ success: false, message: 'Recurso no encontrado' });
  }
  return next();
});

// Servir estáticos públicos del frontend
const frontendPath = path.join(__dirname, '../../frontend-mates-rio');
app.use(express.static(frontendPath, { dotfiles: 'ignore' }));

// Manejo de errores
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

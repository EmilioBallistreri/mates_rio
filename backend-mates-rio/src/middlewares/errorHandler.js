// Middleware para capturar rutas no encontradas (404)
const notFoundHandler = (req, res, next) => {
  const error = new Error(`Ruta no encontrada - ${req.originalUrl}`);
  error.status = 404;
  res.status(404);
  next(error);
};

// Middleware para manejo centralizado de errores
const errorHandler = (err, req, res, next) => {
  const statusCode = Number(err.status || err.statusCode) || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error('Error interno en API:', err.message);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && isProd ? 'Error interno del servidor' : (err.message || 'Error interno del servidor')
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};

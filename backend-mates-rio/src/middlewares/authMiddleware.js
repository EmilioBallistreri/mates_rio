const { verifyAdminRequest } = require('../../../frontend-mates-rio/api/_admin-auth-helper');

/**
 * Middleware de Autenticación y Autorización con verificación criptográfica HMAC-SHA256
 */
const verifyAdmin = (req, res, next) => {
  const verified = verifyAdminRequest(req);
  if (!verified) {
    return res.status(401).json({
      success: false,
      message: 'Acceso no autorizado: Token administrativo inválido o expirado'
    });
  }

  req.user = {
    role: verified.role,
    email: verified.email,
    name: verified.name
  };
  return next();
};

module.exports = {
  verifyAdmin
};

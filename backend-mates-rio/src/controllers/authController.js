const User = require('../models/User');
const { isAdminAuthConfigured, signAdminToken } = require('../../../frontend-mates-rio/api/_admin-auth-helper');

// POST /api/auth/login
const login = (req, res, next) => {
  try {
    if (!isAdminAuthConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Autenticación no configurada en el servidor (definí ADMIN_PASSWORD y ADMIN_AUTH_SECRET en .env)'
      });
    }

    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Por favor ingrese correo electrónico y contraseña'
      });
    }

    const user = User.authenticate(email, password);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas. Verifique su email o clave.'
      });
    }

    const token = signAdminToken(user);

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      token,
      user
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/me (Protegido)
const getMe = (req, res, next) => {
  try {
    res.json({
      success: true,
      user: req.user
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe
};

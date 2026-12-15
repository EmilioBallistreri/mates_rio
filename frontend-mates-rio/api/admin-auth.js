const {
  verifyAdminCredentials,
  signAdminToken,
  verifyAdminRequest
} = require('./_admin-auth-helper');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const verified = verifyAdminRequest(req);
    if (!verified) {
      return res.status(401).json({ success: false, authenticated: false });
    }
    return res.status(200).json({
      success: true,
      authenticated: true,
      user: {
        email: verified.email,
        name: verified.name,
        role: verified.role
      }
    });
  }

  if (req.method === 'POST') {
    let body = {};
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    } catch (e) {
      return res.status(400).json({ success: false, message: 'JSON inválido' });
    }

    const user = verifyAdminCredentials(body.email, body.password);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas. Verificá tu correo y contraseña de administrador.'
      });
    }

    const token = signAdminToken(user);
    return res.status(200).json({
      success: true,
      token,
      user
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
};

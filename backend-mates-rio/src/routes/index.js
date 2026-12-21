const express = require('express');
const router = express.Router();

const productsRoutes = require('./productsRoutes');
const ordersRoutes = require('./ordersRoutes');
const authRoutes = require('./authRoutes');
const storeStateRoutes = require('./storeStateRoutes');
const mercadopagoRoutes = require('./mercadopagoRoutes');
const adminAuthHandler = require('../../../frontend-mates-rio/api/admin-auth');

// Health Check Endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'Mates Río API'
  });
});

// Paridad con Vercel Serverless para autenticación administrativa en local
router.all('/admin-auth', (req, res) => adminAuthHandler(req, res));

// Registrar submódulos
router.use('/products', productsRoutes);
router.use('/orders', ordersRoutes);
router.use('/auth', authRoutes);
router.use('/store-state', storeStateRoutes);
router.use('/mercadopago', mercadopagoRoutes);

module.exports = router;

'use strict';

const { Router } = require('express');
const env = require('../config/env');

const router = Router();

/**
 * Health check — tidak membutuhkan database sehingga dapat dipakai oleh
 * load balancer, PM2, Nginx, maupun Vercel untuk memastikan service hidup.
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'EduLib API sehat',
    data: {
      status: 'ok',
      environment: env.nodeEnv,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

module.exports = router;

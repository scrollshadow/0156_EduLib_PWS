'use strict';

const { Router } = require('express');
const env = require('../config/env');
const dbReady = require('../middlewares/dbReady');
const { createAuthRouter } = require('./authRoutes');
const authorRoutes = require('./authorRoutes');
const categoryRoutes = require('./categoryRoutes');
const bookRoutes = require('./bookRoutes');
const loanRoutes = require('./loanRoutes');
const reviewRoutes = require('./reviewRoutes');
const userRoutes = require('./userRoutes');
const { createChatRouter } = require('./chatRoutes');

function createApiRouter(options = {}) {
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

  // Semua route bisnis di bawah membutuhkan koneksi database aktif.
  router.use(dbReady);

  router.use('/auth', createAuthRouter(options));
  router.use('/authors', authorRoutes);
  router.use('/categories', categoryRoutes);
  router.use('/books', bookRoutes);
  router.use('/loans', loanRoutes);
  router.use('/reviews', reviewRoutes);
  router.use('/users', userRoutes);
  router.use('/chat', createChatRouter(options));

  return router;
}

module.exports = createApiRouter();
module.exports.createApiRouter = createApiRouter;

'use strict';

const { Router } = require('express');
const authController = require('../controllers/authController');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { authLimiter, createAuthLimiter } = require('../middlewares/rateLimiter');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
} = require('../validators/authValidator');

function createAuthRouter(options = {}) {
  const router = Router();
  const limiter = options.authRateLimit
    ? createAuthLimiter(options.authRateLimit)
    : authLimiter;

  router.post('/register', limiter, validate({ body: registerSchema }), authController.register);
  router.post('/login', limiter, validate({ body: loginSchema }), authController.login);
  router.post('/refresh', validate({ body: refreshSchema }), authController.refresh);
  router.post('/logout', validate({ body: logoutSchema }), authController.logout);
  router.get('/me', authenticate, authController.me);

  return router;
}

module.exports = createAuthRouter();
module.exports.createAuthRouter = createAuthRouter;

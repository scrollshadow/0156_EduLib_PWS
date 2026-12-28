'use strict';

const { Router } = require('express');
const chatController = require('../controllers/chatController');
const validate = require('../middlewares/validate');
const { chatLimiter, createChatLimiter } = require('../middlewares/rateLimiter');
const { chatRequestSchema } = require('../validators/chatValidator');

function createChatRouter(options = {}) {
  const router = Router();
  const limiter = options.chatRateLimit
    ? createChatLimiter(options.chatRateLimit)
    : chatLimiter;

  router.get('/status', chatController.status);
  router.post('/', limiter, validate({ body: chatRequestSchema }), chatController.recommend);

  return router;
}

module.exports = createChatRouter();
module.exports.createChatRouter = createChatRouter;

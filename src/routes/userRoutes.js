'use strict';

const { Router } = require('express');
const userController = require('../controllers/userController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const { ROLES } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonValidator');
const {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
} = require('../validators/userValidator');

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ query: listUsersQuerySchema }),
  userController.list
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema }),
  userController.detail
);

router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ body: createUserSchema }),
  userController.create
);

router.put(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: updateUserSchema }),
  userController.update
);

router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema }),
  userController.remove
);

module.exports = router;

'use strict';

const { Router } = require('express');
const authorController = require('../controllers/authorController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const { ROLES } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { idParamSchema, paginationQuerySchema } = require('../validators/commonValidator');
const {
  listAuthorsQuerySchema,
  createAuthorSchema,
  updateAuthorSchema,
} = require('../validators/authorValidator');

const router = Router();

router.get('/', validate({ query: listAuthorsQuerySchema }), authorController.list);
router.get('/:id', validate({ params: idParamSchema }), authorController.detail);
router.get(
  '/:id/books',
  validate({ params: idParamSchema, query: paginationQuerySchema }),
  authorController.books
);

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ body: createAuthorSchema }),
  authorController.create
);

router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: updateAuthorSchema }),
  authorController.update
);

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema }),
  authorController.remove
);

module.exports = router;

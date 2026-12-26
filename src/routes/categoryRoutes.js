'use strict';

const { Router } = require('express');
const categoryController = require('../controllers/categoryController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const { ROLES } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { idParamSchema, paginationQuerySchema } = require('../validators/commonValidator');
const {
  listCategoriesQuerySchema,
  createCategorySchema,
  updateCategorySchema,
} = require('../validators/categoryValidator');

const router = Router();

router.get('/', validate({ query: listCategoriesQuerySchema }), categoryController.list);
router.get('/:id', validate({ params: idParamSchema }), categoryController.detail);
router.get(
  '/:id/books',
  validate({ params: idParamSchema, query: paginationQuerySchema }),
  categoryController.books
);

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ body: createCategorySchema }),
  categoryController.create
);

router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categoryController.update
);

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema }),
  categoryController.remove
);

module.exports = router;

'use strict';

const { Router } = require('express');
const bookController = require('../controllers/bookController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const { ROLES } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const uploadCover = require('../middlewares/uploadCover');
const { idParamSchema } = require('../validators/commonValidator');
const {
  listBooksQuerySchema,
  createBookSchema,
  updateBookSchema,
} = require('../validators/bookValidator');

const router = Router();

router.get('/', validate({ query: listBooksQuerySchema }), bookController.list);
router.get('/:id', validate({ params: idParamSchema }), bookController.detail);

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ body: createBookSchema }),
  bookController.create
);

router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: updateBookSchema }),
  bookController.update
);

router.post(
  '/:id/cover',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema }),
  uploadCover,
  bookController.uploadCover
);

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema }),
  bookController.remove
);

module.exports = router;

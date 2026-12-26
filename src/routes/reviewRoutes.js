'use strict';

const { Router } = require('express');
const reviewController = require('../controllers/reviewController');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonValidator');
const {
  bookIdParamSchema,
  listReviewsQuerySchema,
  createReviewSchema,
  updateReviewSchema,
} = require('../validators/reviewValidator');

const router = Router();

router.get('/', validate({ query: listReviewsQuerySchema }), reviewController.list);
router.get(
  '/books/:bookId/summary',
  validate({ params: bookIdParamSchema }),
  reviewController.bookSummary
);
router.get('/:id', validate({ params: idParamSchema }), reviewController.detail);

router.post('/', authenticate, validate({ body: createReviewSchema }), reviewController.create);
router.put(
  '/:id',
  authenticate,
  validate({ params: idParamSchema, body: updateReviewSchema }),
  reviewController.update
);
router.delete('/:id', authenticate, validate({ params: idParamSchema }), reviewController.remove);

module.exports = router;

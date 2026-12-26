'use strict';

const { Router } = require('express');
const loanController = require('../controllers/loanController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const { ROLES } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonValidator');
const {
  listLoansQuerySchema,
  createLoanSchema,
  updateLoanSchema,
  returnLoanSchema,
} = require('../validators/loanValidator');

const router = Router();

// Seluruh transaksi peminjaman membutuhkan autentikasi.
router.use(authenticate);

router.get('/', validate({ query: listLoansQuerySchema }), loanController.list);
router.get('/:id', validate({ params: idParamSchema }), loanController.detail);
router.post('/', validate({ body: createLoanSchema }), loanController.create);

router.put(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: updateLoanSchema }),
  loanController.update
);

router.patch(
  '/:id/return',
  authorize(ROLES.ADMIN, ROLES.PUSTAKAWAN),
  validate({ params: idParamSchema, body: returnLoanSchema }),
  loanController.returnBook
);

router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema }),
  loanController.remove
);

module.exports = router;

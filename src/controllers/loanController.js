'use strict';

const loanService = require('../services/loanService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await loanService.listLoans(req.query, req.user);
  return success(res, {
    message: 'Daftar peminjaman berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const loan = await loanService.getLoanById(req.params.id, req.user);
  return success(res, {
    message: 'Detail peminjaman berhasil diambil',
    data: loan,
  });
}

async function create(req, res) {
  const loan = await loanService.createLoan(req.body, req.user);
  return created(res, {
    message: 'Peminjaman buku berhasil dicatat',
    data: loan,
  });
}

async function update(req, res) {
  const loan = await loanService.updateLoan(req.params.id, req.body);
  return success(res, {
    message: 'Data peminjaman berhasil diperbarui',
    data: loan,
  });
}

async function returnBook(req, res) {
  const result = await loanService.returnLoan(req.params.id, req.body);
  return success(res, {
    message: 'Pengembalian buku berhasil diproses',
    data: result,
  });
}

async function remove(req, res) {
  const result = await loanService.deleteLoan(req.params.id);
  return success(res, {
    message: 'Data peminjaman berhasil dihapus',
    data: result,
  });
}

module.exports = { list, detail, create, update, returnBook, remove };

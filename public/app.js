'use strict';

const API_BASE = '/api/v1';

const state = {
  accessToken: sessionStorage.getItem('edulib_access_token') || '',
  refreshToken: sessionStorage.getItem('edulib_refresh_token') || '',
  user: JSON.parse(sessionStorage.getItem('edulib_user') || 'null'),
  page: 1,
  books: [],
  authors: [],
  categories: [],
  coverTargetBookId: null,
  chatHistory: [],
  chatInitialized: false,
};

function isStaff() {
  return ['admin', 'pustakawan'].includes(state.user?.role);
}

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, isError = false) {
  const el = $('toast');
  el.textContent = message;
  el.className = `toast ${isError ? 'toast-err' : 'toast-ok'}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 4500);
}

function appendLog(method, url, status, gatewayHeader, message) {
  const log = $('apiLog');
  const line = document.createElement('div');
  line.className = `log-line ${status >= 400 ? 'log-err' : 'log-ok'}`;
  const time = new Date().toLocaleTimeString('id-ID');
  line.textContent = `[${time}] ${method} ${url} -> ${status} (${gatewayHeader || 'direct'}) ${message || ''}`;
  log.prepend(line);
}

function saveSession(user, tokens) {
  state.user = user || null;
  state.accessToken = tokens?.accessToken || '';
  state.refreshToken = tokens?.refreshToken || '';

  if (state.accessToken) {
    sessionStorage.setItem('edulib_access_token', state.accessToken);
    sessionStorage.setItem('edulib_refresh_token', state.refreshToken);
    sessionStorage.setItem('edulib_user', JSON.stringify(state.user));
  } else {
    sessionStorage.removeItem('edulib_access_token');
    sessionStorage.removeItem('edulib_refresh_token');
    sessionStorage.removeItem('edulib_user');
  }
  renderUserChip();
  renderStaffControls();
  if (state.books.length > 0) loadBooks(state.page);
}

function renderStaffControls() {
  const bar = $('staffBookBar');
  const panel = $('bookEditorPanel');
  if (!bar) return;
  if (isStaff()) {
    bar.classList.remove('hidden');
  } else {
    bar.classList.add('hidden');
    if (panel) panel.classList.add('hidden');
  }
}

function renderUserChip() {
  const chip = $('userChip');
  if (state.user) {
    $('userChipText').textContent = `${state.user.name} (${state.user.role})`;
    chip.classList.remove('hidden');
  } else {
    chip.classList.add('hidden');
  }
}

async function apiFetch(path, { method = 'GET', body = null, auth = false, rawUrl = false } = {}) {
  const url = rawUrl ? path : `${API_BASE}${path}`;
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (auth && state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({ success: false, message: 'Respons bukan JSON' }));
  appendLog(method, url, res.status, res.headers.get('X-Gateway'), payload.message);

  if (!res.ok) {
    const err = new Error(payload.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

async function checkHealth() {
  const badge = $('healthBadge');
  try {
    const [health, gw] = await Promise.all([
      apiFetch('/health'),
      apiFetch('/api/gateway/status', { rawUrl: true }).catch(() => null),
    ]);
    const mode = gw?.data?.mode ? ` · Gateway (${gw.data.mode})` : '';
    badge.textContent = `API Online (${health.data.environment})${mode}`;
    badge.className = 'pill pill-ok';
  } catch {
    badge.textContent = 'API Tidak Terjangkau';
    badge.className = 'pill pill-danger';
  }
}

async function loadCategories() {
  try {
    const res = await apiFetch('/categories?limit=50');
    state.categories = res.data || [];
    const select = $('categoryFilter');
    select.innerHTML = '<option value="">Semua Kategori</option>';
    for (const cat of state.categories) {
      const opt = document.createElement('option');
      opt.value = cat.slug;
      opt.textContent = cat.name;
      select.appendChild(opt);
    }
    renderBookCategoryCheckboxes([]);
  } catch (err) {
    showToast(`Gagal memuat kategori: ${err.message}`, true);
  }
}

async function loadAuthors() {
  try {
    const res = await apiFetch('/authors?limit=100');
    state.authors = res.data || [];
    const sel = $('bookAuthorId');
    if (!sel) return;
    sel.innerHTML = state.authors
      .map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`)
      .join('');
  } catch (err) {
    showToast(`Gagal memuat daftar penulis: ${err.message}`, true);
  }
}

function renderBookCategoryCheckboxes(selectedIds = []) {
  const box = $('bookCategoriesCheckboxes');
  if (!box) return;
  const selectedSet = new Set(selectedIds.map(Number));
  box.innerHTML = state.categories
    .map(
      (cat) => `
      <label>
        <input type="checkbox" name="book_category_ids" value="${cat.id}" ${selectedSet.has(cat.id) ? 'checked' : ''} />
        ${escapeHtml(cat.name)}
      </label>
    `
    )
    .join('');
}

function openBookEditor(book = null) {
  const panel = $('bookEditorPanel');
  $('bookForm').reset();

  if (book) {
    $('bookEditorTitle').textContent = `Edit Buku #${book.id}`;
    $('bookEditId').value = String(book.id);
    $('bookIsbn').value = book.isbn || '';
    $('bookTitle').value = book.title || '';
    $('bookAuthorId').value = String(book.author_id || book.author?.id || '');
    $('bookPublisher').value = book.publisher || '';
    $('bookYear').value = book.published_year || '';
    $('bookShelf').value = book.shelf_location || '';
    $('bookTotalCopies').value = book.total_copies ?? 1;
    $('bookAvailableCopies').value = book.available_copies ?? 1;
    renderBookCategoryCheckboxes((book.categories || []).map((c) => c.id));
  } else {
    $('bookEditorTitle').textContent = 'Tambah Buku Baru';
    $('bookEditId').value = '';
    $('bookTotalCopies').value = 3;
    $('bookAvailableCopies').value = 3;
    renderBookCategoryCheckboxes([]);
  }

  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeBookEditor() {
  $('bookEditorPanel').classList.add('hidden');
  $('bookForm').reset();
  $('bookEditId').value = '';
}

async function saveBookForm(e) {
  e.preventDefault();
  if (!isStaff()) {
    showToast('Hanya Admin atau Pustakawan yang dapat mengelola buku.', true);
    return;
  }

  const editId = $('bookEditId').value.trim();
  const checkedCats = [...document.querySelectorAll('input[name="book_category_ids"]:checked')].map(
    (el) => Number(el.value)
  );

  const payload = {
    isbn: $('bookIsbn').value.trim(),
    title: $('bookTitle').value.trim(),
    author_id: Number($('bookAuthorId').value),
    publisher: $('bookPublisher').value.trim() || null,
    published_year: $('bookYear').value ? Number($('bookYear').value) : null,
    shelf_location: $('bookShelf').value.trim() || null,
    total_copies: Number($('bookTotalCopies').value),
    available_copies: Number($('bookAvailableCopies').value),
    category_ids: checkedCats,
  };

  try {
    if (editId) {
      await apiFetch(`/books/${editId}`, { method: 'PUT', auth: true, body: payload });
      showToast(`Buku #${editId} berhasil diperbarui!`);
    } else {
      const res = await apiFetch('/books', { method: 'POST', auth: true, body: payload });
      showToast(`Buku "${res.data.title}" berhasil ditambahkan!`);
    }
    closeBookEditor();
    await loadBooks(editId ? state.page : 1);
  } catch (err) {
    const detail = err.payload?.errors?.map((x) => x.message).join('; ');
    showToast(detail ? `${err.message}: ${detail}` : err.message, true);
  }
}

async function deleteBook(bookId) {
  const target = state.books.find((b) => b.id === Number(bookId));
  const title = target ? `"${target.title}"` : `#${bookId}`;
  if (!window.confirm(`Yakin ingin menghapus buku ${title}?`)) return;

  try {
    await apiFetch(`/books/${bookId}`, { method: 'DELETE', auth: true });
    showToast(`Buku ${title} berhasil dihapus.`);
    await loadBooks(state.page);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function uploadBookCoverFile(bookId, file) {
  if (!file) return;
  const formData = new FormData();
  formData.append('cover', file);

  const url = `${API_BASE}/books/${bookId}/cover`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${state.accessToken}` },
      body: formData,
    });
    const payload = await res.json().catch(() => ({ success: false, message: 'Respons bukan JSON' }));
    appendLog('POST', url, res.status, res.headers.get('X-Gateway'), payload.message);
    if (!res.ok) throw new Error(payload.message || `HTTP ${res.status}`);

    showToast(`Cover buku #${bookId} berhasil diunggah ke Supabase Storage!`);
    await loadBooks(state.page);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function loadBooks(page = 1) {
  state.page = page;
  const params = new URLSearchParams({ page: String(page), limit: '6' });
  const q = $('searchQuery').value.trim();
  const cat = $('categoryFilter').value;
  if (q) params.set('q', q);
  if (cat) params.set('category', cat);
  if ($('availableOnly').checked) params.set('available', 'true');

  try {
    const res = await apiFetch(`/books?${params.toString()}`);
    state.books = res.data;
    renderBooks(res.data, res.meta);
    populateReviewBookSelect(res.data);
  } catch (err) {
    $('booksGrid').innerHTML = `<div class="card">Gagal memuat katalog: ${escapeHtml(err.message)}</div>`;
  }
}

function renderBooks(books, meta) {
  const grid = $('booksGrid');
  if (!books.length) {
    grid.innerHTML = '<div class="card">Tidak ada buku yang cocok dengan pencarian Anda.</div>';
    $('booksPagination').innerHTML = '';
    return;
  }

  const staffMode = isStaff();
  grid.innerHTML = books
    .map((book) => {
      const cats = (book.categories || [])
        .map((c) => `<span class="pill pill-info">${escapeHtml(c.name)}</span>`)
        .join('');
      const availClass = book.available_copies > 0 ? 'pill-ok' : 'pill-danger';
      const coverImg = book.cover_url
        ? `<img src="${escapeHtml(book.cover_url)}" alt="Cover ${escapeHtml(book.title)}" class="book-cover-thumb" />`
        : '';
      const staffBtns = staffMode
        ? `
          <div class="tag-row staff-actions">
            <button class="btn btn-outline btn-xs" data-edit-book="${book.id}">Edit</button>
            <button class="btn btn-outline btn-xs" data-cover-book="${book.id}">Upload Cover</button>
            <button class="btn btn-danger btn-xs" data-delete-book="${book.id}">Hapus</button>
          </div>
        `
        : '';
      return `
        <article class="card book-card">
          <div>
            ${coverImg}
            <h3 class="book-title">${escapeHtml(book.title)}</h3>
            <p class="book-meta">Penulis: <strong>${escapeHtml(book.author?.name || '-')}</strong></p>
            <p class="book-meta">ISBN: ${escapeHtml(book.isbn)} · Tahun: ${escapeHtml(book.published_year || '-')}</p>
            <p class="book-meta">Rak: ${escapeHtml(book.shelf_location || '-')}</p>
            <div class="tag-row">
              <span class="pill ${availClass}">Stok: ${book.available_copies}/${book.total_copies}</span>
              ${cats}
            </div>
          </div>
          <div>
            <div class="tag-row">
              <button class="btn btn-primary btn-xs" data-borrow="${book.id}" ${book.available_copies <= 0 ? 'disabled' : ''}>
                Pinjam Buku
              </button>
              <button class="btn btn-outline btn-xs" data-summary="${book.id}">
                Ringkasan Rating
              </button>
            </div>
            ${staffBtns}
          </div>
        </article>
      `;
    })
    .join('');

  const pag = $('booksPagination');
  pag.innerHTML = `
    <button class="btn btn-outline btn-xs" id="prevPage" ${meta.hasPrevPage ? '' : 'disabled'}>← Sebelumnya</button>
    <span class="muted">Halaman ${meta.page} / ${Math.max(1, meta.totalPages)} (Total ${meta.total} buku)</span>
    <button class="btn btn-outline btn-xs" id="nextPage" ${meta.hasNextPage ? '' : 'disabled'}>Berikutnya →</button>
  `;
  $('prevPage').onclick = () => loadBooks(meta.page - 1);
  $('nextPage').onclick = () => loadBooks(meta.page + 1);
}

function populateReviewBookSelect(books) {
  const sel = $('reviewBookSelect');
  sel.innerHTML = books
    .map((b) => `<option value="${b.id}">${escapeHtml(b.title)} (${escapeHtml(b.isbn)})</option>`)
    .join('');
}

async function borrowBook(bookId) {
  if (!state.accessToken) {
    showToast('Silakan login terlebih dahulu di tab Login / Registrasi.', true);
    switchTab('auth');
    return;
  }
  try {
    const res = await apiFetch('/loans', {
      method: 'POST',
      auth: true,
      body: { book_id: Number(bookId), notes: 'Diajukan dari Portal Web EduLib' },
    });
    showToast(`Berhasil meminjam! Jatuh tempo: ${res.data.due_date}`);
    loadBooks(state.page);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function showBookSummary(bookId) {
  try {
    const res = await apiFetch(`/reviews/books/${bookId}/summary`);
    const s = res.data;
    const avg = s.average_rating === null ? 'Belum ada ulasan' : `${s.average_rating} / 5 (${s.total_reviews} ulasan)`;
    showToast(`Rating "${s.book.title}": ${avg}`);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function loadLoans() {
  const container = $('loansContainer');
  if (!state.accessToken) {
    container.innerHTML = '<div style="padding:16px">Silakan login untuk melihat daftar peminjaman.</div>';
    return;
  }
  try {
    const res = await apiFetch('/loans?limit=25', { auth: true });
    if (!res.data.length) {
      container.innerHTML = '<div style="padding:16px">Belum ada transaksi peminjaman.</div>';
      return;
    }
    const isStaff = ['admin', 'pustakawan'].includes(state.user?.role);
    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Peminjam</th>
            <th>Buku</th>
            <th>Pinjam / Jatuh Tempo</th>
            <th>Status</th>
            <th>Denda</th>
            ${isStaff ? '<th>Aksi</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${res.data
            .map((loan) => {
              const badge =
                loan.status === 'dikembalikan'
                  ? 'pill-ok'
                  : loan.status === 'terlambat'
                  ? 'pill-danger'
                  : 'pill-warn';
              return `
                <tr>
                  <td>#${loan.id}</td>
                  <td>${escapeHtml(loan.user?.name || loan.user_id)}</td>
                  <td>${escapeHtml(loan.book?.title || loan.book_id)}</td>
                  <td>${escapeHtml(loan.loan_date)} → ${escapeHtml(loan.due_date)}</td>
                  <td><span class="pill ${badge}">${escapeHtml(loan.status)}</span></td>
                  <td>Rp${Number(loan.fine_amount || loan.estimated_fine || 0).toLocaleString('id-ID')}</td>
                  ${
                    isStaff
                      ? `<td>${
                          loan.status !== 'dikembalikan'
                            ? `<button class="btn btn-primary btn-xs" data-return="${loan.id}">Kembalikan</button>`
                            : '—'
                        }</td>`
                      : ''
                  }
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    container.innerHTML = `<div style="padding:16px">Gagal memuat peminjaman: ${escapeHtml(err.message)}</div>`;
  }
}

async function returnLoan(loanId) {
  try {
    const res = await apiFetch(`/loans/${loanId}/return`, {
      method: 'PATCH',
      auth: true,
      body: { notes: 'Dikembalikan via Portal Web EduLib' },
    });
    const fine = res.data.fine.fine_amount;
    showToast(`Pengembalian #${loanId} selesai. Denda: Rp${fine.toLocaleString('id-ID')}`);
    loadLoans();
    loadBooks(state.page);
  } catch (err) {
    showToast(err.message, true);
  }
}

async function loadReviews() {
  const container = $('reviewsList');
  try {
    const res = await apiFetch('/reviews?limit=15');
    if (!res.data.length) {
      container.innerHTML = '<p class="muted">Belum ada ulasan buku.</p>';
      return;
    }
    container.innerHTML = res.data
      .map(
        (r) => `
        <div class="review-item">
          <strong>${escapeHtml(r.book?.title || `Buku #${r.book_id}`)}</strong>
          <span class="pill pill-warn">★ ${r.rating}/5</span>
          <p class="book-meta">oleh ${escapeHtml(r.user?.name || 'Anggota')}</p>
          <p style="margin:6px 0 0">${escapeHtml(r.comment || '(Tanpa komentar)')}</p>
        </div>
      `
      )
      .join('');
  } catch (err) {
    container.innerHTML = `<p class="muted">Gagal memuat ulasan: ${escapeHtml(err.message)}</p>`;
  }
}

function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === tabName);
  });
  document.querySelectorAll('.panel').forEach((p) => {
    p.classList.toggle('active', p.id === `tab-${tabName}`);
  });
  if (tabName === 'loans') loadLoans();
  if (tabName === 'reviews') loadReviews();
  if (tabName === 'chat' && !state.chatInitialized) loadChatStatus();
}

function formatBotText(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function appendChatMessage(role, content, { books = [], metaLabel = '' } = {}) {
  const box = $('chatMessages');
  const wrap = document.createElement('div');
  wrap.className = `chat-msg ${role}`;

  const label = role === 'user' ? 'Anda' : metaLabel || 'EduBot AI';
  let html = `<div class="chat-meta">${escapeHtml(label)}</div>`;
  html += `<div class="chat-bubble">${role === 'assistant' ? formatBotText(content) : escapeHtml(content)}</div>`;

  if (role === 'assistant' && books.length > 0) {
    html += `<div class="chat-recs">${books
      .map((b) => {
        const cats = (b.categories || [])
          .map((c) => `<span class="pill pill-info">${escapeHtml(c.name)}</span>`)
          .join('');
        const stockClass = b.available_copies > 0 ? 'pill-ok' : 'pill-danger';
        const rating = b.average_rating !== null ? `★ ${b.average_rating}/5` : 'Baru';
        return `
          <div class="chat-book-card">
            <div>
              <h4>${escapeHtml(b.title)}</h4>
              <p class="book-meta">${escapeHtml(b.author?.name || '-')} · ${escapeHtml(b.published_year || '-')}</p>
              <p class="book-meta">Rak: ${escapeHtml(b.shelf_location || '-')} · ${rating}</p>
              <div class="tag-row">
                <span class="pill ${stockClass}">Stok: ${b.available_copies}/${b.total_copies}</span>
                ${cats}
              </div>
            </div>
            <div class="tag-row">
              <button type="button" class="btn btn-primary btn-xs" data-chat-borrow="${b.id}" ${b.available_copies <= 0 ? 'disabled' : ''}>
                Pinjam Buku
              </button>
            </div>
          </div>
        `;
      })
      .join('')}</div>`;
  }

  wrap.innerHTML = html;
  box.appendChild(wrap);
  box.scrollTop = box.scrollHeight;
  return wrap;
}

function resetChat() {
  state.chatHistory = [];
  $('chatMessages').innerHTML = '';
  appendChatMessage(
    'assistant',
    'Halo! Saya **EduBot**, asisten pustakawan AI EduLib. Ceritakan topik, mata kuliah, atau jenis buku yang sedang Anda cari — saya akan langsung mengecek database katalog dan menyarankan buku terbaik untuk Anda!'
  );
}

async function loadChatStatus() {
  const badge = $('chatModeBadge');
  try {
    const res = await apiFetch('/chat/status');
    const info = res.data;
    const modeLabel =
      info.mode === 'gemini'
        ? `AI Gemini (${info.catalog_stats.total_books} buku)`
        : info.mode === 'openai'
        ? `AI OpenAI (${info.catalog_stats.total_books} buku)`
        : `Smart Katalog AI (${info.catalog_stats.total_books} buku)`;
    badge.textContent = modeLabel;
    badge.className = 'pill pill-ok';

    const sugBox = $('chatSuggestions');
    sugBox.innerHTML = (info.suggestions || [])
      .map(
        (text) =>
          `<button type="button" class="suggestion-chip" data-suggestion="${escapeHtml(text)}">${escapeHtml(text)}</button>`
      )
      .join('');

    if (!state.chatInitialized) {
      state.chatInitialized = true;
      resetChat();
    }
  } catch (err) {
    badge.textContent = 'EduBot Offline';
    badge.className = 'pill pill-danger';
    if (!state.chatInitialized) {
      state.chatInitialized = true;
      resetChat();
    }
  }
}

async function sendChatMessage(rawText) {
  const message = String(rawText || '').trim();
  if (message.length < 2) return;

  const input = $('chatInput');
  const sendBtn = $('btnSendChat');
  input.value = '';
  input.disabled = true;
  sendBtn.disabled = true;

  appendChatMessage('user', message);

  const typingNode = document.createElement('div');
  typingNode.className = 'chat-msg assistant';
  typingNode.innerHTML =
    '<div class="chat-bubble chat-typing">EduBot sedang menganalisis database buku EduLib...</div>';
  $('chatMessages').appendChild(typingNode);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;

  try {
    const res = await apiFetch('/chat', {
      method: 'POST',
      body: {
        message,
        history: state.chatHistory.slice(-6),
        available_only: $('chatAvailableOnly').checked,
        limit: 3,
      },
    });

    typingNode.remove();
    const data = res.data;
    const modeTag =
      data.mode === 'gemini'
        ? 'EduBot · Gemini AI'
        : data.mode === 'openai'
        ? 'EduBot · OpenAI'
        : 'EduBot · Smart Katalog AI';

    appendChatMessage('assistant', data.reply, {
      books: data.recommended_books || [],
      metaLabel: `${modeTag} (cek ${data.catalog_checked} buku)`,
    });

    state.chatHistory.push({ role: 'user', content: message });
    state.chatHistory.push({ role: 'assistant', content: data.reply });
    if (state.chatHistory.length > 8) {
      state.chatHistory = state.chatHistory.slice(-8);
    }
  } catch (err) {
    typingNode.remove();
    appendChatMessage('assistant', `Maaf, terjadi kendala saat memproses permintaan: ${err.message}`);
    showToast(err.message, true);
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

function bindEvents() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    loadBooks(1);
  });

  $('booksGrid').addEventListener('click', (e) => {
    const borrowId = e.target.dataset.borrow;
    const summaryId = e.target.dataset.summary;
    const editId = e.target.dataset.editBook;
    const coverId = e.target.dataset.coverBook;
    const deleteId = e.target.dataset.deleteBook;

    if (borrowId) borrowBook(borrowId);
    if (summaryId) showBookSummary(summaryId);
    if (editId) {
      const book = state.books.find((b) => b.id === Number(editId));
      if (book) openBookEditor(book);
    }
    if (coverId) {
      state.coverTargetBookId = Number(coverId);
      const input = $('coverFileInput');
      input.value = '';
      input.click();
    }
    if (deleteId) deleteBook(deleteId);
  });

  $('btnOpenAddBook').addEventListener('click', () => openBookEditor(null));
  $('btnCloseBookEditor').addEventListener('click', closeBookEditor);
  $('btnCancelBook').addEventListener('click', closeBookEditor);
  $('bookForm').addEventListener('submit', saveBookForm);
  $('coverFileInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file && state.coverTargetBookId) {
      uploadBookCoverFile(state.coverTargetBookId, file);
    }
  });

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage($('chatInput').value);
  });

  $('chatSuggestions').addEventListener('click', (e) => {
    const promptText = e.target.dataset.suggestion;
    if (promptText) sendChatMessage(promptText);
  });

  $('chatMessages').addEventListener('click', (e) => {
    const borrowId = e.target.dataset.chatBorrow;
    if (borrowId) borrowBook(borrowId);
  });

  $('btnResetChat').addEventListener('click', resetChat);

  $('loansContainer').addEventListener('click', (e) => {
    const returnId = e.target.dataset.return;
    if (returnId) returnLoan(returnId);
  });

  $('btnReloadLoans').addEventListener('click', loadLoans);
  $('btnReloadReviews').addEventListener('click', loadReviews);
  $('btnClearLog').addEventListener('click', () => {
    $('apiLog').innerHTML = '';
  });

  const DEMO_ACCOUNTS = {
    admin: ['admin@edulib.ac.id', 'Admin123!'],
    pustakawan: ['pustakawan@edulib.ac.id', 'Pustakawan123!'],
    anggota: ['anggota@edulib.ac.id', 'Anggota123!'],
  };

  document.querySelectorAll('[data-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [email, password] = DEMO_ACCOUNTS[btn.dataset.demo];
      $('loginEmail').value = email;
      $('loginPassword').value = password;
    });
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email: $('loginEmail').value, password: $('loginPassword').value },
      });
      saveSession(res.data.user, res.data.tokens);
      showToast(`Selamat datang, ${res.data.user.name} (${res.data.user.role})!`);
      switchTab('catalog');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: {
          name: $('regName').value,
          email: $('regEmail').value,
          password: $('regPassword').value,
        },
      });
      saveSession(res.data.user, res.data.tokens);
      showToast('Registrasi berhasil! Anda otomatis masuk sebagai anggota.');
      $('registerForm').reset();
      switchTab('catalog');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('reviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.accessToken) {
      showToast('Login terlebih dahulu untuk menulis ulasan.', true);
      switchTab('auth');
      return;
    }
    try {
      const res = await apiFetch('/reviews', {
        method: 'POST',
        auth: true,
        body: {
          book_id: Number($('reviewBookSelect').value),
          rating: Number($('reviewRating').value),
          comment: $('reviewComment').value,
        },
      });
      showToast(`Ulasan terkirim! Rata-rata rating buku kini: ${res.data.rating_summary.average_rating}/5`);
      $('reviewComment').value = '';
      loadReviews();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnRefreshToken').addEventListener('click', async () => {
    try {
      const res = await apiFetch('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: state.refreshToken },
      });
      saveSession(res.data.user, res.data.tokens);
      showToast('Access & Refresh token berhasil dirotasi!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnLogout').addEventListener('click', async () => {
    try {
      if (state.refreshToken) {
        await apiFetch('/auth/logout', {
          method: 'POST',
          body: { refreshToken: state.refreshToken },
        });
      }
    } catch {
      // tetap bersihkan sesi lokal
    } finally {
      saveSession(null, null);
      showToast('Logout berhasil, refresh token telah dicabut.');
      switchTab('catalog');
    }
  });
}

(async function init() {
  renderUserChip();
  renderStaffControls();
  bindEvents();
  await checkHealth();
  await Promise.all([loadCategories(), loadAuthors(), loadBooks(1), loadReviews()]);
})();

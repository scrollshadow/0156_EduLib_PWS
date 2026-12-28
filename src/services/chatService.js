'use strict';

const chatRepository = require('../repositories/chatRepository');
const aiClient = require('../utils/aiClient');

const DEFAULT_SUGGESTIONS = [
  'Rekomendasi buku belajar database dan SQL untuk pemula',
  'Buku pemrograman atau clean code yang stoknya tersedia',
  'Saya butuh buku matematika diskrit untuk kuliah',
  'Saran bacaan santai atau novel pendidikan yang inspiratif',
  'Buku dengan rating tertinggi di perpustakaan saat ini',
];

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'atau', 'ini', 'itu',
  'saya', 'aku', 'mau', 'ingin', 'butuh', 'cari', 'carikan', 'minta', 'tolong', 'dong',
  'saran', 'rekomendasi', 'rekomendasikan', 'buku', 'bacaan', 'menarik', 'bagus', 'dong',
  'ada', 'tidak', 'nggak', 'gak', 'apa', 'saja', 'ya', 'bisa', 'tentang', 'soal', 'buat',
  'please', 'recommend', 'book', 'books', 'about', 'for', 'the', 'and', 'with', 'find',
]);

// Peta sinonim & topik populer mahasiswa Indonesia -> kata kunci katalog
const TOPIC_SYNONYMS = [
  {
    triggers: ['coding', 'ngoding', 'koding', 'program', 'pemrograman', 'algoritma', 'pascal', 'c++', 'developer', 'programmer', 'dasar'],
    expansions: ['algoritma', 'pemrograman', 'ilmu komputer', 'clean code', 'rinaldi'],
  },
  {
    triggers: ['database', 'basis data', 'sql', 'postgres', 'postgresql', 'mysql', 'backend', 'data', 'server', 'terdistribusi', 'sistem'],
    expansions: ['database', 'sql', 'basis data', 'data-intensive', 'abdul kadir', 'kleppmann'],
  },
  {
    triggers: ['clean', 'rapi', 'arsitektur', 'rpl', 'rekayasa', 'software', 'agile', 'solid', 'devops', 'praktik', 'engineering'],
    expansions: ['clean code', 'rekayasa perangkat lunak', 'agile', 'robert', 'kleppmann'],
  },
  {
    triggers: ['matematika', 'math', 'diskrit', 'hitung', 'logika', 'sains', 'teori', 'graf', 'semester'],
    expansions: ['matematika', 'diskrit', 'matematika & sains', 'rinaldi'],
  },
  {
    triggers: ['novel', 'cerita', 'fiksi', 'santai', 'hiburan', 'motivasi', 'inspiratif', 'sastra', 'pelangi', 'sekolah', 'pendidikan'],
    expansions: ['sastra pendidikan', 'laskar pelangi', 'andrea hirata'],
  },
];

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

function detectIntents(text) {
  const lower = String(text || '').toLowerCase();
  return {
    isGreeting: /^(halo|hai|hello|hi|selamat\s+(pagi|siang|sore|malam)|p|permisi)\b/.test(lower.trim()),
    wantsAvailable: /\b(tersedia|ready|bisa dipinjam|ada stok|stok ada)\b/.test(lower),
    wantsTopRated: /\b(rating|terbaik|populer|favorit|terlaris|paling bagus|top)\b/.test(lower),
    wantsNewest: /\b(terbaru|baru|paling baru|mutakhir|modern)\b/.test(lower),
    wantsBeginner: /\b(pemula|dasar|awal|beginner|basic|mudah)\b/.test(lower),
  };
}

function buildSearchText(book) {
  const authorName = book.author?.name || '';
  const authorBio = book.author?.biography || '';
  const catNames = (book.categories || []).map((c) => `${c.name} ${c.slug} ${c.description || ''}`).join(' ');
  return {
    title: String(book.title || '').toLowerCase(),
    author: `${authorName} ${authorBio}`.toLowerCase(),
    categories: catNames.toLowerCase(),
    meta: `${book.isbn || ''} ${book.publisher || ''} ${book.published_year || ''}`.toLowerCase(),
  };
}

function rankCatalogBooks(books, message, history = []) {
  const recentUserContext = history
    .filter((h) => h.role === 'user')
    .slice(-2)
    .map((h) => h.content)
    .join(' ');
  const combinedQuery = `${message} ${recentUserContext}`.trim();
  const lowerQuery = combinedQuery.toLowerCase();
  const tokens = tokenize(combinedQuery);
  const intents = detectIntents(message);

  // Perluas kata kunci memakai sinonim topik
  const expandedTerms = new Set(tokens);
  const matchedTopics = [];
  for (const group of TOPIC_SYNONYMS) {
    if (group.triggers.some((t) => lowerQuery.includes(t))) {
      matchedTopics.push(group.triggers[0]);
      group.expansions.forEach((e) => expandedTerms.add(e));
    }
  }

  let candidates = books;
  if (intents.wantsAvailable) {
    const avail = books.filter((b) => b.available_copies > 0);
    if (avail.length > 0) candidates = avail;
  }

  const scored = candidates.map((book) => {
    const fields = buildSearchText(book);
    let score = 0;
    const reasons = [];

    for (const term of expandedTerms) {
      if (fields.title.includes(term)) {
        score += 6;
        reasons.push(`judul cocok dengan "${term}"`);
      } else if (fields.categories.includes(term)) {
        score += 4;
        reasons.push(`masuk kategori relevan`);
      } else if (fields.author.includes(term)) {
        score += 4;
        reasons.push(`ditulis oleh ${book.author?.name}`);
      } else if (fields.meta.includes(term)) {
        score += 2;
      }
    }

    if (intents.wantsTopRated && book.average_rating) {
      score += book.average_rating * 2.5 + Math.min(book.reviews_count || 0, 5);
      reasons.push(`rating tinggi ${book.average_rating}/5`);
    } else if (book.average_rating) {
      score += book.average_rating * 0.4;
    }

    if (intents.wantsNewest && book.published_year) {
      score += (book.published_year - 2000) * 0.25;
      reasons.push(`terbitan ${book.published_year}`);
    }

    if (book.available_copies > 0) {
      score += 1;
    }

    return {
      book,
      score,
      hasDirectMatch: score >= 3.5 || intents.wantsTopRated || intents.wantsNewest,
      reasons: [...new Set(reasons)].slice(0, 2),
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ratingDiff = (b.book.average_rating || 0) - (a.book.average_rating || 0);
    if (ratingDiff !== 0) return ratingDiff;
    return (b.book.available_copies || 0) - (a.book.available_copies || 0);
  });

  return { scored, intents, matchedTopics };
}

function buildSystemPrompt(books, limit) {
  const compactCatalog = books.map((b) => ({
    id: b.id,
    title: b.title,
    isbn: b.isbn,
    author: b.author?.name || '-',
    categories: (b.categories || []).map((c) => c.name),
    publisher: b.publisher,
    published_year: b.published_year,
    available_copies: b.available_copies,
    total_copies: b.total_copies,
    shelf_location: b.shelf_location,
    average_rating: b.average_rating,
    reviews_count: b.reviews_count,
  }));

  return [
    'Anda adalah EduBot, asisten pustakawan AI ramah untuk perpustakaan pendidikan EduLib.',
    'Jawab selalu dalam bahasa Indonesia yang natural, ringkas, dan membantu.',
    `Rekomendasikan maksimal ${limit} buku yang HANYA berasal dari daftar katalog database di bawah ini. DILARANG mengarang judul buku yang tidak ada di daftar.`,
    'Jelaskan secara singkat mengapa tiap buku cocok dengan permintaan pengguna, sebutkan penulis, ketersediaan stok (available_copies/total_copies), lokasi rak, dan rating jika ada.',
    'Jika tidak ada buku yang persis cocok, sampaikan dengan jujur lalu sarankan buku terdekat yang tersedia di katalog EduLib.',
    'WAJIB balas dalam format JSON valid persis seperti ini:',
    '{"reply":"<jawaban bahasa Indonesia>","book_ids":[1,2]}',
    '',
    'KATALOG DATABASE EDULIB SAAT INI (LIVE):',
    JSON.stringify(compactCatalog),
  ].join('\n');
}

function formatLocalReply({ message, picked, intents, totalCatalog }) {
  if (picked.length === 0) {
    return 'Saat ini belum ada buku yang tersedia di database EduLib. Silakan coba lagi nanti atau hubungi pustakawan.';
  }

  const lines = [];
  if (intents.isGreeting && !picked[0].hasDirectMatch) {
    lines.push(
      `Halo! Saya **EduBot**, asisten pustakawan EduLib. Saat ini ada ${totalCatalog} koleksi buku di database. Berikut beberapa buku pilihan yang menarik untuk Anda baca:`
    );
  } else if (picked.some((p) => p.hasDirectMatch)) {
    lines.push(`Berdasarkan permintaan Anda ("${message}"), berikut rekomendasi terbaik dari katalog EduLib:`);
  } else {
    lines.push(
      `Belum ada buku yang persis membahas "${message}", namun berikut koleksi terbaik di perpustakaan EduLib yang mungkin tetap menarik untuk Anda:`
    );
  }

  picked.forEach((entry, idx) => {
    const b = entry.book;
    const cats = (b.categories || []).map((c) => c.name).join(', ') || 'Umum';
    const ratingText =
      b.average_rating !== null ? `★ ${b.average_rating}/5 (${b.reviews_count} ulasan)` : 'Belum diulas';
    const stockText =
      b.available_copies > 0
        ? `Tersedia (${b.available_copies}/${b.total_copies}, Rak ${b.shelf_location || '-'})`
        : 'Sedang dipinjam habis (0 tersedia)';

    lines.push(
      `${idx + 1}. **${b.title}** — oleh ${b.author?.name || '-'} (${b.published_year || '-'})\n   Kategori: ${cats} · ${ratingText} · ${stockText}`
    );
  });

  lines.push('Klik tombol **Pinjam Buku** pada kartu rekomendasi di bawah jika ingin langsung meminjamnya!');
  return lines.join('\n\n');
}

function serializeBook(book) {
  return {
    id: book.id,
    isbn: book.isbn,
    title: book.title,
    publisher: book.publisher,
    published_year: book.published_year,
    total_copies: book.total_copies,
    available_copies: book.available_copies,
    shelf_location: book.shelf_location,
    cover_url: book.cover_url,
    author: book.author ? { id: book.author.id, name: book.author.name } : null,
    categories: (book.categories || []).map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    average_rating: book.average_rating,
    reviews_count: book.reviews_count,
  };
}

async function getChatStatus() {
  const provider = aiClient.getActiveProvider();
  const { books, categories } = await chatRepository.getCatalogForAI({ maxBooks: 200 });
  const availableBooks = books.filter((b) => b.available_copies > 0).length;

  return {
    assistant: 'EduBot',
    mode: provider.mode,
    model: provider.model,
    llm_enabled: provider.llmEnabled,
    catalog_stats: {
      total_books: books.length,
      available_books: availableBooks,
      categories_count: categories.length,
    },
    suggestions: DEFAULT_SUGGESTIONS,
  };
}

async function recommendBooks({ message, history = [], available_only = false, limit = 3 }) {
  const { books } = await chatRepository.getCatalogForAI({ availableOnly: available_only });
  const bookMap = new Map(books.map((b) => [b.id, b]));

  if (books.length === 0) {
    return {
      assistant: 'EduBot',
      mode: aiClient.getActiveProvider().mode,
      fallback_used: false,
      reply: available_only
        ? 'Maaf, saat ini semua buku di katalog sedang habis dipinjam. Coba matikan filter "Hanya stok tersedia" untuk melihat koleksi lainnya.'
        : 'Katalog perpustakaan EduLib masih kosong. Pustakawan dapat menambahkan buku terlebih dahulu.',
      recommended_books: [],
      catalog_checked: 0,
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }

  const { scored, intents } = rankCatalogBooks(books, message, history);
  const localPicked = scored.slice(0, limit);

  const provider = aiClient.getActiveProvider();
  let fallbackUsed = false;

  if (provider.llmEnabled) {
    try {
      const systemPrompt = buildSystemPrompt(books, limit);
      const aiResult = await aiClient.generateBookAdvice({
        systemPrompt,
        history,
        userMessage: message,
      });

      if (aiResult && aiResult.reply) {
        // Validasi anti-halusinasi: hanya terima ID buku yang benar-benar ada di database.
        let verifiedBooks = [...new Set(aiResult.bookIds)]
          .map((id) => bookMap.get(id))
          .filter(Boolean)
          .slice(0, limit);

        if (verifiedBooks.length === 0) {
          verifiedBooks = localPicked.filter((p) => p.hasDirectMatch).map((p) => p.book);
        }

        return {
          assistant: 'EduBot',
          mode: aiResult.mode,
          model: aiResult.model,
          fallback_used: false,
          reply: aiResult.reply,
          recommended_books: verifiedBooks.map(serializeBook),
          catalog_checked: books.length,
          suggestions: DEFAULT_SUGGESTIONS,
        };
      }
    } catch (err) {
      fallbackUsed = true;
      console.warn('[EduBot] Gagal memanggil LLM eksternal, beralih ke smart-local:', err.message);
    }
  }

  const reply = formatLocalReply({
    message,
    picked: localPicked,
    intents,
    totalCatalog: books.length,
  });

  return {
    assistant: 'EduBot',
    mode: 'smart-local',
    model: 'edulib-catalog-ranker-v1',
    fallback_used: fallbackUsed,
    reply,
    recommended_books: localPicked.map((p) => serializeBook(p.book)),
    catalog_checked: books.length,
    suggestions: DEFAULT_SUGGESTIONS,
  };
}

module.exports = {
  DEFAULT_SUGGESTIONS,
  rankCatalogBooks,
  getChatStatus,
  recommendBooks,
};

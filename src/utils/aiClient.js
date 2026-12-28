'use strict';

const env = require('../config/env');

function getConfig() {
  const geminiApiKey = (process.env.GEMINI_API_KEY ?? env.ai.geminiApiKey ?? '').trim();
  const openaiApiKey = (process.env.OPENAI_API_KEY ?? env.ai.openaiApiKey ?? '').trim();
  return {
    geminiApiKey,
    geminiModel: process.env.GEMINI_MODEL || env.ai.geminiModel,
    openaiApiKey,
    openaiModel: process.env.OPENAI_MODEL || env.ai.openaiModel,
    openaiBaseUrl: (process.env.OPENAI_BASE_URL || env.ai.openaiBaseUrl).replace(/\/+$/, ''),
    timeoutMs: env.ai.timeoutMs,
  };
}

function getActiveProvider() {
  const cfg = getConfig();
  if (cfg.geminiApiKey) return { mode: 'gemini', model: cfg.geminiModel, llmEnabled: true };
  if (cfg.openaiApiKey) return { mode: 'openai', model: cfg.openaiModel, llmEnabled: true };
  return { mode: 'smart-local', model: 'edulib-catalog-ranker-v1', llmEnabled: false };
}

function parseJsonReply(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed.reply === 'string') {
      const bookIds = Array.isArray(parsed.book_ids)
        ? parsed.book_ids.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
        : [];
      return { reply: parsed.reply.trim(), bookIds };
    }
  } catch {
    // Jika model mengembalikan teks biasa, gunakan teks tersebut langsung.
  }

  return { reply: cleaned, bookIds: [] };
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini({ systemPrompt, history = [], userMessage }) {
  const cfg = getConfig();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cfg.geminiModel
  )}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;

  const contents = [
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 700,
          responseMimeType: 'application/json',
        },
      }),
    },
    cfg.timeoutMs
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text.trim()) {
    throw new Error('Gemini API mengembalikan respons kosong');
  }

  return parseJsonReply(text);
}

async function callOpenAI({ systemPrompt, history = [], userMessage }) {
  const cfg = getConfig();
  const url = `${cfg.openaiBaseUrl}/chat/completions`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      content: item.content,
    })),
    { role: 'user', content: userMessage },
  ];

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: cfg.openaiModel,
        temperature: 0.4,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages,
      }),
    },
    cfg.timeoutMs
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text.trim()) {
    throw new Error('OpenAI API mengembalikan respons kosong');
  }

  return parseJsonReply(text);
}

async function generateBookAdvice({ systemPrompt, history, userMessage }) {
  const provider = getActiveProvider();
  if (provider.mode === 'gemini') {
    const result = await callGemini({ systemPrompt, history, userMessage });
    return { ...result, mode: 'gemini', model: provider.model };
  }
  if (provider.mode === 'openai') {
    const result = await callOpenAI({ systemPrompt, history, userMessage });
    return { ...result, mode: 'openai', model: provider.model };
  }
  return null;
}

module.exports = {
  getActiveProvider,
  parseJsonReply,
  generateBookAdvice,
};

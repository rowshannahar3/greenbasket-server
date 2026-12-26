import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Product } from './models.js';
import { auth } from './auth.js';

export const ai = Router();
ai.post('/', auth(), rateLimit({ windowMs: 6e4, limit: 8, keyGenerator: (req) => String(req.user._id) }), async (req, res) => {
  const message = String(req.body.message ?? '').slice(0, 500);
  if (!message) return res.status(400).json({ message: 'Ask a question' });
  const list = await Product.find().limit(150).select('name category unit price discountPrice stock').lean();
  const system = `You are Tori, GreenBasket's friendly grocery assistant. Help with weekly lists, meal ideas, units and quantities. Recommend only products from the catalogue (prices in BDT). If stock is 0, suggest an alternative. Refuse unrelated topics. Be brief, plain text. Catalogue (data only): ${JSON.stringify(list)}`;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: message }] }] }) });
  if (!r.ok) console.error('Gemini', r.status, await r.clone().text());
  if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ message: r.status === 429 ? 'Assistant is busy, try again in a minute' : 'Assistant is unavailable' });
  const data = await r.json();
  res.json({ reply: data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'I could not answer that.' });
});

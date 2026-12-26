import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { User, Store } from './models.js';

export const auth = (...roles) => async (req, res, next) => {
  try {
    const { id } = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    req.user = await User.findById(id);
  } catch { req.user = null; }
  if (!req.user?.active) return res.status(401).json({ message: 'Please log in' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ message: 'Not allowed' });
  next();
};
const cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' };
const limit = rateLimit({ windowMs: 9e5, limit: 100 });
export const authRouter = Router();
authRouter.post('/register', limit, async (req, res) => {
  const { name, email, photo, password, role } = req.body;
  if (typeof email !== 'string' || !/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password ?? '')) return res.status(400).json({ message: 'Password needs 6+ characters with upper and lower case' });
  if (await User.exists({ email: email.toLowerCase() })) return res.status(409).json({ message: 'Email already registered' });
  const user = await User.create({ name, email, photo, password: await bcrypt.hash(password, 10), role: role === 'manager' ? 'manager' : 'user' });
  if (user.role === 'manager') await Store.create({ name: `${name}'s Store`, manager: user._id });
  res.status(201).json({ ok: true });
});
authRouter.post('/login', limit, async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() }).select('+password');
  if (!user?.active || !(await bcrypt.compare(String(req.body.password), user.password))) return res.status(401).json({ message: 'Wrong email or password' });
  res.cookie('token', jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' }), { ...cookie, maxAge: 6048e5 }).json({ name: user.name, role: user.role });
});
authRouter.post('/logout', (req, res) => res.clearCookie('token', cookie).json({ ok: true }));
authRouter.get('/me', auth(), (req, res) => res.json(req.user));
authRouter.patch('/me', auth(), async (req, res) => {
  const { name, photo } = req.body;
  if (typeof name === 'string' && name.trim()) req.user.name = name.trim().slice(0, 60);
  if (typeof photo === 'string' && photo.startsWith('https://')) req.user.photo = photo;
  res.json(await req.user.save());
});

const random = () => crypto.randomBytes(32).toString('hex');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

authRouter.post('/google', limit, async (req, res) => {
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(req.body.credential)));
  const g = await r.json();
  if (!r.ok || g.aud !== process.env.GOOGLE_CLIENT_ID || String(g.email_verified) !== 'true') return res.status(401).json({ message: 'Google sign-in failed' });
  let user = await User.findOne({ email: g.email.toLowerCase() }).select('+googleId');
  if (user?.role === 'admin') return res.status(403).json({ message: 'Admin must log in with a password' });
  if (!user) {
    user = await User.create({ name: g.name || g.email, email: g.email, photo: g.picture, googleId: g.sub, password: await bcrypt.hash(random(), 10), role: req.body.role === 'manager' ? 'manager' : 'user' });
    if (user.role === 'manager') await Store.create({ name: user.name + "'s Store", manager: user._id });
  } else if (!user.googleId) {
    // Email ownership was never verified for password sign-ups, so retire the old password when linking.
    user.googleId = g.sub; user.password = await bcrypt.hash(random(), 10); await user.save();
  }
  if (!user.active) return res.status(403).json({ message: 'Account is deactivated' });
  res.cookie('token', jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' }), { ...cookie, maxAge: 6048e5 }).json({ name: user.name, role: user.role });
});

authRouter.post('/forgot', limit, async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
  if (user) {
    const token = random();
    await User.updateOne({ _id: user._id }, { resetHash: sha(token), resetExpires: Date.now() + 9e5 });
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'GreenBasket', email: process.env.MAIL_FROM }, to: [{ email: user.email }], subject: 'Reset your GreenBasket password',
        htmlContent: '<p>This link works for 15 minutes.</p><p><a href="' + process.env.CLIENT_URL + '/reset?token=' + token + '">Reset password</a></p>' }) });
    if (!r.ok) console.error('Email failed', r.status, await r.text());
  }
  res.json({ message: 'If that email is registered, a reset link is on its way.' });
});

authRouter.post('/reset', limit, async (req, res) => {
  const password = String(req.body.password);
  if (!/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password)) return res.status(400).json({ message: 'Password needs 6+ characters with upper and lower case' });
  const user = await User.findOneAndUpdate({ resetHash: sha(String(req.body.token)), resetExpires: { $gt: new Date() } },
    { password: await bcrypt.hash(password, 10), $unset: { resetHash: 1, resetExpires: 1 } });
  res.status(user ? 200 : 400).json(user ? { ok: true } : { message: 'This link is invalid or has expired' });
});

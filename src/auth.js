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

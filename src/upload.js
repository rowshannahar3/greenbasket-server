import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from './auth.js';
import { sign } from './cloudinary.js';

export const upload = Router();
const limit = rateLimit({ windowMs: 9e5, limit: 20 });
// Profile photos are uploaded during registration, so this one is public but rate limited.
upload.post('/profile', limit, (req, res) => res.json(sign('greenbasket/profiles')));
upload.post('/product', auth('manager'), (req, res) => res.json(sign('greenbasket/products')));

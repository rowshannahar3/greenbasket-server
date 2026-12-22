import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { authRouter } from './auth.js';
import { shop } from './shop.js';
import { ai } from './ai.js';

await mongoose.connect(process.env.MONGODB_URI);
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }), cookieParser());
app.use('/api/auth', authRouter);
app.use('/api/ai', ai);
app.use('/api', shop);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ message: 'Something went wrong' }); });
app.listen(process.env.PORT || 5000);

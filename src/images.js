// Adds real photos (from Wikipedia / Wikimedia Commons) to the sample products.
import dns from 'node:dns';
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';
dns.setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(process.env.MONGODB_URI);
const pages = { 'Red tomatoes': 'Tomato', 'Miniket rice': 'Rice', 'Farm eggs': 'Egg_as_food', 'Sagor bananas': 'Banana', 'Fresh milk': 'Milk', 'Red lentils': 'Lentil' };
for (const [name, page] of Object.entries(pages)) {
  const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${page}`, { headers: { 'User-Agent': 'GreenBasket-student-project/1.0' } });
  const image = r.ok && (await r.json()).thumbnail?.source;
  if (image) await Product.updateOne({ name }, { image });
  console.log(name, image ? 'updated' : 'no image found');
}
await mongoose.disconnect();

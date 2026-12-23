// Adds real photos (from Wikipedia / Wikimedia Commons) to the sample products.
import dns from 'node:dns';
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';
import { sign } from './cloudinary.js';
dns.setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(process.env.MONGODB_URI);
const pages = { 'Red tomatoes': 'Tomato', 'Miniket rice': 'Rice', 'Farm eggs': 'Egg_as_food', 'Sagor bananas': 'Banana', 'Fresh milk': 'Milk', 'Red lentils': 'Lentil' };
for (const [name, page] of Object.entries(pages)) {
  const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${page}`, { headers: { 'User-Agent': 'GreenBasket-student-project/1.0' } });
  const source = r.ok && (await r.json()).thumbnail?.source;
  let image;
  if (source) {
    const { url, fields } = sign('greenbasket/products');
    const up = await fetch(url, { method: 'POST', body: new URLSearchParams({ ...fields, file: source }) });
    const data = await up.json();
    image = data.secure_url;
    if (!image) console.log(data.error?.message);
  }
  if (image) await Product.updateOne({ name }, { image });
  console.log(name, image ? 'updated' : 'failed');
}
await mongoose.disconnect();

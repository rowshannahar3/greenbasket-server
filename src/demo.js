import dns from 'node:dns';
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Store, Product } from './models.js';

dns.setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(process.env.MONGODB_URI);

const password = process.env.MANAGER_PASSWORD;
if (!password) throw new Error('Set MANAGER_PASSWORD in .env');
const admin = await User.findOne({ role: 'admin' });
if (!admin) throw new Error('Run npm run seed first');

const manager = await User.findOneAndUpdate(
  { email: 'manager@greenbasket.com' },
  { name: 'Store Manager', role: 'manager', active: true, password: await bcrypt.hash(password, 10) },
  { upsert: true, returnDocument: 'after' },
);

const stores = {
  Shwapno: 'Red tomatoes',
  Aarong: 'Fresh milk',
  Agora: 'Farm eggs',
  Unimart: 'Miniket rice',
  Basket: 'Red lentils',
  'Shopping Bag': 'Sagor bananas',
};
for (const [name, product] of Object.entries(stores)) {
  const owner = name === 'Shwapno' ? manager : admin;
  const store = await Store.findOneAndUpdate({ name }, { manager: owner._id }, { upsert: true, returnDocument: 'after' });
  await Product.updateOne({ name: product }, { store: store._id });
  console.log(name, 'ready');
}

// Remove leftover stores that have no products.
for (const s of await Store.find({ name: { $nin: Object.keys(stores) } })) {
  if (!(await Product.exists({ store: s._id }))) await s.deleteOne();
}
await mongoose.disconnect();
// Demo data: spreads the sample products across sample store names.
import dns from 'node:dns';
import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Store, Product } from './models.js';
dns.setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(process.env.MONGODB_URI);
const admin = await User.findOne({ role: 'admin' });
if (!admin) throw new Error('Run npm run seed first');
const stores = { Shwapno: ['Red tomatoes', 'Sagor bananas'], Unimart: ['Fresh milk'], Agora: ['Farm eggs'], 'Meena Bazar': ['Miniket rice'], Basket: ['Red lentils'] };
for (const [name, products] of Object.entries(stores)) {
  const store = await Store.findOneAndUpdate({ name }, { manager: admin._id }, { upsert: true, returnDocument: 'after' });
  await Product.updateMany({ name: { $in: products } }, { store: store._id });
  console.log(name, 'ready');
}
const old = await Store.findOne({ name: 'Fresh Corner' });
if (old && !(await Product.exists({ store: old._id }))) await old.deleteOne();
await mongoose.disconnect();

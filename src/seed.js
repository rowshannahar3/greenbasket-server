import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Store, Product } from './models.js';
await mongoose.connect(process.env.MONGODB_URI);
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
const admin = await User.findOneAndUpdate({ email }, { name: 'Admin', role: 'admin', password: await bcrypt.hash(pw, 10) }, { upsert: true, new: true });
const store = await Store.findOneAndUpdate({ name: 'Fresh Corner' }, { manager: admin._id }, { upsert: true, new: true });
for (const [name, category, unit, price, discountPrice] of [['Red tomatoes','Vegetables','1 kg',90,75],['Miniket rice','Staples','5 kg',420],['Farm eggs','Dairy & eggs','12 pcs',150,138],['Sagor bananas','Fruits','12 pcs',120],['Fresh milk','Dairy & eggs','1 L',110],['Red lentils','Staples','1 kg',140,125]])
  await Product.updateOne({ name }, { category, unit, price, discountPrice, stock: 30, store: store._id }, { upsert: true });
await mongoose.disconnect();

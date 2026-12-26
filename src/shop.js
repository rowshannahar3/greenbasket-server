import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { Product, Store, Order, User } from './models.js';
import { auth } from './auth.js';
import { upload } from './upload.js';
import { payment } from './payment.js';

export const shop = Router();
const FIELDS = ['name', 'description', 'image', 'category', 'unit', 'price', 'discountPrice', 'stock'];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
const myStore = (u) => Store.findOne({ manager: u._id });
shop.use('/upload', upload);
shop.use('/payment', payment);
shop.get('/my-store', auth('manager'), async (req, res) => res.json(await myStore(req.user)));
shop.get('/categories', async (req, res) => res.json(await Product.aggregate([
  { $sort: { image: -1 } },
  { $group: { _id: '$category', count: { $sum: 1 }, image: { $first: '$image' }, name: { $first: '$name' } } },
  { $sort: { _id: 1 } }])));
shop.get('/my-products', auth('manager'), async (req, res) => res.json(await Product.find({ store: (await myStore(req.user))._id }).sort('-createdAt')));

shop.get('/products', async (req, res) => {
  const { q, category, offers, sort } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1), size = 8;
  const f = {};
  if (q) f.name = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) f.category = String(category);
  if (offers) f.discountPrice = { $gt: 0 };
  const order = { low: { price: 1 }, high: { price: -1 } }[sort] ?? { createdAt: -1 };
  const [items, total, categories] = await Promise.all([
    Product.find(f).sort(order).skip((page - 1) * size).limit(size).populate('store', 'name'),
    Product.countDocuments(f), Product.distinct('category')]);
  res.json({ items, pages: Math.ceil(total / size), categories });
});
shop.get('/products/:id', auth(), async (req, res) => {
  const p = isValidObjectId(req.params.id) && await Product.findById(req.params.id).populate('store', 'name');
  res.status(p ? 200 : 404).json(p || { message: 'Product not found' });
});
shop.post('/products', auth('manager'), async (req, res) => res.status(201).json(await Product.create({ ...pick(req.body), store: (await myStore(req.user))._id })));
shop.patch('/products/:id', auth('manager'), async (req, res) => {
  const p = await Product.findOneAndUpdate({ _id: req.params.id, store: (await myStore(req.user))._id }, pick(req.body), { new: true, runValidators: true });
  res.status(p ? 200 : 404).json(p ?? { message: 'Not found' });
});
shop.delete('/products/:id', auth('manager'), async (req, res) => {
  await Product.deleteOne({ _id: req.params.id, store: (await myStore(req.user))._id });
  res.json({ ok: true });
});

// Prices come from the database, never from the client. One order per store (cash on delivery).
shop.post('/orders', auth('user'), async (req, res) => {
  const { items, address } = req.body;
  if (!items?.length || !address?.name || !address?.phone || !address?.line) return res.status(400).json({ message: 'Cart and address required' });
  const session = await Order.startSession();
  const ids = [];
  try {
    await session.withTransaction(async () => {
      ids.length = 0;
      const byStore = {};
      for (const { id, qty } of items) {
        if (!Number.isInteger(qty) || qty < 1) throw new Error('Invalid quantity');
        const p = await Product.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { session, new: true });
        if (!p) throw new Error('An item is out of stock');
        (byStore[p.store] ??= []).push({ product: p._id, name: p.name, price: p.discountPrice || p.price, regular: p.price, qty });
      }
      for (const [store, list] of Object.entries(byStore))
        {
        const sum = (k) => list.reduce((s, i) => s + i[k] * i.qty, 0);
        const subtotal = sum('regular'), discount = subtotal - sum('price'), delivery = 60;
        const [order] = await Order.create([{ customer: req.user._id, store, items: list, address, subtotal, discount, delivery, total: subtotal - discount + delivery }], { session });
        ids.push(order._id);
      }
    });
    res.status(201).json({ ids });
  } catch (e) { res.status(400).json({ message: e.message }); }
  finally { await session.endSession(); }
});
const scope = async (u) => u.role === 'admin' ? {} : u.role === 'manager' ? { store: (await myStore(u))._id } : { customer: u._id };
shop.get('/orders', auth(), async (req, res) => res.json(await Order.find(await scope(req.user)).sort('-createdAt').populate('store customer', 'name')));
shop.patch('/orders/:id', auth('manager', 'user'), async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, ...(await scope(req.user)) });
  const next = req.user.role === 'user' ? 'Cancelled' : req.body.status;
  if (!o || ['Cancelled', 'Delivered'].includes(o.status) || (req.user.role === 'user' && o.status !== 'Pending')) return res.status(400).json({ message: 'Order cannot be changed' });
  o.status = next; if (next === 'Delivered') o.paymentStatus = 'Paid'; await o.save();
  if (next === 'Cancelled') await Promise.all(o.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } })));
  res.json(o);
});
shop.get('/stats', auth(), async (req, res) => {
  const byStatus = await Order.aggregate([{ $match: await scope(req.user) }, { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$total' } } }]);
  const extra = req.user.role === 'admin' ? { customers: await User.countDocuments({ role: 'user' }), managers: await User.countDocuments({ role: 'manager' }), stores: await Store.countDocuments(), products: await Product.countDocuments() } : {};
  res.json({ byStatus, ...extra });
});
shop.get('/managers', auth('admin'), async (req, res) => res.json(await User.find({ role: 'manager' })));
shop.patch('/managers/:id', auth('admin'), async (req, res) => res.json(await User.findOneAndUpdate({ _id: req.params.id, role: 'manager' }, { active: !!req.body.active }, { new: true })));

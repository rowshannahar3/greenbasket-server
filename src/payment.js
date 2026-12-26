import crypto from 'node:crypto';
import express, { Router } from 'express';
import { Order, Product } from './models.js';
import { auth } from './auth.js';

export const payment = Router();
const base = 'https://sandbox.sslcommerz.com';
const store = () => ({ store_id: process.env.SSLCZ_STORE_ID, store_passwd: process.env.SSLCZ_STORE_PASSWORD });

payment.post('/init', auth('user'), async (req, res) => {
  const orders = await Order.find({ _id: { $in: req.body.orderIds ?? [] }, customer: req.user._id, paymentStatus: 'Unpaid', status: 'Pending' });
  if (!orders.length) return res.status(400).json({ message: 'No unpaid order found' });
  const tran_id = crypto.randomUUID(), url = process.env.CLIENT_URL + '/api/payment/', a = orders[0].address;
  await Order.updateMany({ _id: { $in: orders.map((o) => o._id) } }, { transactionId: tran_id });
  const body = new URLSearchParams({ ...store(), tran_id, currency: 'BDT', total_amount: String(orders.reduce((s, o) => s + o.total, 0)),
    success_url: url + 'success', fail_url: url + 'fail', cancel_url: url + 'cancel',
    cus_name: a.name, cus_email: req.user.email, cus_phone: a.phone, cus_add1: a.line, cus_city: 'Chattogram', cus_country: 'Bangladesh',
    shipping_method: 'NO', product_name: 'Groceries', product_category: 'Grocery', product_profile: 'general' });
  const data = await (await fetch(base + '/gwprocess/v4/api.php', { method: 'POST', body })).json();
  if (data.status !== 'SUCCESS') return res.status(502).json({ message: data.failedreason || 'Payment gateway unavailable' });
  res.json({ url: data.GatewayPageURL });
});

const back = (res, result) => res.redirect(303, process.env.CLIENT_URL + '/payment/' + result);
const form = express.urlencoded({ extended: false });

// Never trust the callback alone: confirm the payment with SSLCommerz.
payment.post('/success', form, async (req, res) => {
  const query = new URLSearchParams({ ...store(), val_id: String(req.body.val_id), format: 'json' });
  const data = await (await fetch(base + '/validator/api/validationserverAPI.php?' + query)).json();
  const filter = { transactionId: String(data.tran_id), status: { $ne: 'Cancelled' } };
  const orders = await Order.find(filter);
  const due = orders.reduce((s, o) => s + o.total, 0);
  if (!['VALID', 'VALIDATED'].includes(data.status) || !orders.length || Number(data.amount) < due) return back(res, 'fail');
  await Order.updateMany(filter, { paymentStatus: 'Paid', paidAt: new Date() });
  back(res, 'success');
});

async function release(tran) {
  let o;
  while ((o = await Order.findOneAndUpdate({ transactionId: tran, paymentStatus: 'Unpaid', status: 'Pending' }, { status: 'Cancelled' })))
    await Promise.all(o.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } })));
}
for (const result of ['fail', 'cancel']) payment.post('/' + result, form, async (req, res) => { await release(String(req.body.tran_id)); back(res, result); });

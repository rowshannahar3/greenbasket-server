import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (r) => ({ type: Schema.Types.ObjectId, ref: r, required: true });
const t = { timestamps: true };
export const User = model('User', new Schema({ name: { type: String, required: true }, email: { type: String, unique: true, required: true, lowercase: true }, photo: String, password: { type: String, select: false }, role: { type: String, enum: ['user', 'manager', 'admin'], default: 'user' }, active: { type: Boolean, default: true } }, t));
export const Store = model('Store', new Schema({ name: String, manager: ref('User') }, t));
export const Product = model('Product', new Schema({ name: { type: String, required: true }, description: String, image: String, category: { type: String, required: true }, unit: { type: String, required: true }, price: { type: Number, required: true, min: 1 }, discountPrice: { type: Number, min: 0 }, stock: { type: Number, default: 0, min: 0 }, store: ref('Store') }, t));
export const Order = model('Order', new Schema({ customer: ref('User'), store: ref('Store'), items: [{ product: ref('Product'), name: String, price: Number, qty: Number }], address: { name: String, phone: String, line: String }, transactionId: String, paidAt: Date, subtotal: Number, discount: Number, delivery: Number, total: Number, status: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Ready for Delivery', 'Out for Delivery', 'Delivered', 'Cancelled'], default: 'Pending' }, paymentStatus: { type: String, default: 'Unpaid' } }, t));

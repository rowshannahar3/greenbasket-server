import crypto from 'node:crypto';
// Signed upload parameters. The API secret never leaves the server.
export function sign(folder) {
  const params = { allowed_formats: 'jpg,png,webp', folder, timestamp: Math.floor(Date.now() / 1000) };
  const text = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const signature = crypto.createHash('sha1').update(text + process.env.CLOUDINARY_API_SECRET).digest('hex');
  return { fields: { ...params, signature, api_key: process.env.CLOUDINARY_API_KEY }, url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload` };
}

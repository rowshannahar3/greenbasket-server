# 🛒 GreenBasket — Server

REST API for GreenBasket, a smart grocery marketplace.

**Live API:** https://YOUR-SERVER.onrender.com
**Live site:** https://greenbasket-ashy.vercel.app

## Purpose
Handles authentication, products, stores, orders, payments, dashboard data and the AI assistant.

## Key Features
- JWT authentication in HTTP-only cookies with Admin, Store Manager and Customer roles
- Google sign-in and email password reset
- Product search, filtering, sorting and pagination
- Managers can change only their own store's products and orders
- Transactional orders with server-side pricing and stock checks
- SSLCommerz payments verified with the gateway's validation API
- Signed Cloudinary uploads
- Gemini-powered assistant using the live product catalogue
- Rate limiting on authentication, uploads and AI requests

## NPM Packages
| Package | Use |
|---|---|
| `express` | Web server and routing |
| `mongoose` | MongoDB models and queries |
| `jsonwebtoken` | Session tokens |
| `bcryptjs` | Password hashing |
| `cookie-parser` | Reading auth cookies |
| `express-rate-limit` | Abuse protection |
| `dotenv` | Environment variables |

## Run Locally
```bash
npm install
cp .env.example .env
npm run seed
npm run dev
```

## Environment Variables
| Variable | Description |
|---|---|
| `MONGODB_URI`, `JWT_SECRET` | Database and token signing |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI assistant |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD` | Payments |
| `GOOGLE_CLIENT_ID` | Google sign-in |
| `BREVO_API_KEY`, `MAIL_FROM` | Password reset email |
| `CLIENT_URL` | Frontend address |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used by the seed script |
| `PORT` | Local port (default 5000) |

## Deployment
Hosted on Render. Build: `npm install`, start: `npm start`. Set `NODE_ENV=production` and do not set `PORT`.

# GreenBasket server
Purpose: API for a smart grocery marketplace. Live URL: add after deployment.
Features: JWT cookie auth with 3 roles, search/filter/pagination, store-scoped products, transactional COD orders, aggregation stats, Gemini assistant.
Packages: express, mongoose, jsonwebtoken, bcryptjs, cookie-parser, express-rate-limit, dotenv.

## Run
1. Create a free MongoDB Atlas cluster and a Gemini key in Google AI Studio.
2. `cp .env.example .env` and fill it (ADMIN_PASSWORD is your choice).
3. `npm install && npm run seed && npm run dev`

## Deploy (Render web service)
Push to GitHub, build `npm install`, start `npm start`, add the .env values plus `NODE_ENV=production` (not PORT). Allow Render in Atlas Network Access. Run the seed once from your machine.

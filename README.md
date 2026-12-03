# Urban Services API

REST API for **Urban Services**, a marketplace where customers book local home services
(plumbing, electrical, cleaning, salon...) from providers.

Node.js · Express 5 · MongoDB (Mongoose 8) · JWT auth · zod validation · Cloudinary · Nodemailer

🛠️ **First time? Follow [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md)**: MongoDB, Cloudinary and Gmail keys, step by step.

## Quick start

Requires Node.js 20+ and MongoDB.

```bash
npm install
cp .env.example .env        # then set JWT_SECRET (and SEED_ADMIN_PASSWORD for an admin)
npm run seed:demo           # catalog + admin + demo provider/customer
npm run dev                 # http://localhost:4000/api
```

Demo logins: `provider@demo.local` / `customer@demo.local`, password `Demo@12345`.

## Scripts

| Script                               | Purpose                                      |
| ------------------------------------ | -------------------------------------------- |
| `npm start` / `npm run dev`          | Run the API (dev restarts on file changes)   |
| `npm run seed` / `npm run seed:demo` | Seed catalog and admin (plus demo data)      |
| `npm run check:services`             | Test MongoDB, Cloudinary and email settings  |
| `npm test` / `npm run test:unit`     | All tests / only tests that need no database |
| `npm run lint` / `npm run format`    | ESLint / Prettier                            |

## API at a glance

| Area           | Base path                                             |
| -------------- | ----------------------------------------------------- |
| Health         | `GET /api/health`                                     |
| Auth & profile | `/api/auth`                                           |
| Catalog        | `/api/categories`, `/api/subcategories`, `/api/types` |
| Services       | `/api/services`                                       |
| Addresses      | `/api/addresses`                                      |
| Bookings       | `/api/bookings`                                       |
| Admin: users   | `/api/users`                                          |

Send `Authorization: Bearer <token>` on protected routes. All responses are JSON:
`{ success, message, data, meta? }` or `{ success: false, message, details? }`.

## Deploying to Render (free)

1. Create a free **MongoDB Atlas** cluster, a database user, and allow access from anywhere
   (`0.0.0.0/0`) in Network Access, because Render's free outbound IPs change. Copy the connection string.
2. In Render: **New > Blueprint** and pick this repository. `render.yaml` creates the web service
   (`npm ci`, `npm start`, health check `/api/health`) and generates `JWT_SECRET`.
3. Fill in the values it asks for: `MONGODB_URI`, `CORS_ORIGINS` (your Vercel URL, no trailing
   slash), and the Cloudinary and SMTP keys (use new keys, never old ones).
4. Seed once from the service's **Shell** tab: `npm run seed` (set `SEED_ADMIN_PASSWORD` first)
   or `npm run seed:demo` for sample data.

The free plan sleeps after 15 minutes without traffic; the first request then takes about a minute.

# NeerLink — Verified Water Tankers & BWSSB Regulatory Platform

**NeerLink** is a full-stack MERN platform where Bangalore residents and apartments book verified, fairly priced water tankers, suppliers compete transparently, and BWSSB officials monitor prices, water quality, and complaints on a live map.

## Architecture & Tech Stack
- **Frontend (`/client`)**: React 18 (Vite), Tailwind CSS v4, React Router, TanStack Query, Axios (with silent JWT refresh interceptor), Recharts, React-Leaflet (OpenStreetMap), Framer Motion, React Hook Form, Lucide Icons.
- **Backend (`/server`)**: Node.js, Express, Mongoose (MongoDB), JWT (15m access + 7d httpOnly refresh cookie), bcrypt, Zod validation, Multer (local + optional Cloudinary), node-cron (30-min order expiry & 30-day report expiry), Nodemailer (optional SMTP), Helmet, express-rate-limit, custom Mongo injection sanitizer.
- **Testing**: Jest + Supertest (`server/tests/api.test.js`).

## Implemented Features (F1–F10)
- **F1 Auth & Security**: Email/password auth with bcrypt, JWT access + httpOnly refresh cookies, `authorize(...roles)` RBAC middleware, 5 failed logins/min rate limit (429), Helmet, CORS whitelist, Zod validation, and Mongo injection sanitization.
- **F2 Supplier Onboarding & Verification**: Business profile, vehicle number, service zones, and PDF/image document upload (`PENDING -> VERIFIED | REJECTED`, `VERIFIED -> SUSPENDED`). Only `VERIFIED` suppliers appear in citizen search.
- **F3 Search & Compare**: Interactive Bangalore zone map + filters (tanker size, max price, rating, ETA, valid quality report) and GREEN (`<= cap`), AMBER (`<= 10% above cap`), RED (`> 10% above cap`) price badges.
- **F4 Booking Flow & Price Lock**: Map pin + address + slot selection, price locked at booking time, live timeline (`REQUESTED -> ACCEPTED -> ON_THE_WAY -> DELIVERED -> COMPLETED`), simulated Pay-on-Delivery confirmation, and 30-minute auto-expiry cron job.
- **F5 Price Cap & Overcharge Flagging**: Officials/Admins set per-zone, per-capacity caps; changing caps instantly re-evaluates all listings in that zone; 3+ violations auto-flag suppliers for review.
- **F6 Water Quality Transparency**: Suppliers upload lab test reports (`Cauvery treated`, `Borewell`, `Tertiary-treated`); reports > 30 days old are marked `Expired` with supplier reminders.
- **F7 Ratings & Complaints**: Citizens rate service, timeliness, and water quality separately or file complaints (`OVERCHARGED`, `LATE`, `QUALITY`, `NO_SHOW`) once per completed order. Suppliers can reply; officials resolve/reject.
- **F8 Official Dashboard**: Live Leaflet demand heat & supplier map, Recharts analytics (orders/day, avg price by zone, complaint categories, top/worst suppliers), verification queue, complaints desk, flagged suppliers table, and CSV exports.
- **F9 Notifications**: In-app notification bell + unread counter + optional Nodemailer alerts.
- **F10 Admin Audit Logs & Governance**: User/official management, zone management, system settings, and immutable audit logs.

## Quick Start (Local Development)

### 1. Environment Configuration
Copy `server/.env.example` to `server/.env` and `.env.example` to `client/.env` (neither `.env` file is committed). Set `USE_IN_MEMORY_DB=true` in `server/.env` to run locally without installing MongoDB.

To connect to **MongoDB Atlas**, update `server/.env`:
```env
USE_IN_MEMORY_DB=false
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/neerlink?retryWrites=true&w=majority
```
Optional credentials (work cleanly with local fallbacks if omitted):
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (falls back to `server/uploads/`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (falls back to in-app notifications)

### 2. Install & Run
```bash
# Install dependencies
npm run install:all

# Optional: Seed an external MongoDB database manually
npm run seed

# Start backend (port 5000) and frontend (port 5173) in separate terminals
npm run dev:server
npm run dev:client
```
> When `USE_IN_MEMORY_DB=true`, the server automatically seeds the realistic Bangalore dataset on startup (1 Admin, 2 Officials, 10 Suppliers, 20 Citizens, 8 Zones, 64 Orders, 18 Reviews, 8 Complaints, 4 Quality Reports).

### 3. Demo Login Credentials (Password: `Demo@123`)
- **Citizen**: `citizen@neerlink.in`
- **Supplier**: `supplier@neerlink.in`
- **BWSSB Official**: `official@neerlink.in`
- **Admin**: `admin@neerlink.in`

## Testing & Verification

See the [test plan](docs/TEST_PLAN.md), [deployment guide](docs/DEPLOYMENT_GUIDE.md) and [release checks](docs/DEPLOYMENT_VERIFICATION.md).

```bash
# Run backend Jest + Supertest suite
npm run test:server

# Build frontend production bundle
npm run build:client
```

## API & Postman
Import [NeerLink.postman_collection.json](docs/NeerLink.postman_collection.json) into Postman for ready-to-run `/api/v1` requests.

## Deployment
- **Backend (Render)**: Configured via `render.yaml` (`rootDir: server`, readiness check `/api/v1/ready`). Set `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CLIENT_URL`.
- **Frontend (Vercel)**: Configured via `client/vercel.json`. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1`.

# StreamNest - Premium OTT Streaming Platform

StreamNest is a modern, premium OTT streaming platform built with React, Vite, Express, and Tailwind CSS. It features trending movies, original series, personalized watchlists, subscription plans, real-time synchronized Watch Parties, and unified customer telemetry integration with ChurnIQ ML analytics.

> [!NOTE]
> **Demo-Only Notice**: User authentication (login, customer creation) and payment/checkout flows (UPI, card, renewals) are simulated demo features for demonstration and interface testing. No real payments are processed and no live payment gateway credentials are used.

## ✨ Features

- **Hero Spotlight & Carousels**: Featured movies, top-rated shows, and trending releases with smooth transitions.
- **Rich Media Details**: Modal views with genre tags, age ratings, runtimes, cast information, and trailer integration.
- **Personalized Watchlist & Continue Watching**: Persistent client-side tracking of user viewing history and progress.
- **Subscription Tiers & Management**: Unified ₹99 / ₹199 / ₹299 (Basic, Standard, Premium) pricing table with simulated checkout.
- **Synchronized Watch Party**: Real-time room synchronization for video playback and chat with friends via WebSockets.
- **Churn ML & Telemetry Bridge**: Proxy routes connecting customer activity with an external ML inference pipeline.

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Motion, Lucide React
- **Backend**: Express, WebSocket (`ws`), tsx, Node.js
- **ML & Telemetry Integration**: ChurnIQ ML Inference & Batch CSV Analytics

## ⚙️ Environment Variables

The application can be configured using environment variables. Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `3000` | Port for the local Express / WebSocket development server. |
| `CRM_BASE_URL` | No | `https://behaviour-pridection-intervention.vercel.app` | Upstream URL for ML inference (`/predict`) and telemetry event ingestion. |
| `ALLOWED_ORIGINS` | No | *(empty)* | Comma-separated list of allowed CORS origins. If unset, API routes restrict access to same-origin requests only. |
| `ADMIN_TOKEN` | Recommended | *(none)* | Secret token required to access protected subscriber endpoints (`/api/crm/subscribers` and `/api/crm/csv`). Calls must supply `Authorization: Bearer <ADMIN_TOKEN>`. |
| `VITE_WS_URL` | Optional | `window.location.host/ws` | External WebSocket endpoint for Watch Party. Required if frontend is hosted on serverless (Vercel) while WebSocket backend runs separately. |

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- npm, pnpm, or bun

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/streamnest/streamnest.git
   cd streamnest
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment:**
   ```bash
   cp .env.example .env
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Type check & Lint:**
   ```bash
   npm run lint
   ```

6. **Build for production:**
   ```bash
   npm run build
   ```

## 🎈 Watch Party Deployment (WebSockets)

Because Vercel serverless functions do not support persistent stateful WebSocket connections, `server.ts` is omitted from Vercel deployments (see `.vercelignore`), and the Vercel deployment handles frontend routing and serverless `/api` proxy routes via `api/index.ts`.

If a user attempts to join or host a Watch Party on a deployment where no WebSocket server is reachable and `VITE_WS_URL` is not set, StreamNest displays:
> *"Watch Party is unavailable in this deployment."*

### Deploying the WebSocket Server Separately

To enable live Watch Parties in production, host `server.ts` on a platform that supports persistent Node.js processes and WebSockets (such as [Railway](https://railway.app), [Render](https://render.com), or [Fly.io](https://fly.io)):

1. **Build and start the standalone server:**
   ```bash
   npm run build:server
   npm run start
   ```
2. **Point your Vercel frontend to the WebSocket host:**
   In your Vercel project settings, set:
   ```env
   VITE_WS_URL="wss://your-watchparty-service.up.railway.app/ws"
   ```
3. Re-deploy the frontend on Vercel. Clients will automatically connect to your dedicated WebSocket backend for real-time room sync and chat.

## 🌐 Deploy to Vercel

### 1-Click Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fstreamnest%2Fstreamnest)

### Manual Setup on Vercel Dashboard

1. Go to [vercel.com/new](https://vercel.com/new).
2. Import the repository from GitHub.
3. Configure the Project Settings (automatically detected via `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./`
   - **Build Command**: `vite build`
   - **Output Directory**: `dist`
4. Add any environment variables (`CRM_BASE_URL`, `ADMIN_TOKEN`, `ALLOWED_ORIGINS`, `VITE_WS_URL`).
5. Click **Deploy**.

## 📄 License

This project is licensed under the MIT License.

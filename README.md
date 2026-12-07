# Adroit Design - Project Documentation

Adroit Design is a full-stack web application designed for a creative agency, featuring a modern frontend, a robust backend, and several third-party integrations for business operations.

## Tech Stack

### Frontend
- **Framework**: [React 19](https://react.dev/)
- **Build Tool**: [Vite 7](https://vitejs.dev/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Smooth Scrolling**: [Lenis](https://lenis.darkroom.engineering/)
- **Icons**: [Lucide React](https://lucide.dev/)

### Backend
- **Runtime**: [Node.js](https://nodejs.org/) (>= 18.0.0)
- **Framework**: [Express.js](https://expressjs.com/)
- **Database**: [PostgreSQL](https://www.postgresql.org/)
- **Authentication**: JWT & Bcrypt
- **Image Processing**: [Sharp](https://sharp.pixelplumbing.com/)
- **File Uploads**: [Multer](https://github.com/expressjs/multer)
- **Mailing**: [Nodemailer](https://nodemailer.com/)

## Key Features
- **Project Portfolio**: Dynamic display of architectural and design projects.
- **Service Listings**: Detailed descriptions of agency services.
- **Job Board**: Integration with Odoo for recruitment and application tracking.
- **E-commerce Shop**: Full-fledged shop with product categories, reviews, and coupons.
- **Payment Gateway**: Integration with PayU for secure transactions.
- **Logistics**: Shiprocket integration for automated delivery tracking.
- **Admin Dashboard**: Comprehensive management of site content and shop operations.
- **AI Chatbot**: Intelligent customer support interaction.

## Getting Started

### Prerequisites
- Node.js (>= 18.0.0)
- PostgreSQL Database
- npm or yarn

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd Adroit_design
   ```

2. **Frontend Setup**:
   ```bash
   npm install
   cp .env.example .env
   # Update .env with your local configurations
   ```

3. **Backend Setup**:
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Update .env with your database and API credentials
   ```

### Running Locally

1. **Start the Backend**:
   ```bash
   cd backend
   npm run dev
   ```

2. **Start the Frontend**:
   ```bash
   cd ..
   npm run dev
   ```

## Documentation
- [Project Structure](./PROJECT_STRUCTURE.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Integrations](./INTEGRATIONS.md)
- [Contributing Guidelines](./CONTRIBUTING.md)

## Isolated Adroit Chatbot Module (`POST /api/adroit-chat`)

The backend includes an isolated AI concierge module at `backend/src/modules/adroit-chat/` registered in `backend/src/app.js` with no changes to global CORS, auth, or existing routes.

- **Dependencies added**: None (uses existing `express`, `express-rate-limit`, `pg`, and Node built-in `fetch`, `crypto`, `https`, and `node:test`).
- **Database**: Reuses the existing PostgreSQL database:
  - Writes/counters/flags are strictly isolated to `adroit_bot_counters` and `adroit_bot_flags` (with daily purge of rows older than 2 days).
  - Catalog awareness runs strictly in `READ ONLY` mode (`SELECT` only) on `projects`, `shop_products`, and `shop_categories` plus static company About data.
- **Migration**:
  ```bash
  psql -h localhost -U adroit_user -d adroit_design -f backend/src/migrations/014_adroit_bot.sql
  ```
- **Environment variables** (see `backend/.env.example`):
  - `ADROIT_BOT_DO_KEY` (required for live DigitalOcean Serverless Inference responses)
  - `ADROIT_BOT_MODEL` (default: `deepseek-v4.1-flash`)
  - `ADROIT_BOT_DAILY_CAP` (default: `300`)
  - `ADROIT_BOT_IP_DAILY_CAP` (default: `30`)
  - `ADROIT_BOT_IP_SALT` (HMAC salt for hashing client IPs)
  - `ADROIT_BOT_LEAD_WEBHOOK` (optional webhook URL for captured leads)
  - `ADROIT_BOT_TURNSTILE_SECRET` (optional Cloudflare Turnstile secret)
  - `ADROIT_BOT_TRUSTED_PROXIES` (optional comma-separated proxy IPs; defaults to loopback `127.0.0.1,::1`)
- **Operations CLI**:
  ```bash
  cd backend
  npm run adroit-bot -- on
  npm run adroit-bot -- off
  npm run adroit-bot -- stats
  ```
- **Reverse Proxy (Nginx location snippet, if placed in front of Express)**:
  Define zones in `http { ... }`:
  ```nginx
  limit_req_zone $binary_remote_addr zone=adroit_chat_req:10m rate=10r/m;
  limit_conn_zone $binary_remote_addr zone=adroit_chat_conn:10m;
  ```
  Add inside your `server { ... }` block without modifying other locations:
  ```nginx
  location = /api/adroit-chat {
      limit_except POST OPTIONS {
          deny all;
      }

      client_max_body_size 4k;
      limit_req zone=adroit_chat_req burst=5 nodelay;
      limit_conn adroit_chat_conn 5;

      proxy_pass http://127.0.0.1:3333;
      proxy_http_version 1.1;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;

      proxy_connect_timeout 20s;
      proxy_send_timeout 20s;
      proxy_read_timeout 20s;
  }
  ```
  Reload Nginx:
  ```bash
  sudo nginx -t && sudo systemctl reload nginx
  ```

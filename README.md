# Honzivatel — Multiplayer Territory Quiz Game

## Prerequisites
- Node.js 20+
- npm 9+

## Setup

```bash
# 1. Install all dependencies
npm install

# 2. Create .env file in server/
cp .env.example server/.env
# Edit server/.env: set DATABASE_URL and JWT_SECRET

# 3. Push database schema
npm run db:push

# 4. Seed demo data
npm run seed

# 5. Start development servers
npm run dev
```

Server runs on http://localhost:3001  
Client runs on http://localhost:5173

## Demo Credentials
| User    | Email                   | Password   |
|---------|-------------------------|------------|
| admin   | admin@honzivatel.cz     | admin123   |
| player1 | player1@test.cz         | player123  |
| player2 | player2@test.cz         | player123  |

## Environment Variables (server/.env)
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"
PORT=3001
```

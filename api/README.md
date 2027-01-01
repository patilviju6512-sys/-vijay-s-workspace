# Webora API

Node.js + Express API with PostgreSQL-backed accounts, hashed passwords, signed sessions, usage tracking, and admin overview.

## Required Render environment
- `DATABASE_URL`: Render Postgres internal connection string
- `JWT_SECRET`: long random secret (32+ characters)
- `CORS_ORIGIN`: `https://webora-ai.onrender.com`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: optional initial admin bootstrap; set these privately in Render, never commit them.

The free Render Postgres instance currently has a limited lifetime and may expire; upgrade or migrate before production use.

## Routes
- GET /health
- POST /api/auth/register
- POST /api/auth/login
- GET /api/me (Bearer token)
- POST /api/usage (Bearer token)
- GET /api/admin/overview (admin Bearer token)

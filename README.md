# Webora AI Platform

Responsive React + Vite frontend and Express/PostgreSQL API for a Free/Pro AI workspace.

## Services
- Frontend: https://webora-ai.onrender.com
- API: https://webora-api-uxsi.onrender.com
- API health: https://webora-api-uxsi.onrender.com/health

## Frontend
```bash
npm install
npm run dev
```
Set `VITE_API_URL` to the API base URL at build time.

## API
```bash
cd api
npm install
npm start
```

Required server environment:
- `DATABASE_URL`: Render Postgres internal database URL
- `JWT_SECRET`: private random signing secret (32+ bytes)

Optional integrations:
- `OPENAI_API_KEY`: server-side AI provider key
- `OPENAI_MODEL`: defaults to `gpt-4.1-mini`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: creates the first admin once, if the email is not already registered
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WEBORA_PRO_PRICE_PAISE`: enables INR Pro checkout after a verified merchant account is configured
- `CORS_ORIGIN`: allowed frontend origin

Never put private keys in frontend variables, source control, or chat. Configure them in the Render API service Environment page.

## Implemented
- Customer registration and login with bcrypt password hashes and signed bearer tokens
- PostgreSQL user and usage tables
- Role-protected admin overview API
- Authenticated AI chat and Writing Assistant API routes with daily limits
- Razorpay order creation and server-side signature verification scaffold
- Responsive login, registration, customer dashboard, AI workspace, plans and admin UI

## Activation still required
The Render API service must have `DATABASE_URL` set to the internal URL shown by the Webora Postgres dashboard. AI requests require an AI provider key. Payments require an adult/authorized business owner's verified merchant account and private Razorpay credentials. Until those values are configured, these integrations intentionally remain unavailable. The Free Render Postgres database is scheduled to expire on 31 January 2027; move to a durable database plan before relying on it for production.

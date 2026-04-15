# API layer (server-side only)

All API keys and secrets belong here, in **environment variables**. The frontend never sees them.

## Endpoints

| Path | Purpose | Env vars (optional) |
|------|---------|---------------------|
| `GET/POST /api/booking` | Booking / appointments | `BOOKING_API_KEY`, `BOOKING_SERVICE_URL` |
| `POST /api/chat` | AI assistant | `OPENAI_API_KEY` or `AI_PROVIDER_API_KEY` |
| `GET /api/products` | Product showcase / CMS | `PRODUCTS_API_URL`, `CMS_API_KEY` |

Until you set the env vars, each endpoint returns `501` with a message that it’s not configured. When you add keys (in `.env` locally or in your host’s dashboard), implement the real logic inside the corresponding `api/*.js` file.

## Security

- Copy `.env.example` to `.env` and set values. **Never commit `.env`.**
- In production (Vercel, Netlify, etc.), set the same variables in the project’s environment.
- Frontend code should only call `/api/booking`, `/api/chat`, `/api/products` — no keys in HTML or browser JS.

## Local development

```bash
npm install
cp .env.example .env
# edit .env if needed
npm start
```

Then open `http://localhost:3000`. The same server serves the static site and the API routes.

## Deployment

- **Vercel**: Push the repo; files in `api/` are deployed as serverless functions. Add env vars in Vercel project settings.
- **Other hosts**: Run `node server.js` (or mount the api handlers on your existing Node server) and set env there.

# VPS update: enable live admin routes

The current live API serves public listings, but `/api/admin/session` returns 404. This is a backend release mismatch; changing the login password or frontend route cannot add the missing server route.

## Release contents

Deploy the complete updated backend source: `src/`, `routes/`, `lib/`, `scripts/`, `package.json`, `package-lock.json` and `tsconfig.json`. In particular `src/app.ts` mounts `src/admin-router.ts`, which depends on `src/admin-auth.ts` and `src/admin-property.ts`.

Preserve the VPS `.env` and `data/` directory. Do not replace live enquiries with the local catalogue. Back them up before updating. Do not expose the backend directory as a static web root.

In the deployed backend directory, use Node.js 24+, run `npm ci`, `npm run typecheck`, and restart its existing process manager with `npm start` / `src/server.ts` as the entry point. The exact PM2/systemd restart command depends on the existing VPS service. Do not start a duplicate process on the same port.

## Server configuration

- `ADMIN_USERNAME`: chosen admin username.
- `ADMIN_PASSWORD_HASH`: copy only through a private server configuration channel from the existing local backend/.env, or initialise a new login on the VPS using `npm run admin:setup`.
- `ADMIN_ORIGIN`: exact browser origins permitted to use admin, comma separated. Include `http://localhost:3002` while testing this local admin UI against the live API; add the deployed HTTPS admin origin when available.
- `PUBLIC_SITE_URL`: the actual public website origin.
- Keep existing SMTP credentials and recipient on the VPS.
- Use `NODE_ENV=production` and HTTPS for the deployed admin.

If credentials are supplied through environment variables, changes require the service manager to reload that environment. The setup/reset scripts write a private `.env`; preserve it across releases. Do not commit credentials or share their contents in chat.

## Nginx / reverse proxy

The `api.gdhomes.in` proxy must forward `/api/admin/*` to the same Node backend as `/api/properties`. Preserve the request path, Cookie, Origin and X-Admin-Request headers, and Set-Cookie responses. Do not cache admin responses. Check the existing config before changing it; validate with `nginx -t` before any reload. If there are separate route allowlists, add `/api/admin/` to that proxy.

## Verification

- GET `https://api.gdhomes.in/api/health` → 200.
- GET `https://api.gdhomes.in/api/properties` → 200, retaining the live catalogue.
- GET `https://api.gdhomes.in/api/admin/session` without a cookie → **401** with “Please sign in to continue.” This confirms the admin router exists and protects access. A 404 means deployment or reverse-proxy routing is still outdated.
- Sign in at http://localhost:3002 and confirm the live property/enquiry dashboard loads.
- Confirm a logged-out request to `/api/admin/data` returns 401.

The website and admin should both keep `BACKEND_URL=https://api.gdhomes.in`. No local-backend fallback is configured, so admin changes and public catalogue reads use the same live source.

## Recover a locked or mismatched admin login

Updating Git code does not copy the local private `.env` to the VPS. If the chosen local password is rejected on the VPS, initialise that password on the VPS itself.

In the actual deployed backend directory run:

```
git pull origin main
npm ci
npm run admin:password -- admin
```

Enter the chosen password twice when prompted. Input is hidden and the command stores only its salted hash in that VPS backend's `.env`. It does not print or accept passwords in shell arguments. Do not paste `.env` contents into chat or GitHub.

Restart the existing backend PM2/systemd service after pulling the code. With this updated version a server-operator password reset invalidates existing sessions and old login lockouts; ordinary repeated wrong login attempts remain limited. Restarting the service is also required to load changed backend code. Use the real process name shown by the VPS service manager rather than assuming a PM2 name or restarting every service.

A 429 response includes `Retry-After` and `retryAfterSeconds`. Do not keep submitting during the wait. A 401 from `/api/admin/session` without a cookie is expected; it confirms the deployed admin router is available, not that the supplied password is correct.

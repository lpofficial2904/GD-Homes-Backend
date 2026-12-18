# GD Homes backend

Independent Node.js 24 / Express API.

- npm install
- npm run dev: watch-mode API on port 4000.
- npm start: persistent API without watch mode.
- npm run typecheck
- npm test
- npm run email:verify: verify SMTP authentication without sending.
- npm run admin:setup: create a private initial admin login.
- npm run admin:reset: reset admin access locally on the server.

Copy .env.example to .env on new machines. The existing SMTP and geocoding settings were migrated privately. Frontend configuration contains no SMTP credentials.

Endpoints: GET /api/health, GET/POST /api/properties, POST /api/enquiries, POST /api/location, POST /api/property-media, GET /api/property-media/:name.

Upload URLs remain /api/property-media/... and are proxied by the frontend. data/gd-homes.json stores listings, private advertiser contacts, enquiries and delivery status. data/property-media contains uploaded images/PDFs when present. Existing brochures and static property images stay in frontend/public.

Shared pure property types, prices, validation and nearby logic are in lib alongside server modules. They avoid duplicate business rules between frontend and backend.

Email notifications use Nodemailer. They include the exact property snapshot and customer details, use the configured office recipient and customer Reply-To, and record delivery status. Back up data before deployment. Run one backend instance with this file store. See ../README.md.

## Admin API and VPS deployment

The backend includes authenticated `/api/admin` routes for login/logout, dashboard data, property management, photo/PDF uploads, enquiry follow-up, email retry, CSV export and password changes. Admin sessions use HttpOnly cookies, trusted-origin checks and sign-in attempt limits. Draft and archived properties are excluded from public listings.

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` privately in the server environment or backend `.env`; `npm run admin:setup` can initialise them. Never commit `.env`, `data/`, customer enquiries, SMTP passwords or admin credentials.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the VPS update procedure. Pulling code does not configure private credentials or migrate local catalogue data. Preserve the VPS `.env` and `data/` directory, install dependencies and restart the existing backend service.

To set a chosen admin password securely from an interactive VPS terminal, run `npm run admin:password -- admin`. This writes a salted hash to that server's private `.env`; passwords are not accepted as command-line arguments. See DEPLOYMENT.md for lockout recovery and service restart steps.

## Live public catalogue updates

GET /api/catalogue-events is a public Server-Sent Events stream. It sends only a SHA-256 catalogue revision when published Jaipur listings change. No customer enquiries or private advertiser contacts are included. GET /api/catalogue-revision supplies the same revision for no-store polling fallback. A shared watcher checks the persisted catalogue every 1.5 seconds while visitors are connected, including writes from another worker sharing the data file.

On the VPS reverse proxy, keep buffering disabled for /api/catalogue-events, preserve text/event-stream responses and use a read timeout above the 20-second heartbeat interval. The API sends X-Accel-Buffering: no. Do not cache either endpoint. Frontend and backend must both be deployed; frontend rewrites proxy these paths to the configured BACKEND_URL.

## MongoDB Atlas

Atlas storage and existing-data migration are implemented. See [MONGODB-SETUP.md](./MONGODB-SETUP.md) for configuration, private backups, migration preview/import, GridFS media verification and cutover. Run npm run db:check and npm run db:migrate:preview before importing. Keep the real MONGODB_URI private in backend/.env.

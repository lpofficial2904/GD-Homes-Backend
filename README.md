# GD Homes backend

Independent Node.js 24 / Express API.

- npm install
- npm run dev: watch-mode API on port 4000.
- npm start: persistent API without watch mode.
- npm run typecheck
- npm test
- npm run email:verify: verify SMTP authentication without sending.

Copy .env.example to .env on new machines. The existing SMTP and geocoding settings were migrated privately. Frontend configuration contains no SMTP credentials.

Endpoints: GET /api/health, GET/POST /api/properties, POST /api/enquiries, POST /api/location, POST /api/property-media, GET /api/property-media/:name.

Upload URLs remain /api/property-media/... and are proxied by the frontend. data/gd-homes.json stores listings, private advertiser contacts, enquiries and delivery status. data/property-media contains uploaded images/PDFs when present. Existing brochures and static property images stay in frontend/public.

Shared pure property types, prices, validation and nearby logic are in lib alongside server modules. They avoid duplicate business rules between frontend and backend.

Email notifications use Nodemailer. They include the exact property snapshot and customer details, use the configured office recipient and customer Reply-To, and record delivery status. Back up data before deployment. Run one backend instance with this file store. See ../README.md.

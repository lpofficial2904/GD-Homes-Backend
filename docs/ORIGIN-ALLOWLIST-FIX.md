# Production browser origin repair

24 December 2026. The live POST /api/location with Origin: https://gdhomes.in and an empty JSON body returned 403 Request origin is not allowed on both public and API hosts. The body is deliberately invalid and creates no records. The API health endpoint returned 200. No real enquiry was submitted.

The API now explicitly trusts the two canonical HTTPS GD Homes browser origins and normalizes trusted configured URLs to origins (trimming whitespace and removing paths/trailing slashes). Invalid URLs, credentials in configuration URLs and non-HTTP schemes are ignored. Unknown and lookalike request origins remain rejected. Admin routes retain their additional exact origin/header/authentication checks. CORS preflight supports PATCH as well as the existing methods.

Eight focused security/settings tests and backend TypeScript passed. Production release must update/restart the actual backend service; no production files or environment were edited. Verify approved-origin preflight returns 204 and deliberately invalid location JSON returns 400 instead of origin 403 after release. Do not test by submitting real enquiries without authorization.

The supplied inline-script CSP and redirected reverse-geocoder connect-src notices are report-only; they do not cause the backend JSON 403. They remain separate CSP rollout work. No unsafe-inline wildcard or disabled origin protection was introduced.

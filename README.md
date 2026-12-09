# SecureStaff

Development scaffold for Secure Employee Management System. Not production-ready.

## Run locally
Use Node.js 22, copy `.env.example` to `.env.local`, configure the Supabase URL and publishable key, then run `npm install` and `npm run dev`. Never commit secrets. Dependency versions and build must be verified before deployment.

## Status
Initial landing page, authentication actions and RLS-backed read-only dashboard. CRUD, secure uploads, encryption, audit logging, session refresh, security tests and deployment remain pending. No real employee data should be used.

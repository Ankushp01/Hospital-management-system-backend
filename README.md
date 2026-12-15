# Hospital Management System — Backend

A modular monolithic REST API built with Node.js, Express 5, MongoDB, and Mongoose, hardened with JWT access/refresh token rotation, RBAC + resource-level authorization, concurrency-safe appointment slot reservation, and centralized Zod validation.

---

## 1. Technology Stack
* **Runtime & Framework:** Node.js (ES Modules), Express 5.1.0
* **Database & ODM:** MongoDB, Mongoose 8.16.0
* **Authentication & Security:** `jsonwebtoken`, `bcrypt`, `helmet`, `express-rate-limit`, `cookie-parser`, `cors`
* **Validation:** `zod`
* **File Uploads:** `multer` (2 MB limit, image MIME filter) + `cloudinary`

---

## 2. Architecture & Directory Structure

```text
src/
├── config/
│   ├── database.js          # MongoDB connection lifecycle
│   └── environment.js       # Startup env validation & CORS/cookie config
├── constants/
│   └── roles.js             # Roles, appointment statuses & state machine transitions
├── controllers/             # Thin HTTP handlers delegating to services
├── dtos/
│   └── index.js             # Explicit response DTOs (no password/token leaks)
├── middlewares/
│   ├── auth.middleware.js   # JWT Bearer / cookie verification
│   ├── authorize.middleware.js # Reusable RBAC middleware
│   ├── error.middleware.js  # Centralized 4-arg Express error handler
│   ├── multer.middleware.js # Safe temp file naming & MIME/size limits
│   ├── rateLimit.middleware.js
│   └── validate.middleware.js # Zod params/query/body validation
├── migrations/
│   ├── removeAppointmentTtl.js # Safe dry-run/execute TTL index removal
│   └── seedAdmin.js         # Explicit initial Admin provisioning script
├── models/                  # Mongoose schemas & partial unique indexes
├── routes/                  # Express routers
├── services/                # Business logic, ownership checks, slot concurrency
├── utils/                   # ApiError, ApiResponse, asyncHandler, cloudinary
├── validators/
│   └── schemas.js           # Zod schemas
├── app.js
└── server.js
```

---

## 3. Data Model & Relationships

```text
User (Auth Identity: email, passwordHash, refreshTokenHash, profession)
 ├── Patient Profile (userId -> User._id)
 ├── Doctor Profile  (userId -> User._id, specialization, availableSlots)
 └── Staff Profile   (userId -> User._id, work)

Appointment
 ├── patientId -> Patient._id
 ├── doctorId  -> Doctor._id
 └── Partial Unique Index: { doctorId: 1, date: 1, timeSlot: 1 }
     where status in ["Scheduled", "Confirmed"]

Medicine (Prescription)
 ├── doctorId      -> Doctor._id
 ├── patientId     -> Patient._id
 └── appointmentId -> Appointment._id (optional)
```

---

## 4. Authentication Flow
1. **Public Registration (`POST /api/v1/auth/register`):** Always creates a `Patient` account (any client-supplied role is ignored). Hashes password with `bcrypt`, stores SHA-256 hash of refresh token in `User.refreshTokenHash`, sets `HttpOnly` refresh cookie scoped to `/api/v1/auth`, and returns `{ user, accessToken }` DTO.
2. **Login (`POST /api/v1/auth/login`):** Verifies password, issues short-lived access token (`15m`) in JSON body and rotating refresh token (`7d`) in `HttpOnly` cookie.
3. **Refresh (`POST /api/v1/auth/refresh`):** Verifies refresh cookie, compares SHA-256 hash against `User.refreshTokenHash`, rotates both tokens. **Reuse of a previously rotated refresh token immediately revokes the active session.**
4. **Logout (`POST /api/v1/auth/logout`):** Clears `refreshTokenHash` in MongoDB and clears the `refreshToken` cookie.

---

## 5. Authorization & Permission Matrix

| Endpoint | Method | Allowed Roles | Resource / Ownership Policy |
| :--- | :--- | :--- | :--- |
| `/api/v1/auth/register` | `POST` | Public | Forces `Patient` role only |
| `/api/v1/auth/login` | `POST` | Public | Rate-limited |
| `/api/v1/auth/refresh` | `POST` | Cookie Holder | Rotates hashed refresh token |
| `/api/v1/auth/logout` | `POST` | Authenticated | Revokes own `refreshTokenHash` |
| `/api/v1/user/me` | `GET` | Authenticated | Own `UserDTO` + profile |
| `/api/v1/user/update` | `PATCH` | Authenticated | Own allowlisted profile fields |
| `/api/v1/user` | `GET` | `Admin` | Paginated `UserDTO` list (no secrets) |
| `/api/v1/user` | `POST` | `Admin` | Provision Doctor / Staff / Admin / Patient |
| `/api/v1/doctor` | `GET` | Public | Paginated `DoctorDTO` directory |
| `/api/v1/patient` | `GET` | `Admin`, `Staff`, `Doctor` | Doctors see only patients with appointments |
| `/api/v1/appointment` | `POST` | `Patient` | Resolves `Patient._id` from `req.user._id`; atomic unique slot |
| `/api/v1/appointment` | `GET` | `Patient`, `Doctor`, `Admin`, `Staff` | Scoped to own appointments (Patient/Doctor) |
| `/api/v1/appointment/:id` | `PUT/PATCH` | `Patient`, `Doctor`, `Admin` | Owner/assigned doctor; state machine validated |
| `/api/v1/appointment/:id` | `DELETE` | `Patient`, `Doctor`, `Admin` | Cancels appointment (`Cancelled`), preserves record |
| `/api/v1/prescription` | `POST` | `Doctor` | Requires active/prior appointment with patient |
| `/api/v1/prescription/:patientId?` | `GET` | `Patient`, `Doctor`, `Admin` | Patient sees own only; Doctor sees issued only |
| `/api/v1/prescription/:id` | `DELETE` | `Doctor`, `Admin` | Doctor can delete only own issued prescription |

---

## 6. Environment Configuration (MongoDB Atlas)
Copy `.env.example` to `.env` and fill in values (never commit `.env`):
* `MONGODB_URI`: MongoDB Atlas SRV connection string targeting `hospital_management`
* `TEST_MONGO_URI`: MongoDB Atlas SRV connection string targeting `hospital_management_test` (isolated from production)
* `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY`
* `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRY`
* `FRONTEND_URL` (comma-separated CORS allowlist, e.g. `http://localhost:5173`)
* `COOKIE_SECURE`, `COOKIE_SAME_SITE`

---

## 7. Local Setup, Atlas Initialization & Testing

**Windows PowerShell:**
```powershell
npm ci
Copy-Item .env.example .env
# Populate MONGODB_URI (hospital_management) and TEST_MONGO_URI (hospital_management_test) in .env

# 1. Initialize & verify all Atlas schema indexes (non-destructive)
npm run db:indexes

# 2. Provision initial Admin account
$env:ADMIN_EMAIL="admin@hospital.local"
$env:ADMIN_PASSWORD="StrongPassword123!"
$env:ADMIN_FULL_NAME="Hospital Administrator"
npm run seed:admin
Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD, Env:ADMIN_FULL_NAME

# 3. Run lint and unit + Atlas integration tests
npm run lint
npm test

# 4. Start API server
npm run dev
```

**Note on Legacy Migrations:**
Because `hospital_management` is a fresh database, **do not** run `migrate:ttl:exec` or `migrate:data:exec` on it. Those scripts are retained strictly for upgrading legacy databases if ever needed.

---

## 8. Production Deployment Checklist
- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none` (cross-origin) or `lax` (same-site), and strong 32+ char JWT secrets.
- Run `npm run db:indexes` against `hospital_management` before serving traffic.
- Provision the initial Admin using `npm run seed:admin` (never expose public Admin registration).

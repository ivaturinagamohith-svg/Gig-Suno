# GigSuno

GigSuno helps platform workers prepare grievance letters in supported Indian languages, attach evidence, and keep an account-based case history. The Bolo Live neo-brutalist interface is retained.

GigSuno does not contact platforms, receive live platform responses, guarantee outcomes, or provide legal advice. Workers submit complaints directly through support channels they verify in the platform's official app or website. An owner administrator records external submissions and outcomes only after verifying them. A case is marked resolved only after the worker confirms the recorded outcome.

## Features

- Worker registration and sign-in using an Indian mobile number or email.
- Owner-only sign-in; there is no public administrator registration.
- Voice and text grievance drafting, with the existing browser speech features.
- Private grievance records and JPG, PNG, and PDF evidence.
- Worker and owner case views, status history, internal owner notes, and case analytics.
- Manually verified external submission and response records; no simulated platform outcomes or invented contact details.

Browser speech recognition is provided by the browser's Web Speech implementation. Its audio processing and retention are controlled by the browser and its speech service, not by GigSuno.

## Requirements

- Node.js 20 or later and npm.
- Docker Desktop with Docker Compose for PostgreSQL, or a separately managed PostgreSQL database.

## Local setup (Windows PowerShell)

From the project directory:

```powershell
Copy-Item .env.example .env
```

Run this command twice. Use one generated value for `SESSION_SECRET` and the other as the URL-safe `POSTGRES_PASSWORD`:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
$rng.Dispose()
```

Edit `.env` and set `SESSION_SECRET` to a generated secret and `POSTGRES_PASSWORD` to a different random alphanumeric value. Set the same password in the local `DATABASE_URL` entry. Do not commit `.env` or share these values. The empty placeholders deliberately prevent Compose from starting until secrets are supplied.

Install dependencies and start PostgreSQL:

```powershell
npm ci
docker compose up -d postgres
```

Build the application, then initialize the single owner account. Use a unique password with at least 14 characters:

```powershell
npm run build
$env:OWNER_EMAIL = "owner@example.com"
$securePassword = Read-Host "Set owner password (14+ characters)" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:OWNER_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm run admin:init
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  Remove-Item Env:OWNER_EMAIL, Env:OWNER_PASSWORD -ErrorAction SilentlyContinue
}
```

Start the application:

```powershell
docker compose up --build -d gigsuno
```

Open [http://localhost:3000](http://localhost:3000). Database migrations are applied automatically at server startup. For hot reload during development, keep PostgreSQL running and use:

```powershell
npm run dev
```

This runs Vite on port 3000 and the API on port 3001. Stop the local containers with `docker compose down`; this preserves the named PostgreSQL and evidence volumes. To permanently erase stored records and evidence, remove those named volumes only after confirming the data is no longer needed.

## Owner account

Initialize the owner once with `npm run admin:init`. The command requires `OWNER_EMAIL` and `OWNER_PASSWORD` in the process environment and refuses to create a second owner. There is no public owner-registration endpoint. Store the owner credentials securely and use the Owner Portal link on the sign-in page.

## Security and data handling

- PostgreSQL stores worker accounts, grievances, status events, external records, audit entries, and sessions.
- Passwords are hashed; authentication uses server-side PostgreSQL sessions with HTTP-only, same-site cookies.
- Worker APIs scope grievance and evidence access to the signed-in worker. Owner APIs require the owner role.
- Mutating browser requests must have the configured same-origin `Origin`.
- Uploads are limited to 10 MB per file and accepted only when JPG, PNG, or PDF content signatures match. Evidence files are stored outside the web root.
- Configure HTTPS at the reverse proxy in production and set `TRUST_PROXY=true` only when the application is behind a trusted proxy. `APP_ORIGIN` must match the browser-facing origin.
- Do not expose PostgreSQL to the public internet. The Compose database port is bound to localhost for local development.

The previous prototype's browser-local grievance data is not automatically imported into the account database. Export or retain any records you need before replacing that prototype.

## Tests and checks

Start the app and PostgreSQL first, then run the browser checks. Set `CHROME_PATH` if Chrome is installed somewhere other than the default Windows location:

```powershell
npm run build
npm test
```

The API integration checks create and remove test workers, a test grievance, and a test evidence file. Run them only against a dedicated database with `test` in its name. With the Compose PostgreSQL service running, create a separate test database and change the `DATABASE_URL` in `.env` to use it:

```powershell
docker compose exec postgres createdb -U gigsuno gigsuno_test
```

Stop the production-mode app container if it is running, initialize an owner in the test database, and run the local API and Vite server with `npm run dev`. In a second terminal, set the owner credentials and test database URL for the integration test:

```powershell
$env:TEST_DATABASE_URL = "postgresql://gigsuno:YOUR_URL_SAFE_POSTGRES_PASSWORD@127.0.0.1:5433/gigsuno_test"
$env:TEST_OWNER_EMAIL = "owner@example.test"
$env:TEST_OWNER_PASSWORD = Read-Host "Test owner password"
npm run test:api
Remove-Item Env:TEST_DATABASE_URL, Env:TEST_OWNER_EMAIL, Env:TEST_OWNER_PASSWORD
```

`DATABASE_URL` loaded from `.env` must name the same test database. Do not point either URL at production or a database containing user data. Restore `.env` to the regular database name before starting the Compose app.

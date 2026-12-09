# GigSuno

**Your Voice. Your Rights. Your Grievance.**

GigSuno is an independent, multilingual grievance-support prototype designed to help platform workers prepare structured grievance letters in supported Indian languages, attach evidence, and maintain an account-based case history.

The **Bolo Live** experience uses a bold neo-brutalist interface with voice-first and text-based grievance drafting.

> GigSuno helps workers prepare, organise and track grievances. It does not contact platforms, guarantee refunds or outcomes, receive live platform responses, or provide legal advice. Workers submit complaints directly through support channels they verify in the platform's official app or website.

An owner administrator records external submissions and outcomes only after verification. A case is marked resolved only after the worker confirms the recorded outcome.

## Project status

GigSuno is an early-stage independent product prototype.

It demonstrates a proposed workflow for multilingual grievance preparation and owner-reviewed case tracking. It is not an official grievance channel and is not currently integrated with external gig platforms.

## Features

### Worker portal

- Worker registration and sign-in using an Indian mobile number or email.
- Account-based worker grievance history.
- Voice and text grievance drafting.
- Browser-based speech features where supported.
- Grievance preparation in supported Indian languages.
- JPG, PNG and PDF evidence attachments.
- Grievance details, status history and case tracking.
- Worker access restricted to their own grievance records.

### Owner administration

- Owner-only sign-in; no public administrator registration.
- Owner review of worker grievances.
- Grievance status and priority management.
- Private internal owner notes.
- Evidence and case-history review.
- Manual recording of verified external submissions.
- Recording of platform responses and external outcomes.
- Case analytics and administrative records.
- Resolution recorded only after worker confirmation.

### Recruiter Admin Demo

GigSuno includes an Admin Demo that allows recruiters and visitors to explore the proposed administrative workflow.

The demo provides:
- A separate recruiter demo session.
- Fictional worker and grievance records.
- Case Control dashboard.
- Grievance and worker views.
- Sample case statuses.
- Analytics and CSV export functionality.
- Demo reset and refresh controls.
- An individual grievance review interface.

All demo records are fictional and are intended for demonstration purposes. Demo access is separate from the private owner-admin account and must not expose real worker records or private owner information.

Demo activity must not be interpreted as an actual submission to an external platform.

## Grievance workflow

The intended GigSuno workflow is:

1. A worker describes a workplace issue using voice or text.
2. GigSuno helps prepare a structured grievance.
3. The worker reviews the grievance and supporting information.
4. The worker saves the grievance to their GigSuno account.
5. The owner administrator reviews the case.
6. The administrator may request additional information.
7. The worker submits the complaint directly through a verified official platform support channel.
8. The administrator records the external submission after verifying it.
9. The administrator records the actual platform response and outcome.
10. A case is marked resolved only after the worker confirms the recorded outcome.

**Important:** Saving a grievance in GigSuno does not submit it to an external platform.

## Technology and architecture

GigSuno's documented application architecture includes:

- A browser-based worker and owner interface.
- A backend API.
- PostgreSQL for application records.
- Server-side authentication and sessions.
- Private evidence-file storage.
- Browser Web Speech functionality for voice input.

Add the exact frontend framework, backend framework, programming languages, styling tools and testing libraries used in the repository here. Verify these against the actual project dependencies before listing them.

### High-level architecture

```mermaid
flowchart TD
    A[Worker Browser] --> B[GigSuno Frontend]
    C[Owner Browser] --> B
    B --> D[Backend API]
    D --> E[Authentication and Sessions]
    D --> F[PostgreSQL Database]
    D --> G[Evidence Validation and Storage]
    D --> H[Grievance and Status Management]
```

The browser's speech recognition is provided by the browser's Web Speech implementation. Its audio processing and retention are controlled by the browser and its speech service, not by GigSuno.

## Requirements

- Node.js 20 or later.
- npm.
- Docker Desktop with Docker Compose for PostgreSQL, or a separately managed PostgreSQL database.

## Local setup — Windows PowerShell

Run the following commands from the project directory.

### 1. Create the environment file

```powershell
Copy-Item .env.example .env
```

### 2. Generate secure secrets

Run the following commands to generate one random value:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
$rng.Dispose()
```

Run this again to generate a second value.

Use one generated value for `SESSION_SECRET` and a different URL-safe value for `POSTGRES_PASSWORD`.

Edit `.env` and configure:

- `SESSION_SECRET`
- `POSTGRES_PASSWORD`
- `DATABASE_URL`
- Any other required application settings.

The password in `DATABASE_URL` must match the configured PostgreSQL password.

Do not commit `.env`, share secrets or place credentials in frontend code.

### 3. Install dependencies

```powershell
npm ci
```

### 4. Start PostgreSQL

```powershell
docker compose up -d postgres
```

### 5. Build the application

```powershell
npm run build
```

### 6. Initialize the owner account

The owner account is initialized through a controlled command. There is no public owner-registration endpoint.

Use a unique password with at least 14 characters.

```powershell
$env:OWNER_EMAIL = "owner@example.com"

$securePassword = Read-Host "Set owner password (14+ characters)" -AsSecureString

$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $env:OWNER_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    npm run admin:init
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    Remove-Item Env:OWNER_EMAIL, Env:OWNER_PASSWORD -ErrorAction SilentlyContinue
}
```

### 7. Start the application

```powershell
docker compose up --build -d gigsuno
```

Open:

[http://localhost:3000](http://localhost:3000)

Database migrations are applied automatically at server startup.

### Development mode

For hot reload during development, keep PostgreSQL running and execute:

```powershell
npm run dev
```

This runs Vite on port 3000 and the API on port 3001.

### Stopping the local containers

```powershell
docker compose down
```

This preserves the named PostgreSQL and evidence volumes.

To permanently erase stored records and evidence, remove those named volumes only after confirming the data is no longer needed.

## Owner account

Initialize the owner once using:

```powershell
npm run admin:init
```

The command requires `OWNER_EMAIL` and `OWNER_PASSWORD` in the process environment and refuses to create a second owner.

There is no public owner-registration endpoint.

Store owner credentials securely and use the Owner Portal link on the sign-in page.

## Security and data handling

The documented application security measures include:

- PostgreSQL stores worker accounts, grievances, status events, external records, audit entries and sessions.
- Passwords are hashed.
- Authentication uses server-side PostgreSQL sessions with HTTP-only, same-site cookies.
- Worker APIs scope grievance and evidence access to the signed-in worker.
- Owner APIs require the owner role.
- Mutating browser requests must have the configured same-origin `Origin`.
- Uploads are limited to 10 MB per file.
- Accepted evidence formats are JPG, PNG and PDF, validated against file content signatures.
- Evidence files are stored outside the web root.
- PostgreSQL is not intended to be exposed to the public internet.
- The Compose database port is bound to localhost for local development.

### Production configuration

- Configure HTTPS at the reverse proxy.
- Set `TRUST_PROXY=true` only when the application is behind a trusted proxy.
- Ensure `APP_ORIGIN` matches the browser-facing origin.
- Protect database credentials and session secrets.
- Do not expose private evidence files or owner credentials.

### Existing prototype data

The previous prototype's browser-local grievance data is not automatically imported into the account database.

Export or retain any records you need before replacing that prototype.

## Tests and checks

Start the application and PostgreSQL before running the checks.

Set `CHROME_PATH` if Chrome is installed somewhere other than the default Windows location.

### Build and standard tests

```powershell
npm run build
npm test
```

### API integration tests

The API integration checks create and remove test workers, a test grievance and a test evidence file.

Run them only against a dedicated database with `test` in its name.

With the Compose PostgreSQL service running, create a separate test database:

```powershell
docker compose exec postgres createdb -U gigsuno gigsuno_test
```

Stop the production-mode application container if it is running.

Initialize an owner in the test database and run the local API and Vite server with:

```powershell
npm run dev
```

In a second terminal, configure the test database and owner credentials:

```powershell
$env:TEST_DATABASE_URL = "postgresql://gigsuno:YOUR_URL_SAFE_POSTGRES_PASSWORD@127.0.0.1:5433/gigsuno_test"

$env:TEST_OWNER_EMAIL = "owner@example.test"

$env:TEST_OWNER_PASSWORD = Read-Host "Test owner password"

npm run test:api

Remove-Item Env:TEST_DATABASE_URL, Env:TEST_OWNER_EMAIL, Env:TEST_OWNER_PASSWORD
```

`DATABASE_URL` loaded from `.env` must name the same test database.

Do not point either URL at production or a database containing user data.

Restore `.env` to the regular database name before starting the Compose application.

## Deployment and demo availability

The GitHub Pages URL is used as a portfolio-facing demonstration of GigSuno.

GitHub Pages is static hosting. It does not itself run the Node.js backend or PostgreSQL database described in the local setup.

The full-stack application requires an appropriate backend and database deployment environment.

Do not assume that local backend features, secure database sessions or private evidence storage are available on a static hosting deployment unless the required services have actually been deployed and configured.

## Project motivation

GigSuno is based on the idea that platform workers should have a way to explain workplace issues clearly, organise supporting evidence and maintain a record of their grievances.

The project explores how multilingual and voice-first interaction can make grievance preparation more accessible.

## Disclaimer

GigSuno is an independent, early-stage product prototype. It is not affiliated with or officially endorsed by any gig platform.

It does not provide legal advice, guarantee refunds or outcomes, or submit complaints to external platforms on a worker's behalf.

Workers should use official platform support channels and avoid uploading passwords, OTPs, PINs or other sensitive authentication information.

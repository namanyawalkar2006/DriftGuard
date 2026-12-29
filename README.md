# DriftGuard

DriftGuard is a zero-login, browser-based AWS cost and IAM blast-radius simulator built with Next.js, TypeScript, and Tailwind CSS.

## Run locally

```powershell
cd C:\Users\Asus\driftguard
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production checks

```powershell
npm run lint
npm run build
npm start
```

Both lint and production build should complete without errors.

## AWS Amplify Hosting

The repository includes `amplify.yml` for Next.js Hosting builds:

```yaml
frontend:
  preBuild: npm ci
  build: npm run build
  artifacts: .next
```

DriftGuard is fully client-side. Amplify does not require any AWS credentials,
API keys, or secret environment variables. Region query parameters such as
`?region=us-east-1` are preserved by standard Next.js routing and should not
require a SPA rewrite rule.

## Three-minute demo

1. Start on the **Amplify write loop** preset.
2. Leave the traffic slider at `250,000 req/day`.
3. Optionally choose **Upload file** and select a local `.ts`, `.tsx`, `.js`, `.jsx`, `.json`, or `.tf` file (100 KB maximum).
4. Point out the public API, recursive write loop, red blast-radius path, and large DynamoDB spend.
5. Open **View exact formula** to show the deterministic unit math.
6. Click **Apply patch**.
7. Point out owner authorization, the DynamoDB/Lambda edge removal, the 10-record circuit breaker, and lower monthly estimate.
8. Open **View applied patch** or **Copy hardened code** for the remediation artifact.
9. Use the share button to copy the report URL.

## Shared reports

The share button creates a `/report/<id>` URL. The report payload contains the preset, traffic,
patch state, filename, source excerpt, and creation timestamp directly in the link. It does not
depend on a database or login and can be opened on another device.

## Architecture

- `src/lib/pricingEngine.ts`: deterministic AWS cost arithmetic
- `src/lib/iamAnalyzer.ts`: local IAM and recursive-loop risk detection
- `src/lib/presets.ts`: three built-in vulnerable and hardened configurations
- `src/app/page.tsx`: zero-login simulator dashboard
- `src/app/globals.css`: Railway Night Mode design system

No AWS credentials, API keys, LLM calls, or third-party services are required.

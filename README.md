<p align="center">
  <img src="apps/dashboard/public/brand/hocus-badge.png" alt="Hocus — Form Filler W.E. · AutoApply Pro" width="460" />
</p>

# Hocus — AutoApply Pro

**Smart Job Application Autofill Platform** consisting of a standalone React/TypeScript web dashboard, an Express/MongoDB REST backend, a shared confidence-based autofill engine, and a Chrome Manifest V3 extension.

Save your career details once, upload tailored PDF/DOCX resumes, and autofill supported job applications with confidence scoring, automatic resume attachment, and application tracking.

---

## Screenshots

### Chrome Extension Popup & Account Pairing
![Settings & Chrome Extension Popup](docs/screenshots/dashboard-settings-extension.png)

### Personal Information Management
![Personal Information](docs/screenshots/dashboard-profile.png)

### Resume Manager
![Resume Manager](docs/screenshots/dashboard-resumes.png)

### Education, Work Experience & Skills
| Education Management | Work Experience |
| --- | --- |
| ![Education Management](docs/screenshots/dashboard-education.png) | ![Work Experience](docs/screenshots/dashboard-experience.png) |

| Skills & Certifications |
| --- |
| ![Skills & Certifications](docs/screenshots/dashboard-skills.png) |

---

## Key Features

### 1. Web Dashboard (`apps/dashboard`)
- **Authentication & Security**: Register, login, logout (server-side JWT `jti` revocation), forgot/reset password, password rotation, and protected routes.
- **Dashboard Overview**: Live counters for resumes, profile status, tracked applications, autofill activity, recent resumes, and extension connection status.
- **Career Profile Modules**:
  - **Personal Info**: Names, emails, phones, date of birth, gender, full address, LinkedIn, GitHub, portfolio, headline, and summary.
  - **Education**: Multiple degrees with institution, specialization, start/graduation years, CGPA/percentage, and current study flag.
  - **Work Experience**: Multiple roles with employment type, dates, currently working toggle, descriptions, and bullet responsibilities.
  - **Skills & Certifications**: Categorized across technical skills, programming languages, frameworks, cloud technologies, databases, soft skills, certifications, and spoken languages.
- **Resume Manager**:
  - Upload multiple PDF & DOCX resumes (validated by file magic bytes & DOCX structure checks up to 5 MB).
  - Preview PDFs inline, download, rename, categorize by target job role, tag matching keywords, mark a default resume, and select active resumes.
  - Optional resume parsing (`pdf-parse` + `mammoth`, with optional `OPENAI_API_KEY` enhancement) presenting an explicit merge-confirmation dialog—existing user info is never overwritten automatically.
- **Application Tracking & Analytics**: Funnel counters (`interested`, `applied`, `assessment`, `interview`, `selected`, `rejected`, `withdrawn`), search/status filtering, recruiter contacts, resume snapshot, and notes.
- **Editorial Dark/Light Theme & Local-Only Mode**: Default matte charcoal (`#222222`) and bone (`#DADAD6`) UI with light mode toggle and IndexedDB local-only mode.

### 2. Chrome Extension — Manifest V3 (`apps/extension`)
- **Minimum Permissions**: Requests only `storage`, `activeTab`, and `scripting`, plus `host_permissions` for the local API and explicit supported job-site `content_scripts`.
- **Automatic Startup & Offline-First Mode**:
  - Restores `ON`/`OFF` badge state and performs silent background sync on Chrome startup (`chrome.runtime.onStartup`).
  - Built-in **Profile** tab and IndexedDB resume storage inside the popup allow offline autofill directly inside Chrome without needing a running backend.
- **ON / OFF Power Switch & 3 Start Triggers**:
  - **Page Button**: Displays a floating `HOCUS · FILL APPLICATION` dock on supported forms.
  - **Auto-Fill**: Automatically fills detected forms on page load (never auto-submits).
  - **Popup Only**: Runs manually when clicked from the extension popup (and works on custom career portals via `activeTab`).
- **Smart Form Detection & Autofill Engine (`packages/autofill-engine`)**:
  - Matches inputs, textareas, selects, and radio buttons using labels, placeholders, `aria-label`, `autocomplete`, `name`/`id`, and `data-*` attributes with confidence thresholding (`0.65` default).
  - Skips CAPTCHA/OTP fields and third-party contacts (e.g. recruiter/reference fields), dispatches framework-compatible `input`/`change`/`blur` events, and watches dynamic multi-step forms with `MutationObserver`.
  - **Smart Resume Selector**: Recommends the best resume using role category + keyword matching while visibly displaying the selected file.
  - **Automatic Resume Attachment**: Uses browser-standard `DataTransfer` + `File` APIs to attach PDF/DOCX resumes and flags manual fallback when blocked.

### 3. Supported Platforms (`packages/autofill-engine/src/adapters`)
Dedicated adapters with fallback to `generic.ts`:
- `linkedin.ts` (LinkedIn Jobs / Easy Apply)
- `indeed.ts` (Indeed Apply)
- `naukri.ts` (Naukri)
- `internshala.ts` (Internshala)
- `wellfound.ts` (Wellfound)
- `greenhouse.ts` (Greenhouse)
- `lever.ts` (Lever)
- `workday.ts` (Workday)
- `generic.ts` (Company career portals & standard HTML forms)

> *Note: Platform adapters are verified against local HTML DOM fixtures and Chromium E2E fixtures rather than live authenticated third-party production portals.*

---

## Monorepo Architecture

```text
Hocus/
├── apps/
│   ├── backend/          # Node.js + Express + TypeScript + Mongoose REST API
│   ├── dashboard/        # React 19 + Vite + TypeScript + Tailwind CSS dashboard
│   └── extension/        # Chrome Manifest V3 popup, worker, bridge & content scripts
├── packages/
│   ├── autofill-engine/  # Field matching, DOM filler, resume selector, adapters
│   ├── shared-types/     # Shared TypeScript interfaces & DTOs
│   └── validation/       # Shared Zod validation schemas
├── docs/
│   ├── screenshots/      # Dashboard & extension screenshots
│   ├── architecture.md
│   ├── api-documentation.md
│   ├── extension-setup.md
│   └── development-log.md
├── tests/                # Vitest unit/integration & Playwright E2E suites
├── docker-compose.yml
├── start-hocus.bat
├── stop-hocus.bat
├── enable-windows-autostart.bat
├── disable-windows-autostart.bat
└── package.json
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20`
- **MongoDB** running on `127.0.0.1:27017` (or use `docker compose up -d mongodb`)

### 1. Install & Build
```bash
npm install
npm run build
```
*(In Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.)*

### 2. Environment Configuration
Copy `.env.example` to `.env` if customizing secrets or ports:
```bash
cp .env.example .env
```

### 3. Run the Platform
- **Windows 1-Click Launcher**: Double-click `start-hocus.bat` (starts Backend on `:4000`, Dashboard on `:5173`, and opens the dashboard). Use `stop-hocus.bat` to stop them.
- **Windows Silent Auto-Start**: Double-click `enable-windows-autostart.bat` once to start Backend and Dashboard silently on Windows login (`disable-windows-autostart.bat` removes it).
- **Terminal**:
  ```bash
  npm run dev
  ```
- **Docker Compose**:
  ```bash
  docker compose up -d --build
  ```

### 4. Load the Chrome Extension
1. Open `chrome://extensions` in Google Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select **`apps/extension/dist`**.
3. Pin **Hocus — AutoApply Pro** to the Chrome toolbar.
4. Use the popup **Profile** tab directly offline, or open `http://localhost:5173/settings` → **Connect / Re-pair Extension** to sync with your dashboard account.

---

## Testing & Verification

```bash
# Typecheck all 6 workspaces
npm run typecheck

# Run Vitest unit, backend API, security & adapter suites
npm test

# Run Playwright Chromium E2E tests (Dashboard + unpacked MV3 extension)
npm run test:e2e
```

---

## Documentation
- [Architecture Overview](docs/architecture.md)
- [REST API Documentation](docs/api-documentation.md)
- [Chrome Extension Setup Guide](docs/extension-setup.md)
- [Development Log](docs/development-log.md)

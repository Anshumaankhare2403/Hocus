# AutoApply Pro — Architecture

## 1. Monorepo Layout

AutoApply Pro uses npm workspaces to separate applications from reusable packages:

- `apps/dashboard`: React 19 + TypeScript + Vite + Tailwind CSS SaaS dashboard for managing personal details, education, work experience, skills, resumes, applications, and extension pairing.
- `apps/extension`: Chrome Manifest V3 extension (`popup.html`, `background.js`, `dashboardBridge.js`, `content.js`) with `chrome.storage.local` and Extension IndexedDB resume storage.
- `apps/backend`: Node.js + Express + TypeScript REST API backed by MongoDB (Mongoose) and filesystem resume storage outside the web root.
- `packages/shared-types`: Shared TypeScript contracts across backend, dashboard, extension, and autofill engine.
- `packages/validation`: Shared Zod validation schemas for API payloads and React Hook Form inputs.
- `packages/autofill-engine`: Pure TypeScript DOM form scanner, confidence-weighted field matcher, React-safe input/select event dispatcher, `MutationObserver` dynamic watcher, `DataTransfer` resume attachment module, smart resume selector, and platform adapters.

## 2. Data Flow & Security Architecture

```mermaid
flowchart LR
  User["User (Web Dashboard)"] -->|"HTTPS / JWT (scope: dashboard)"| API["Express API + Zod + Mongoose"]
  API --> DB["MongoDB (autoapply_pro)"]
  API --> Disk["Protected Upload Storage (UUID files)"]
  User -->|"IndexedDB (Local-Only / Cache)"| IDB["Browser IndexedDB"]
  User -->|"POST /api/extension/connect -> window.postMessage"| Bridge["Extension Dashboard Bridge"]
  Bridge --> BG["Extension Service Worker (background.js)"]
  BG -->|"Scoped JWT (scope: extension)"| API
  BG -->|"chrome.scripting.executeScript (activeTab)"| Content["Autofill Content Script (content.js)"]
  Content --> Page["Active Job Application Tab"]
```

### Key Architectural Guarantees
- **Standalone Isolation**: Independent MongoDB database (`autoapply_pro`), JWT auth, and API backend with zero external or legacy dependencies.
- **Least-Privilege Extension Permissions**: Requests only `storage`, `activeTab`, and `scripting`, plus `host_permissions` scoped to the AutoApply Pro API origin. Content scripts never read unrelated tabs silently.
- **Scoped Tokens**: Dashboard tokens (`scope: 'dashboard'`) manage account data; Extension tokens (`scope: 'extension'`) can read profile/resumes, download resumes, log field-count activity, and save user-confirmed applications, while destructive account routes reject extension-scoped tokens with HTTP `403`.
- **Safe Autofill**: Fields below the confidence threshold (`0.65` default), CAPTCHA/OTP inputs, and third-party contacts (recruiter/reference fields) are never guessed or filled. Forms are never auto-submitted.
- **User-Controlled Storage**: Users can enable **Local-Only Mode** to store drafts and resumes solely inside browser/extension IndexedDB.

# AutoApply Pro — REST API Documentation

Base URL: `http://localhost:4000/api`

All private endpoints require `Authorization: Bearer <jwt>`.

## Health
- `GET /api/health` — Returns `{ status, service, database, uptimeSeconds }`.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — `{ name, email, password }` → `201 { token, user }`. Password requires ≥8 chars with upper, lower, and digit.
- `POST /api/auth/login` — `{ email, password }` → `200 { token, user }`.
- `POST /api/auth/logout` — Revokes the active JWT `jti` immediately in MongoDB `RevokedToken` (TTL-indexed).
- `POST /api/auth/forgot-password` — `{ email }` → `200 { message }` (includes `devResetPreview` only when `NODE_ENV !== 'production'` and `ALLOW_DEV_EMAIL_PREVIEW !== 'false'`).
- `POST /api/auth/reset-password` — `{ token, password }` → resets password and increments `tokenVersion` to invalidate existing sessions.
- `GET /api/auth/me` — Returns `{ user }` (`scope: dashboard`).
- `PUT /api/auth/settings` — `{ name?, themePreference?, localOnlyMode? }` → `200 { user }`.
- `PUT /api/auth/password` — `{ currentPassword, newPassword }` → rotates `tokenVersion` and returns fresh `{ token }`.

## Overview
- `GET /api/overview` — Returns `{ stats }` (`totalResumes`, `activeProfiles`, `applicationsTracked`, `autofillActions`, `totalFieldsFilled`, `extensionConnected`, `recentResumes`, `recentApplications`, `recentActivity`).

## Personal Profile (`/api/profile`)
- `GET /api/profile` — Returns `{ profile }`.
- `PUT /api/profile` — Upserts personal contact, address, and URL details.
- `DELETE /api/profile` — Clears the personal profile (`scope: dashboard` only).

## Education (`/api/education`)
- `GET /api/education` — List all education records.
- `POST /api/education` — Create record (`institution`, `degree`, `specialization`, `startYear`, `graduationYear`, `score`, `scoreType`, `isCurrent`).
- `PUT /api/education/:id` — Update record.
- `DELETE /api/education/:id` — Delete record.

## Work Experience (`/api/experience`)
- `GET /api/experience` — List all work experience records.
- `POST /api/experience` — Create record.
- `PUT /api/experience/:id` — Update record.
- `DELETE /api/experience/:id` — Delete record.

## Skills & Certifications (`/api/skills`)
- `GET /api/skills` — List all skills, certifications, and languages.
- `POST /api/skills` — Create item (`technical`, `programming_language`, `framework`, `cloud`, `database`, `soft_skill`, `certification`, `language`).
- `PUT /api/skills/:id` — Update item.
- `DELETE /api/skills/:id` — Delete item.

## Resumes (`/api/resumes`)
- `GET /api/resumes` — List resume metadata.
- `POST /api/resumes/upload` — `multipart/form-data` (`file`, `title?`, `category?`, `keywords?`, `isDefault?`, `parse?`). Validates PDF (`%PDF-`) and DOCX (`PK\x03\x04` + `[Content_Types].xml` + `word/document.xml`) signatures up to 5 MB.
- `GET /api/resumes/:id` — Returns metadata JSON (or streams file when `?download=1`).
- `GET /api/resumes/:id/download` — Streams file with `X-Content-Type-Options: nosniff` (`?preview=1` uses `inline`).
- `PUT /api/resumes/:id` — Rename or update `category` / `keywords`.
- `PUT /api/resumes/:id/default` — Marks resume as default.
- `POST /api/resumes/:id/parse` — Extracts text in memory and returns `parsedPreview` without modifying profile.
- `DELETE /api/resumes/:id` — Deletes DB metadata and stored file.

## Applications (`/api/applications`)
- `GET /api/applications` — Lists applications (`?status=...&q=...`).
- `POST /api/applications` — Creates application entry.
- `PUT /api/applications/:id` — Updates application entry.
- `DELETE /api/applications/:id` — Deletes application entry.

## Chrome Extension (`/api/extension`)
- `POST /api/extension/connect` — Issues a scoped `extension` JWT and updates `extensionConnectedAt`.
- `POST /api/extension/disconnect` — Disconnects extension and revokes extension token if called by extension.
- `GET /api/extension/profile` — Returns `{ profile, education, experience, skills }`.
- `GET /api/extension/resumes` — Returns `{ resumes }`.
- `GET /api/extension/resumes/:id/download` — Streams resume bytes for `DataTransfer` attachment.
- `POST /api/extension/activity` — Logs aggregate field fill counts and updates resume usage counters.

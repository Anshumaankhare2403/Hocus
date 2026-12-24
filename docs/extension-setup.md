# AutoApply Pro — Chrome Extension Setup & Usage Guide

## 1. Build the Extension

From the repository root:

```bash
npm install
npm run build
```

This compiles `@autoapply/shared-types`, `@autoapply/validation`, `@autoapply/autofill-engine`, and outputs the unpacked Manifest V3 extension bundle to `apps/extension/dist/`.

## 2. Load Unpacked in Google Chrome

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `apps/extension/dist`.
4. Pin **AutoApply Pro** to the Chrome toolbar for quick access.

## 3. Pair with the Web Dashboard

1. Start MongoDB, Backend (`http://localhost:4000`), and Dashboard (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
2. Register or sign in on the Dashboard (`http://localhost:5173`) and complete your Personal Info, Education, Experience, Skills, and Resumes.
3. Navigate to **Settings** -> **Chrome Extension Pairing** -> click **Connect / Re-pair Extension**.
4. The Dashboard bridge automatically sends the scoped extension token to the extension. Alternatively, copy the token shown in Settings and paste it inside the Extension Popup **Settings** tab.

## 4. Autofilling a Job Application

1. Navigate to a supported job application page (LinkedIn, Indeed, Naukri, Internshala, Wellfound, Greenhouse, Lever, Workday, or a standard company career form).
2. Click the **AutoApply Pro** toolbar icon.
3. Review the detected platform, click **Scan Form** if you want a field count preview, and verify the **Selected Resume** (auto-suggested from job title/keywords or chosen manually).
4. Click **Autofill Application**.
5. Review all green-highlighted filled fields and any amber-highlighted fields requiring manual attention, verify your attached resume, and submit the application manually on the site.
6. Optionally click **Save to Application Tracker** in the popup to record the opportunity in your dashboard.

## 5. Privacy & Local-Only Mode

- The extension requests only `storage`, `activeTab`, and `scripting`, plus `host_permissions` for the local backend API.
- Unrelated tabs are never read or modified.
- Enable **Local-Only Mode** in Extension Settings (and/or upload a local PDF/DOCX into Extension IndexedDB) to autofill forms and attach resumes with zero cloud calls.

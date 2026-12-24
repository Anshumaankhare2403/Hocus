import type { AutofillRunReport, ExtensionBundle, ResumeMetadata } from '@autoapply/shared-types';
import {
  detectPlatformAdapter,
  executeAutofillWithAdapter,
  observeDynamicForms,
  scanFormWithAdapter,
  selectBestResume,
} from '@autoapply/autofill-engine';
import type { ExtensionLaunchMode, ExtensionSettings } from './storage/extensionStorage';

declare global {
  interface Window {
    __autoapplyContentInitialized?: boolean;
  }
}

const FLOATING_HOST_ID = 'hocus-autoapply-floating-root';

if (!window.__autoapplyContentInitialized) {
  window.__autoapplyContentInitialized = true;

  let lastBundle: ExtensionBundle | null = null;
  let lastConfidence = 0.65;
  let stopObserver: (() => void) | null = null;
  let autoFilledUrl: string | null = null;

  function base64ToUint8Array(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function removeFloatingDock() {
    document.getElementById(FLOATING_HOST_ID)?.remove();
  }

  async function runAutofillFlow(
    bundle: ExtensionBundle,
    selectedResumeId: string | null,
    settings: Partial<ExtensionSettings>
  ): Promise<AutofillRunReport> {
    const adapter = detectPlatformAdapter(window.location.href, document);
    const jobCtx = adapter.extractJobContext(window.location.href, document);

    let chosenResume: ResumeMetadata | null =
      bundle.resumes.find((r) => r.id === selectedResumeId) ||
      bundle.resumes.find((r) => r.isDefault) ||
      bundle.resumes[0] ||
      null;

    if (settings.autoSelectResume !== false && bundle.resumes.length > 0) {
      const rec = selectBestResume(bundle.resumes, {
        jobTitle: jobCtx.jobTitle,
        pageTitle: document.title,
        url: window.location.href,
        bodySnippet: document.body?.textContent?.slice(0, 1500) || '',
      });
      if (rec.resume) chosenResume = rec.resume;
    }

    let resumeFile: { filename: string; mimeType: string; bytes: Uint8Array } | null = null;
    if (chosenResume) {
      const fileRes = await chrome.runtime
        .sendMessage({ type: 'FETCH_RESUME_BYTES', resumeId: chosenResume.id })
        .catch(() => null);
      if (fileRes?.ok) {
        resumeFile = {
          filename: fileRes.filename,
          mimeType: fileRes.mimeType,
          bytes: base64ToUint8Array(fileRes.bytesBase64),
        };
      }
    }

    const threshold = settings.confidenceThreshold ?? 0.65;
    lastBundle = bundle;
    lastConfidence = threshold;

    const report = executeAutofillWithAdapter(
      document,
      window.location.href,
      bundle,
      adapter,
      {
        confidenceThreshold: threshold,
        highlightFields: settings.highlightFields ?? true,
        resumeFile,
      }
    );

    if (!stopObserver && document.body) {
      stopObserver = observeDynamicForms(document.body, () => {
        if (!lastBundle) return;
        const activeAdapter = detectPlatformAdapter(window.location.href, document);
        executeAutofillWithAdapter(
          document,
          window.location.href,
          lastBundle,
          activeAdapter,
          { confidenceThreshold: lastConfidence, highlightFields: true }
        );
      });
    }

    void chrome.runtime
      .sendMessage({
        type: 'LOG_ACTIVITY',
        payload: {
          platform: report.platform,
          domain: window.location.hostname || 'local',
          jobTitle: report.jobTitleGuess || document.title.slice(0, 120),
          companyName: report.companyNameGuess || '',
          fieldsDetected: report.totalDetected,
          fieldsFilled: report.filledCount,
          manualAttentionCount: report.manualAttentionCount,
          resumeId: chosenResume?.storageMode === 'cloud' ? chosenResume.id : null,
          resumeAttached: report.resumeAttach.attached,
        },
      })
      .catch(() => undefined);

    return report;
  }

  function mountFloatingButton(
    bundle: ExtensionBundle,
    selectedResumeId: string | null,
    settings: Partial<ExtensionSettings>,
    statusText?: string
  ) {
    if (!document.body) return;
    removeFloatingDock();

    const host = document.createElement('div');
    host.id = FLOATING_HOST_ID;
    host.style.cssText =
      'position:fixed;bottom:18px;right:18px;z-index:2147483646;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;';

    const shadow = host.attachShadow({ mode: 'open' });
    const wrapper = document.createElement('div');
    wrapper.style.cssText =
      'display:flex;align-items:center;gap:8px;background:#222222;color:#DADAD6;border:1px solid #DADAD6;padding:8px 10px;box-shadow:0 10px 28px rgba(0,0,0,0.45);border-radius:2px;';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = statusText || 'HOCUS · FILL APPLICATION';
    btn.style.cssText =
      'background:#DADAD6;color:#1C1C1C;border:none;padding:6px 10px;font-family:inherit;font-size:11px;font-weight:700;letter-spacing:0.08em;cursor:pointer;border-radius:2px;';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.title = 'Hide Hocus button on this page';
    closeBtn.style.cssText =
      'background:transparent;color:#9E9E98;border:1px solid #3A3A3A;width:24px;height:26px;font-size:14px;line-height:1;cursor:pointer;border-radius:2px;';
    closeBtn.onclick = () => removeFloatingDock();

    btn.onclick = async () => {
      if (!bundle.profile) {
        btn.textContent = 'SIGN IN & SYNC IN DASHBOARD';
        return;
      }
      btn.disabled = true;
      btn.textContent = 'FILLING...';
      try {
        const report = await runAutofillFlow(bundle, selectedResumeId, settings);
        btn.textContent = `FILLED ${report.filledCount} · REVIEW & SUBMIT`;
      } catch {
        btn.textContent = 'RETRY AUTOFILL';
      } finally {
        btn.disabled = false;
      }
    };

    wrapper.appendChild(btn);
    wrapper.appendChild(closeBtn);
    shadow.appendChild(wrapper);
    document.body.appendChild(host);
  }

  async function tryAutoLaunchOnJobPage() {
    // Never inject floating button onto the AutoApply Pro Dashboard itself
    if (
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    ) {
      if (window.location.port === '5173' || window.location.port === '4173') {
        return;
      }
    }

    const ctx = (await chrome.runtime
      .sendMessage({ type: 'GET_AUTO_RUN_CONTEXT' })
      .catch(() => null)) as {
      ok?: boolean;
      enabled?: boolean;
      launchMode?: ExtensionLaunchMode;
      settings?: ExtensionSettings;
      bundle?: ExtensionBundle;
      selectedResumeId?: string | null;
    } | null;

    if (!ctx?.ok || !ctx.enabled || ctx.launchMode === 'popup-only') {
      removeFloatingDock();
      return;
    }

    const adapter = detectPlatformAdapter(window.location.href, document);
    const scan = scanFormWithAdapter(
      document,
      window.location.href,
      adapter,
      ctx.bundle?.resumes || [],
      ctx.settings?.confidenceThreshold ?? 0.65
    );
    const matchedCount = scan.fields.filter((f) => f.mappedKey !== 'unknown').length;
    if (matchedCount < 2 && docHasNoResumeInputs()) {
      return;
    }

    if (ctx.launchMode === 'auto-fill' && ctx.bundle?.profile) {
      if (autoFilledUrl !== window.location.href) {
        autoFilledUrl = window.location.href;
        const report = await runAutofillFlow(
          ctx.bundle,
          ctx.selectedResumeId ?? null,
          ctx.settings || {}
        );
        mountFloatingButton(
          ctx.bundle,
          ctx.selectedResumeId ?? null,
          ctx.settings || {},
          `AUTO-FILLED ${report.filledCount} · REVIEW`
        );
      }
      return;
    }

    if (ctx.launchMode === 'floating-button' && ctx.bundle) {
      mountFloatingButton(
        ctx.bundle,
        ctx.selectedResumeId ?? null,
        ctx.settings || {}
      );
    }
  }

  function docHasNoResumeInputs(): boolean {
    return document.querySelectorAll('input[type="file"]').length === 0;
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const type = message?.type as string | undefined;

    if (type === 'POWER_STATE_CHANGED') {
      if (!message.enabled) {
        removeFloatingDock();
      } else {
        void tryAutoLaunchOnJobPage();
      }
      sendResponse({ ok: true });
      return false;
    }

    if (type === 'SCAN_FORM') {
      const resumes = (message.resumes as ResumeMetadata[]) || [];
      const confidenceThreshold = Number(message.confidenceThreshold || 0.65);
      const adapter = detectPlatformAdapter(window.location.href, document);
      const result = scanFormWithAdapter(
        document,
        window.location.href,
        adapter,
        resumes,
        confidenceThreshold
      );
      sendResponse({ ok: true, ...result });
      return false;
    }

    if (type === 'EXECUTE_AUTOFILL') {
      const bundle = message.bundle as ExtensionBundle;
      const options = (message.options || {}) as {
        confidenceThreshold?: number;
        highlightFields?: boolean;
      };
      const rawResume = message.resumeFilePayload as
        | { filename: string; mimeType: string; bytesBase64: string }
        | null
        | undefined;

      const resumeFile = rawResume
        ? {
            filename: rawResume.filename,
            mimeType: rawResume.mimeType,
            bytes: base64ToUint8Array(rawResume.bytesBase64),
          }
        : null;

      lastBundle = bundle;
      lastConfidence = options.confidenceThreshold ?? 0.65;

      const adapter = detectPlatformAdapter(window.location.href, document);
      const report = executeAutofillWithAdapter(
        document,
        window.location.href,
        bundle,
        adapter,
        {
          confidenceThreshold: lastConfidence,
          highlightFields: options.highlightFields ?? true,
          resumeFile,
        }
      );

      if (!stopObserver && document.body) {
        stopObserver = observeDynamicForms(document.body, () => {
          if (!lastBundle) return;
          const activeAdapter = detectPlatformAdapter(window.location.href, document);
          executeAutofillWithAdapter(
            document,
            window.location.href,
            lastBundle,
            activeAdapter,
            { confidenceThreshold: lastConfidence, highlightFields: true }
          );
        });
      }

      sendResponse({ ok: true, report });
      return false;
    }

    return false;
  });

  // Trigger auto-check when loaded on a supported job page
  void tryAutoLaunchOnJobPage();
}

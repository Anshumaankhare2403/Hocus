import type {
  ExtensionActivityRecord,
  ExtensionBundle,
  ResumeMetadata,
} from '@autoapply/shared-types';
import {
  arrayBufferToBase64,
  getExtensionResumeFile,
  getExtensionState,
  listExtensionLocalResumes,
  saveExtensionResumeFile,
  updateExtensionState,
  type StoredExtensionUser,
} from './storage/extensionStorage';

interface SyncResult {
  ok: boolean;
  error?: string;
  bundle?: ExtensionBundle;
}

async function updateActionBadge(enabled: boolean): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.action) return;
  try {
    await chrome.action.setBadgeText({ text: enabled ? 'ON' : 'OFF' });
    await chrome.action.setBadgeBackgroundColor({
      color: enabled ? '#16a34a' : '#52525b',
    });
  } catch {
    // Ignore badge errors in headless contexts without action UI
  }
}

async function initializeExtensionOnLaunch(): Promise<void> {
  const state = await getExtensionState();
  await updateActionBadge(state.settings.enabled);
  if (state.settings.enabled && state.extensionToken && !state.settings.localOnlyMode) {
    // Best-effort silent background sync; cached chrome.storage + IndexedDB stay active if server is stopped
    await syncFromApi().catch(() => undefined);
  }
}

if (typeof chrome !== 'undefined') {
  chrome.runtime.onInstalled.addListener(() => {
    void initializeExtensionOnLaunch();
  });
  chrome.runtime.onStartup.addListener(() => {
    void initializeExtensionOnLaunch();
  });
}

async function syncFromApi(): Promise<SyncResult> {
  const state = await getExtensionState();
  if (!state.extensionToken) {
    return { ok: false, error: 'Extension is not connected to an AutoApply Pro account.' };
  }
  if (state.settings.localOnlyMode) {
    return { ok: true, bundle: state.bundle };
  }

  const baseUrl = state.settings.apiBaseUrl.replace(/\/$/, '');
  const headers = {
    Authorization: `Bearer ${state.extensionToken}`,
  };

  try {
    const [profileRes, resumesRes] = await Promise.all([
      fetch(`${baseUrl}/api/extension/profile`, { headers }),
      fetch(`${baseUrl}/api/extension/resumes`, { headers }),
    ]);

    if (!profileRes.ok || !resumesRes.ok) {
      const code = !profileRes.ok ? profileRes.status : resumesRes.status;
      return {
        ok: false,
        error:
          code === 401
            ? 'Extension session expired. Please reconnect in Dashboard Settings.'
            : `Sync failed (${code})`,
      };
    }

    const profileData = (await profileRes.json()) as Omit<ExtensionBundle, 'resumes'>;
    const resumesData = (await resumesRes.json()) as { resumes: ResumeMetadata[] };

    const nextBundle: ExtensionBundle = {
      profile: profileData.profile ?? null,
      education: profileData.education ?? [],
      experience: profileData.experience ?? [],
      skills: profileData.skills ?? [],
      resumes: resumesData.resumes ?? [],
    };

    const defaultResume =
      nextBundle.resumes.find((r) => r.id === state.selectedResumeId) ||
      nextBundle.resumes.find((r) => r.isDefault) ||
      nextBundle.resumes[0] ||
      null;

    await updateExtensionState({
      bundle: nextBundle,
      selectedResumeId: defaultResume?.id ?? null,
      lastSyncedAt: new Date().toISOString(),
    });

    return { ok: true, bundle: nextBundle };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach AutoApply Pro API',
    };
  }
}

async function fetchResumeBinary(resumeId: string) {
  const cached = await getExtensionResumeFile(resumeId);
  if (cached) {
    return {
      ok: true,
      filename: cached.filename,
      mimeType: cached.mimeType,
      bytesBase64: cached.bytesBase64,
    };
  }

  const state = await getExtensionState();
  if (!state.extensionToken) {
    return { ok: false, error: 'Resume file is not cached locally and extension is disconnected.' };
  }
  if (state.settings.localOnlyMode) {
    return { ok: false, error: 'Local-Only Mode is active and resume is not in extension IndexedDB.' };
  }

  const meta = state.bundle.resumes.find((r) => r.id === resumeId);
  const baseUrl = state.settings.apiBaseUrl.replace(/\/$/, '');
  const response = await fetch(`${baseUrl}/api/extension/resumes/${resumeId}/download`, {
    headers: { Authorization: `Bearer ${state.extensionToken}` },
  });

  if (!response.ok) {
    return { ok: false, error: `Failed to download resume (${response.status})` };
  }

  const buffer = await response.arrayBuffer();
  const bytesBase64 = arrayBufferToBase64(buffer);
  const filename = meta?.originalFilename || 'resume.pdf';
  const mimeType = meta?.mimeType || 'application/pdf';

  await saveExtensionResumeFile({
    id: resumeId,
    filename,
    mimeType,
    bytesBase64,
    metadata: meta,
    updatedAt: new Date().toISOString(),
  });

  return { ok: true, filename, mimeType, bytesBase64 };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const type = message?.type as string | undefined;

  if (type === 'SET_EXTENSION_POWER') {
    const enabled = Boolean(message.enabled);
    void (async () => {
      const next = await updateExtensionState((prev) => ({
        ...prev,
        settings: { ...prev.settings, enabled },
      }));
      await updateActionBadge(enabled);
      sendResponse({ ok: true, state: next });
    })();
    return true;
  }

  if (type === 'GET_AUTO_RUN_CONTEXT') {
    void (async () => {
      const [state, localResumes] = await Promise.all([
        getExtensionState(),
        listExtensionLocalResumes().catch(() => []),
      ]);
      await updateActionBadge(state.settings.enabled);
      const cloudResumes = state.bundle.resumes || [];
      const cloudIds = new Set(cloudResumes.map((r) => r.id));
      const allResumes = [
        ...cloudResumes,
        ...localResumes
          .map((c) => c.metadata)
          .filter((m): m is ResumeMetadata => Boolean(m))
          .filter((m) => !cloudIds.has(m.id)),
      ];

      sendResponse({
        ok: true,
        enabled: state.settings.enabled,
        launchMode: state.settings.launchMode,
        settings: state.settings,
        bundle: { ...state.bundle, resumes: allResumes },
        selectedResumeId: state.selectedResumeId,
      });
    })();
    return true;
  }

  if (type === 'PAIR_FROM_DASHBOARD') {
    const payload = message.payload as {
      extensionToken?: string;
      apiBaseUrl?: string;
      user?: StoredExtensionUser;
    };
    if (!payload?.extensionToken) {
      sendResponse({ ok: false, error: 'Missing token' });
      return false;
    }
    void (async () => {
      const state = await getExtensionState();
      await updateExtensionState({
        extensionToken: payload.extensionToken!,
        user: payload.user ?? null,
        settings: {
          ...state.settings,
          enabled: true,
          apiBaseUrl: payload.apiBaseUrl || state.settings.apiBaseUrl,
        },
      });
      await updateActionBadge(true);
      const synced = await syncFromApi();
      sendResponse(synced);
    })();
    return true;
  }

  if (type === 'DISCONNECT_EXTENSION') {
    void (async () => {
      await updateExtensionState({
        extensionToken: null,
        user: null,
        lastSyncedAt: null,
      });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (type === 'SYNC_NOW') {
    void syncFromApi().then(sendResponse);
    return true;
  }

  if (type === 'FETCH_RESUME_BYTES') {
    void fetchResumeBinary(String(message.resumeId || '')).then(sendResponse);
    return true;
  }

  if (type === 'ENSURE_CONTENT_SCRIPT') {
    const tabId = Number(message.tabId);
    void (async () => {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ['content.js'],
        });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Cannot inject into this tab',
        });
      }
    })();
    return true;
  }

  if (type === 'LOG_ACTIVITY') {
    void (async () => {
      const state = await getExtensionState();
      if (!state.extensionToken || state.settings.localOnlyMode) {
        sendResponse({ ok: true, skipped: true });
        return;
      }
      const baseUrl = state.settings.apiBaseUrl.replace(/\/$/, '');
      try {
        const res = await fetch(`${baseUrl}/api/extension/activity`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${state.extensionToken}`,
          },
          body: JSON.stringify(message.payload),
        });
        const data = (await res.json()) as { activity?: ExtensionActivityRecord };
        sendResponse({ ok: res.ok, activity: data.activity });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  if (type === 'SAVE_APPLICATION') {
    void (async () => {
      const state = await getExtensionState();
      if (!state.extensionToken) {
        sendResponse({ ok: false, error: 'Connect extension to track applications.' });
        return;
      }
      const baseUrl = state.settings.apiBaseUrl.replace(/\/$/, '');
      try {
        const res = await fetch(`${baseUrl}/api/applications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${state.extensionToken}`,
          },
          body: JSON.stringify(message.payload),
        });
        const data = await res.json();
        sendResponse({ ok: res.ok, data, error: data?.error });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to save application',
        });
      }
    })();
    return true;
  }

  return false;
});

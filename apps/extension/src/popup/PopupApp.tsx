import * as React from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Globe,
  Power,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Unplug,
  User,
  Wand2,
} from 'lucide-react';
import type {
  AutofillRunReport,
  DetectedField,
  PlatformId,
  ResumeMetadata,
  ResumeSelectionRecommendation,
  UserProfile,
} from '@autoapply/shared-types';
import {
  arrayBufferToBase64,
  getExtensionState,
  listExtensionLocalResumes,
  saveExtensionResumeFile,
  updateExtensionState,
  type ExtensionLaunchMode,
  type ExtensionState,
} from '../storage/extensionStorage';

function detectPlatformLabelFromUrl(url: string): { platform: PlatformId; label: string; host: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('linkedin.com')) return { platform: 'linkedin', label: 'LinkedIn', host };
    if (host.includes('indeed.com')) return { platform: 'indeed', label: 'Indeed', host };
    if (host.includes('naukri.com')) return { platform: 'naukri', label: 'Naukri', host };
    if (host.includes('internshala.com')) return { platform: 'internshala', label: 'Internshala', host };
    if (host.includes('wellfound.com') || host.includes('angel.co'))
      return { platform: 'wellfound', label: 'Wellfound', host };
    if (host.includes('greenhouse.io')) return { platform: 'greenhouse', label: 'Greenhouse', host };
    if (host.includes('lever.co')) return { platform: 'lever', label: 'Lever', host };
    if (host.includes('myworkdayjobs.com') || host.includes('workday.com'))
      return { platform: 'workday', label: 'Workday', host };
    return { platform: 'generic', label: 'Standard HTML / Career Portal', host };
  } catch {
    return { platform: 'generic', label: 'Unsupported / Internal Tab', host: 'unavailable' };
  }
}

const EMPTY_LOCAL_PROFILE: UserProfile = {
  firstName: '',
  lastName: '',
  fullName: '',
  email: '',
  phone: '',
  currentCity: '',
  state: '',
  country: '',
  postalCode: '',
  fullAddress: '',
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
};

export function PopupApp() {
  const [state, setState] = React.useState<ExtensionState | null>(null);
  const [tabView, setTabView] = React.useState<'apply' | 'profile' | 'settings'>('apply');
  const [activeTab, setActiveTab] = React.useState<{
    id?: number;
    url: string;
    title: string;
  }>({ url: '', title: '' });
  const [detectedPlatform, setDetectedPlatform] = React.useState<{
    platform: PlatformId;
    label: string;
    host: string;
  }>({ platform: 'generic', label: 'Detecting...', host: '' });

  const [syncing, setSyncing] = React.useState(false);
  const [scanning, setScanning] = React.useState(false);
  const [autofilling, setAutofilling] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [detectedFields, setDetectedFields] = React.useState<DetectedField[]>([]);
  const [recommendation, setRecommendation] =
    React.useState<ResumeSelectionRecommendation | null>(null);
  const [lastReport, setLastReport] = React.useState<AutofillRunReport | null>(null);
  const [applicationSaved, setApplicationSaved] = React.useState(false);

  const [manualToken, setManualToken] = React.useState('');
  const [apiUrlInput, setApiUrlInput] = React.useState('http://localhost:4000');
  const [dashboardUrlInput, setDashboardUrlInput] = React.useState('http://localhost:5173');
  const [localResumes, setLocalResumes] = React.useState<ResumeMetadata[]>([]);

  // Local offline-first profile form state
  const [localProfile, setLocalProfile] = React.useState<UserProfile>(EMPTY_LOCAL_PROFILE);
  const [localUniversity, setLocalUniversity] = React.useState('');
  const [localDegree, setLocalDegree] = React.useState('');
  const [localGradYear, setLocalGradYear] = React.useState('');
  const [localSkillsText, setLocalSkillsText] = React.useState('');

  const loadAll = React.useCallback(async () => {
    const [extState, cachedLocal] = await Promise.all([
      getExtensionState(),
      listExtensionLocalResumes().catch(() => []),
    ]);
    setState(extState);
    setApiUrlInput(extState.settings.apiBaseUrl);
    setDashboardUrlInput(extState.settings.dashboardUrl);
    setLocalProfile({ ...EMPTY_LOCAL_PROFILE, ...(extState.bundle.profile || {}) });
    setLocalUniversity(extState.bundle.education?.[0]?.institution || '');
    setLocalDegree(extState.bundle.education?.[0]?.degree || '');
    setLocalGradYear(
      extState.bundle.education?.[0]?.graduationYear
        ? String(extState.bundle.education[0].graduationYear)
        : ''
    );
    setLocalSkillsText(
      extState.bundle.skills?.map((s) => s.name).join(', ') || ''
    );
    setLocalResumes(
      cachedLocal
        .map((c) => c.metadata)
        .filter((m): m is ResumeMetadata => Boolean(m))
    );

    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        const url = tab.url || '';
        setActiveTab({ id: tab.id, url, title: tab.title || '' });
        setDetectedPlatform(detectPlatformLabelFromUrl(url));
      }
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const allResumes = React.useMemo(() => {
    const cloud = state?.bundle.resumes || [];
    const cloudIds = new Set(cloud.map((r) => r.id));
    const localOnly = localResumes.filter((r) => !cloudIds.has(r.id));
    return [...cloud, ...localOnly];
  }, [localResumes, state?.bundle.resumes]);

  const selectedResume = React.useMemo(() => {
    if (!allResumes.length) return null;
    return (
      allResumes.find((r) => r.id === state?.selectedResumeId) ||
      allResumes.find((r) => r.isDefault) ||
      allResumes[0]
    );
  }, [allResumes, state?.selectedResumeId]);

  const handleSync = async () => {
    setSyncing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await chrome.runtime.sendMessage({ type: 'SYNC_NOW' });
      if (!res?.ok) {
        setErrorMessage(res?.error || 'Sync failed');
      } else {
        await loadAll();
        setStatusMessage('Profile and resumes synchronized.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const ensureInjectedAndSend = async <T,>(payload: unknown): Promise<T> => {
    if (!activeTab.id) {
      throw new Error('No active browser tab found.');
    }
    const injectRes = await chrome.runtime.sendMessage({
      type: 'ENSURE_CONTENT_SCRIPT',
      tabId: activeTab.id,
    });
    if (!injectRes?.ok) {
      throw new Error(
        injectRes?.error || 'Cannot access this page (restricted browser URL or permission missing).'
      );
    }
    return (await chrome.tabs.sendMessage(activeTab.id, payload)) as T;
  };

  const handleScanForm = async () => {
    setScanning(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await ensureInjectedAndSend<{
        ok: boolean;
        platform: PlatformId;
        fields: DetectedField[];
        recommendation: ResumeSelectionRecommendation | null;
        error?: string;
      }>({
        type: 'SCAN_FORM',
        resumes: allResumes,
        confidenceThreshold: state?.settings.confidenceThreshold ?? 0.65,
      });

      if (!response?.ok) {
        throw new Error(response?.error || 'Could not scan page form');
      }

      setDetectedFields(response.fields);
      setRecommendation(response.recommendation);
      if (state?.settings.autoSelectResume && response.recommendation?.resume) {
        await updateExtensionState({ selectedResumeId: response.recommendation.resume.id });
        setState((prev) =>
          prev ? { ...prev, selectedResumeId: response.recommendation!.resume!.id } : prev
        );
      }
      setStatusMessage(`Detected ${response.fields.length} form field(s) on this page.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Form scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleAutofill = async () => {
    if (!state?.bundle.profile) {
      setTabView('profile');
      setErrorMessage('Add your profile in the Profile tab (works offline!) or sync from Dashboard.');
      return;
    }

    setAutofilling(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setApplicationSaved(false);

    try {
      let resumeFilePayload: {
        filename: string;
        mimeType: string;
        bytesBase64: string;
      } | null = null;

      if (selectedResume) {
        const fileRes = await chrome.runtime.sendMessage({
          type: 'FETCH_RESUME_BYTES',
          resumeId: selectedResume.id,
        });
        if (fileRes?.ok) {
          resumeFilePayload = {
            filename: fileRes.filename,
            mimeType: fileRes.mimeType,
            bytesBase64: fileRes.bytesBase64,
          };
        }
      }

      const response = await ensureInjectedAndSend<{
        ok: boolean;
        report?: AutofillRunReport;
        error?: string;
      }>({
        type: 'EXECUTE_AUTOFILL',
        bundle: state.bundle,
        selectedResume,
        resumeFilePayload,
        options: {
          confidenceThreshold: state.settings.confidenceThreshold,
          highlightFields: state.settings.highlightFields,
        },
      });

      if (!response?.ok || !response.report) {
        throw new Error(response?.error || 'Autofill execution failed');
      }

      setLastReport(response.report);

      await chrome.runtime.sendMessage({
        type: 'LOG_ACTIVITY',
        payload: {
          platform: response.report.platform,
          domain: detectedPlatform.host,
          jobTitle: response.report.jobTitleGuess || activeTab.title.slice(0, 120),
          companyName: response.report.companyNameGuess || '',
          fieldsDetected: response.report.totalDetected,
          fieldsFilled: response.report.filledCount,
          manualAttentionCount: response.report.manualAttentionCount,
          resumeId: selectedResume?.storageMode === 'cloud' ? selectedResume.id : null,
          resumeAttached: response.report.resumeAttach.attached,
        },
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Autofill failed');
    } finally {
      setAutofilling(false);
    }
  };

  const handleSaveLocalProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const fullName =
      localProfile.fullName.trim() ||
      `${localProfile.firstName.trim()} ${localProfile.lastName.trim()}`.trim();

    const savedProfile: UserProfile = {
      ...localProfile,
      fullName,
    };

    const nextEducation =
      localUniversity.trim() || localDegree.trim()
        ? [
            {
              id: 'local-edu-1',
              institution: localUniversity.trim(),
              degree: localDegree.trim(),
              specialization: '',
              startYear: 2020,
              graduationYear: localGradYear ? Number(localGradYear) : null,
              score: '',
              scoreType: 'cgpa' as const,
              isCurrent: false,
            },
          ]
        : state?.bundle.education || [];

    const nextSkills = localSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({
        id: `local-skill-${idx}`,
        category: 'technical' as const,
        name,
      }));

    const next = await updateExtensionState((prev) => ({
      ...prev,
      bundle: {
        ...prev.bundle,
        profile: savedProfile,
        education: nextEducation,
        skills: nextSkills.length ? nextSkills : prev.bundle.skills,
      },
    }));
    setState(next);
    setStatusMessage('Profile saved locally in Chrome — works without running any server!');
    setTabView('apply');
  };

  const handleSaveApplicationRecord = async () => {
    if (!lastReport) return;
    const res = await chrome.runtime.sendMessage({
      type: 'SAVE_APPLICATION',
      payload: {
        companyName: lastReport.companyNameGuess || detectedPlatform.host,
        jobTitle: lastReport.jobTitleGuess || lastReport.pageTitle || 'Job Application',
        jobUrl: lastReport.pageUrl,
        applicationDate: new Date().toISOString().slice(0, 10),
        resumeId: selectedResume?.storageMode === 'cloud' ? selectedResume.id : null,
        resumeTitle: selectedResume?.title || '',
        status: 'interested',
        platform: lastReport.platform,
        notes: `Autofilled ${lastReport.filledCount} field(s) via Hocus AutoApply Pro. Pending manual review and submission.`,
      },
    });
    if (res?.ok) {
      setApplicationSaved(true);
      setStatusMessage('Saved to Application Tracker (status: Interested).');
    } else {
      setErrorMessage(res?.error || 'Failed to save application record.');
    }
  };

  const handleManualPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    const updated = await updateExtensionState((prev) => ({
      ...prev,
      extensionToken: manualToken.trim(),
      settings: {
        ...prev.settings,
        apiBaseUrl: apiUrlInput.trim(),
        dashboardUrl: dashboardUrlInput.trim(),
      },
    }));
    setState(updated);
    setManualToken('');
    await handleSync();
  };

  const handleLocalResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = `local-${Date.now()}`;
    const buffer = await file.arrayBuffer();
    const mimeType = file.name.toLowerCase().endsWith('.docx')
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/pdf';

    const metadata: ResumeMetadata = {
      id,
      title: file.name.replace(/\.(pdf|docx)$/i, ''),
      originalFilename: file.name,
      mimeType,
      fileSize: file.size,
      category: 'General',
      keywords: [],
      isDefault: allResumes.length === 0,
      storageMode: 'local',
      usageCount: 0,
      lastUsedAt: null,
      parsedPreview: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveExtensionResumeFile({
      id,
      filename: file.name,
      mimeType,
      bytesBase64: arrayBufferToBase64(buffer),
      metadata,
      updatedAt: new Date().toISOString(),
    });
    await updateExtensionState({ selectedResumeId: id });
    await loadAll();
    setStatusMessage(`Stored "${file.name}" in Chrome IndexedDB (offline-ready).`);
  };

  const openDashboard = () => {
    const url = `${(state?.settings.dashboardUrl || 'http://localhost:5173').replace(/\/$/, '')}/overview`;
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank');
    }
  };

  const isConnected = Boolean(state?.extensionToken);
  const isEnabled = state?.settings.enabled ?? true;
  const launchMode = state?.settings.launchMode ?? 'floating-button';
  const profile = state?.bundle.profile;

  const handleTogglePower = async () => {
    const nextEnabled = !isEnabled;
    const res = await chrome.runtime.sendMessage({
      type: 'SET_EXTENSION_POWER',
      enabled: nextEnabled,
    });
    if (res?.ok && res.state) {
      setState(res.state as ExtensionState);
    }
    if (activeTab.id) {
      void chrome.tabs
        .sendMessage(activeTab.id, { type: 'POWER_STATE_CHANGED', enabled: nextEnabled })
        .catch(() => undefined);
    }
  };

  const handleLaunchModeChange = async (mode: ExtensionLaunchMode) => {
    const next = await updateExtensionState((prev) => ({
      ...prev,
      settings: { ...prev.settings, launchMode: mode },
    }));
    setState(next);
  };

  return (
    <div className="flex min-h-[500px] w-full max-w-full flex-col overflow-x-hidden bg-[#222222] text-[#DADAD6]">
      {/* Editorial Brand Header */}
      <header className="border-b border-[#3A3A3A] bg-[#1C1C1C]">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <img
              src="./brand/hocus-badge.png"
              alt="Hocus Logo"
              className="h-7 w-auto shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-mono text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#DADAD6]">
                Hocus · AutoApply Pro
              </h1>
              <p className="truncate font-mono text-[9px] uppercase tracking-[0.08em] text-[#9E9E98]">
                FORM FILLER W.E. · 2026
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setTabView(tabView === 'settings' ? 'apply' : 'settings')}
              title="Extension settings"
              className={`rounded-sm border p-1.5 ${
                tabView === 'settings'
                  ? 'border-[#DADAD6] bg-[#DADAD6] text-[#1C1C1C]'
                  : 'border-[#3A3A3A] bg-[#222222] text-[#DADAD6] hover:bg-[#323232]'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={openDashboard}
              title="Open Dashboard"
              className="inline-flex items-center gap-1 rounded-sm border border-[#DADAD6]/60 bg-[#222222] px-1.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.04em] text-[#DADAD6] hover:bg-[#323232]"
            >
              Dashboard
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Navigation + Power Row */}
        <div className="flex items-center justify-between border-t border-[#2E2E2E] bg-[#181818] px-3 py-1.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'apply', label: 'Apply' },
                { id: 'profile', label: 'Profile' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTabView(tab.id)}
                className={`rounded-sm px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${
                  tabView === tab.id
                    ? 'bg-[#DADAD6] font-bold text-[#1C1C1C]'
                    : 'text-[#9E9E98] hover:text-[#DADAD6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleTogglePower}
            title={isEnabled ? 'Turn extension OFF' : 'Turn extension ON'}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
              isEnabled
                ? 'border-emerald-400/60 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50'
                : 'border-[#3A3A3A] bg-[#262626] text-[#9E9E98] hover:bg-[#333333]'
            }`}
          >
            <Power className="h-3 w-3" />
            {isEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 space-y-2.5 p-3.5">
        {errorMessage ? (
          <div className="rounded-sm border border-red-400/50 bg-red-950/50 px-3 py-2 text-xs text-red-200">
            {errorMessage}
          </div>
        ) : null}
        {statusMessage ? (
          <div className="rounded-sm border border-emerald-400/50 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
            {statusMessage}
          </div>
        ) : null}

        {tabView === 'apply' ? (
          <>
            {/* Connection & Profile Card */}
            <section className="rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <User className="h-4 w-4 shrink-0 text-[#DADAD6]" />
                  <div className="min-w-0 text-xs">
                    <p className="truncate font-semibold uppercase tracking-wide">
                      {profile?.fullName || state?.user?.name || 'Local Profile Ready'}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[#9E9E98]">
                      {profile?.email || state?.user?.email || 'Click Profile tab to fill details'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
                      isConnected && !state?.settings.localOnlyMode
                        ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
                        : profile
                          ? 'border-[#DADAD6]/40 bg-[#262626] text-[#DADAD6]'
                          : 'border-[#3A3A3A] bg-[#2A2A2A] text-[#9E9E98]'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {isConnected && !state?.settings.localOnlyMode
                      ? 'Synced'
                      : profile
                        ? 'Offline Ready'
                        : 'Setup'}
                  </span>
                  {isConnected ? (
                    <button
                      type="button"
                      onClick={handleSync}
                      disabled={syncing}
                      title="Sync profile & resumes"
                      className="rounded-sm border border-[#3A3A3A] p-1 text-[#DADAD6] hover:bg-[#2E2E2E]"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    </button>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Current Website Detection */}
            <section className="rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Globe className="h-4 w-4 shrink-0 text-[#DADAD6]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-xs font-semibold uppercase tracking-wide">
                      {detectedPlatform.label}
                    </p>
                    <p className="truncate font-mono text-[10px] text-[#9E9E98]">
                      {detectedPlatform.host || 'No page loaded'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleScanForm}
                  disabled={scanning}
                  className="shrink-0 rounded-sm border border-[#DADAD6]/50 bg-[#262626] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#DADAD6] hover:bg-[#333333] disabled:opacity-50"
                >
                  {scanning ? 'Scanning...' : 'Scan Form'}
                </button>
              </div>
              {detectedFields.length > 0 ? (
                <p className="mt-2 font-mono text-[11px] text-[#9E9E98]">
                  Matched{' '}
                  <span className="font-semibold text-[#DADAD6]">
                    {detectedFields.filter((f) => f.mappedKey !== 'unknown').length}
                  </span>{' '}
                  of {detectedFields.length} detected field(s).
                </p>
              ) : null}
            </section>

            {/* Resume Selection */}
            <section className="space-y-2 rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="popup-resume-select"
                  className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9E9E98]"
                >
                  Selected Resume
                </label>
                {recommendation?.resume && recommendation.score > 0 ? (
                  <span className="rounded-sm border border-[#DADAD6]/40 bg-[#2A2A2A] px-1.5 py-0.5 font-mono text-[10px] text-[#DADAD6]">
                    Match: {recommendation.matchedKeywords.join(', ') || recommendation.resume.category}
                  </span>
                ) : null}
              </div>

              {allResumes.length > 0 ? (
                <select
                  id="popup-resume-select"
                  value={selectedResume?.id || ''}
                  onChange={async (e) => {
                    const id = e.target.value;
                    await updateExtensionState({ selectedResumeId: id });
                    setState((prev) => (prev ? { ...prev, selectedResumeId: id } : prev));
                  }}
                  className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2.5 py-1.5 text-xs text-[#DADAD6] focus:outline-none focus:ring-1 focus:ring-[#DADAD6]"
                >
                  {allResumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.category}){r.isDefault ? ' ★' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs text-[#9E9E98]">
                    Upload PDF/DOCX right here for instant offline use:
                  </p>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    onChange={handleLocalResumeUpload}
                    className="w-full text-[11px] text-[#DADAD6]"
                  />
                </div>
              )}

              {selectedResume ? (
                <p className="font-mono text-[10px] text-[#9E9E98]">
                  FILE: <span className="text-[#DADAD6]">{selectedResume.originalFilename}</span>
                </p>
              ) : null}
            </section>

            {/* Start Behavior Mode */}
            <section className="space-y-1.5 rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9E9E98]">
                  Start Trigger
                </span>
                <span className="truncate font-mono text-[9px] text-[#9E9E98]">
                  Runs on Chrome startup
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'floating-button', label: 'Page Button' },
                    { id: 'auto-fill', label: 'Auto-Fill' },
                    { id: 'popup-only', label: 'Popup Only' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleLaunchModeChange(mode.id)}
                    className={`rounded-sm border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] ${
                      launchMode === mode.id
                        ? 'border-[#DADAD6] bg-[#DADAD6] font-bold text-[#1C1C1C]'
                        : 'border-[#3A3A3A] bg-[#222222] text-[#9E9E98] hover:text-[#DADAD6]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={handleAutofill}
              disabled={autofilling || !isEnabled}
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#DADAD6] bg-[#DADAD6] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#1C1C1C] hover:bg-[#EAEAE6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Wand2 className="h-4 w-4" />
              {!isEnabled
                ? 'Extension Turned OFF'
                : autofilling
                  ? 'Autofilling Form...'
                  : profile
                    ? 'Autofill Application'
                    : 'Setup Profile to Autofill'}
            </button>

            {/* Post-Autofill Report */}
            {lastReport ? (
              <section className="space-y-2.5 rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    FILLED {lastReport.filledCount} FIELD(S)
                  </span>
                  {lastReport.manualAttentionCount > 0 ? (
                    <span className="flex items-center gap-1 text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {lastReport.manualAttentionCount} REVIEW
                    </span>
                  ) : null}
                </div>

                <div className="rounded-sm border border-[#323232] bg-[#222222] px-2.5 py-2 text-[11px]">
                  <span className="font-mono text-[10px] uppercase text-[#9E9E98]">
                    Resume upload:{' '}
                  </span>
                  {lastReport.resumeAttach.attached ? (
                    <span className="text-emerald-300">
                      Attached {lastReport.resumeAttach.filename}
                    </span>
                  ) : lastReport.resumeAttach.fileInputCount === 0 ? (
                    <span className="text-[#9E9E98]">No file input detected on this step.</span>
                  ) : (
                    <span className="text-amber-300">
                      {lastReport.resumeAttach.blockedReason || 'Manual upload required.'}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[#9E9E98]">
                  Review highlighted fields carefully and submit manually on the page.
                </p>

                {!applicationSaved && isConnected ? (
                  <button
                    type="button"
                    onClick={handleSaveApplicationRecord}
                    className="flex w-full items-center justify-center gap-1.5 rounded-sm border border-[#DADAD6]/50 bg-[#262626] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#DADAD6] hover:bg-[#333333]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Save to Application Tracker
                  </button>
                ) : applicationSaved ? (
                  <p className="text-center font-mono text-[11px] text-emerald-300">
                    Saved in Application Tracker
                  </p>
                ) : null}
              </section>
            ) : null}
          </>
        ) : tabView === 'profile' ? (
          /* Offline-First Local Profile Tab (Zero terminal/server required!) */
          <form
            onSubmit={handleSaveLocalProfile}
            className="space-y-2.5 rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3 text-xs"
          >
            <div>
              <h2 className="font-mono text-[11px] uppercase tracking-[0.1em]">
                Local Autofill Profile
              </h2>
              <p className="text-[10px] text-[#9E9E98]">
                Saved inside Chrome so autofill works immediately when Chrome opens without starting a server.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="First name"
                value={localProfile.firstName}
                onChange={(e) => setLocalProfile((p) => ({ ...p, firstName: e.target.value }))}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
                required
              />
              <input
                placeholder="Last name"
                value={localProfile.lastName}
                onChange={(e) => setLocalProfile((p) => ({ ...p, lastName: e.target.value }))}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
                required
              />
            </div>

            <input
              type="email"
              placeholder="Email address"
              value={localProfile.email}
              onChange={(e) => setLocalProfile((p) => ({ ...p, email: e.target.value }))}
              className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              required
            />

            <input
              placeholder="Phone number"
              value={localProfile.phone}
              onChange={(e) => setLocalProfile((p) => ({ ...p, phone: e.target.value }))}
              className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              required
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="City"
                value={localProfile.currentCity}
                onChange={(e) => setLocalProfile((p) => ({ ...p, currentCity: e.target.value }))}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
              <input
                placeholder="Country"
                value={localProfile.country}
                onChange={(e) => setLocalProfile((p) => ({ ...p, country: e.target.value }))}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
            </div>

            <input
              placeholder="LinkedIn URL"
              value={localProfile.linkedinUrl || ''}
              onChange={(e) => setLocalProfile((p) => ({ ...p, linkedinUrl: e.target.value }))}
              className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
            />

            <input
              placeholder="GitHub URL"
              value={localProfile.githubUrl || ''}
              onChange={(e) => setLocalProfile((p) => ({ ...p, githubUrl: e.target.value }))}
              className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
            />

            <input
              placeholder="Portfolio URL"
              value={localProfile.portfolioUrl || ''}
              onChange={(e) => setLocalProfile((p) => ({ ...p, portfolioUrl: e.target.value }))}
              className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
            />

            <div className="grid grid-cols-3 gap-2">
              <input
                placeholder="University"
                value={localUniversity}
                onChange={(e) => setLocalUniversity(e.target.value)}
                className="col-span-2 rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
              <input
                placeholder="Grad Year"
                value={localGradYear}
                onChange={(e) => setLocalGradYear(e.target.value)}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Degree (e.g. B.Tech)"
                value={localDegree}
                onChange={(e) => setLocalDegree(e.target.value)}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
              <input
                placeholder="Skills (comma separated)"
                value={localSkillsText}
                onChange={(e) => setLocalSkillsText(e.target.value)}
                className="rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1.5 text-xs text-[#DADAD6]"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-sm bg-[#DADAD6] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1C1C1C] hover:bg-[#EAEAE6]"
            >
              <Save className="h-3.5 w-3.5" />
              Save Local Profile
            </button>
          </form>
        ) : (
          /* Settings Tab */
          <section className="space-y-3 rounded-sm border border-[#3A3A3A] bg-[#1C1C1C] p-3.5 text-xs">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.12em]">
              Extension Settings
            </h2>

            <label className="flex items-center justify-between gap-2">
              <span>Auto-select resume by role/keywords</span>
              <input
                type="checkbox"
                checked={state?.settings.autoSelectResume ?? true}
                onChange={async (e) => {
                  const next = await updateExtensionState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, autoSelectResume: e.target.checked },
                  }));
                  setState(next);
                }}
              />
            </label>

            <label className="flex items-center justify-between gap-2">
              <span>Highlight filled & review fields</span>
              <input
                type="checkbox"
                checked={state?.settings.highlightFields ?? true}
                onChange={async (e) => {
                  const next = await updateExtensionState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, highlightFields: e.target.checked },
                  }));
                  setState(next);
                }}
              />
            </label>

            <label className="flex items-center justify-between gap-2">
              <span>Local-Only Mode (skip cloud sync)</span>
              <input
                type="checkbox"
                checked={state?.settings.localOnlyMode ?? false}
                onChange={async (e) => {
                  const next = await updateExtensionState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, localOnlyMode: e.target.checked },
                  }));
                  setState(next);
                }}
              />
            </label>

            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span>Confidence threshold</span>
                <span>{Math.round((state?.settings.confidenceThreshold ?? 0.65) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.05}
                value={state?.settings.confidenceThreshold ?? 0.65}
                onChange={async (e) => {
                  const val = Number(e.target.value);
                  const next = await updateExtensionState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, confidenceThreshold: val },
                  }));
                  setState(next);
                }}
                className="w-full accent-[#DADAD6]"
              />
            </div>

            <div className="space-y-1.5 border-t border-[#323232] pt-2.5">
              <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em]">
                <FileUp className="h-3.5 w-3.5" />
                Store Local Resume in Chrome IndexedDB
              </label>
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={handleLocalResumeUpload}
                className="w-full text-[11px] text-[#9E9E98]"
              />
            </div>

            <form onSubmit={handleManualPair} className="space-y-2 border-t border-[#323232] pt-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9E9E98]">
                Optional Dashboard Sync
              </p>
              <input
                type="url"
                value={apiUrlInput}
                onChange={(e) => setApiUrlInput(e.target.value)}
                placeholder="API URL (http://localhost:4000)"
                className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1 text-xs text-[#DADAD6]"
              />
              <input
                type="url"
                value={dashboardUrlInput}
                onChange={(e) => setDashboardUrlInput(e.target.value)}
                placeholder="Dashboard URL (http://localhost:5173)"
                className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1 text-xs text-[#DADAD6]"
              />
              <input
                type="password"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste extension pairing token"
                className="w-full rounded-sm border border-[#3A3A3A] bg-[#222222] px-2 py-1 text-xs text-[#DADAD6]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-sm bg-[#DADAD6] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#1C1C1C] hover:bg-[#EAEAE6]"
                >
                  Save & Connect
                </button>
                {isConnected ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await chrome.runtime.sendMessage({ type: 'DISCONNECT_EXTENSION' });
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1 rounded-sm border border-red-400/40 px-2.5 py-1.5 font-mono text-[10px] uppercase text-red-300 hover:bg-red-950/40"
                  >
                    <Unplug className="h-3 w-3" />
                    Unpair
                  </button>
                ) : null}
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}

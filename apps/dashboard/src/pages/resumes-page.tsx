import * as React from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Pencil,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ParsedResumePreview,
  ResumeMetadata,
  UserProfile,
} from '@autoapply/shared-types';
import { useAuth } from '@/contexts/auth-context';
import { apiDownloadBlob, apiRequest, ApiError, API_BASE_URL, getAuthToken } from '@/lib/api';
import {
  deleteResumeFromIndexedDB,
  getResumeFromIndexedDB,
  listResumesFromIndexedDB,
  saveResumeToIndexedDB,
} from '@/lib/indexeddb';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';

const ROLE_PRESETS = [
  'Full Stack Developer',
  'Cloud Engineer',
  'Data Analyst',
  'Python Developer',
  'Frontend Engineer',
  'Backend Engineer',
  'DevOps Engineer',
  'General',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [resumes, setResumes] = React.useState<ResumeMetadata[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedApplicationResumeId, setSelectedApplicationResumeId] = React.useState<string>(
    () => localStorage.getItem('autoapply_selected_resume_id') || ''
  );

  // Upload state
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = React.useState('');
  const [uploadCategory, setUploadCategory] = React.useState('Full Stack Developer');
  const [uploadKeywords, setUploadKeywords] = React.useState('');
  const [uploadIsDefault, setUploadIsDefault] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);

  // Rename / edit modal
  const [editing, setEditing] = React.useState<ResumeMetadata | null>(null);
  const [editTitle, setEditTitle] = React.useState('');
  const [editCategory, setEditCategory] = React.useState('');
  const [editKeywords, setEditKeywords] = React.useState('');

  // Preview modal
  const [previewResume, setPreviewResume] = React.useState<ResumeMetadata | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);

  // Parse confirmation modal (never overwrite without confirmation)
  const [parseTarget, setParseTarget] = React.useState<{
    resume: ResumeMetadata;
    preview: ParsedResumePreview;
  } | null>(null);
  const [applyPersonal, setApplyPersonal] = React.useState(false);
  const [applySkills, setApplySkills] = React.useState(false);
  const [parsingId, setParsingId] = React.useState<string | null>(null);

  const loadResumes = React.useCallback(async () => {
    try {
      const [cloudRes, localList] = await Promise.all([
        user?.localOnlyMode
          ? Promise.resolve({ resumes: [] as ResumeMetadata[] })
          : apiRequest<{ resumes: ResumeMetadata[] }>('/api/resumes'),
        listResumesFromIndexedDB().catch(() => []),
      ]);

      const cloudIds = new Set(cloudRes.resumes.map((r) => r.id));
      const localOnly = localList
        .filter((item) => item.metadata.storageMode === 'local' && !cloudIds.has(item.id))
        .map((item) => item.metadata);

      const merged = [...localOnly, ...cloudRes.resumes];
      setResumes(merged);

      if (!selectedApplicationResumeId && merged.length > 0) {
        const def = merged.find((r) => r.isDefault) || merged[0];
        setSelectedApplicationResumeId(def.id);
        localStorage.setItem('autoapply_selected_resume_id', def.id);
      }
    } catch (err) {
      toast({
        title: 'Failed to load resumes',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedApplicationResumeId, toast, user?.localOnlyMode]);

  React.useEffect(() => {
    void loadResumes();
  }, [loadResumes]);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      toast({ title: 'Select a PDF or DOCX file first', variant: 'error' });
      return;
    }

    setUploading(true);
    try {
      if (user?.localOnlyMode) {
        const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
        const meta: ResumeMetadata = {
          id,
          title: uploadTitle.trim() || uploadFile.name.replace(/\.(pdf|docx)$/i, ''),
          originalFilename: uploadFile.name,
          mimeType:
            uploadFile.name.toLowerCase().endsWith('.docx')
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : 'application/pdf',
          fileSize: uploadFile.size,
          category: uploadCategory,
          keywords: uploadKeywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          isDefault: uploadIsDefault || resumes.length === 0,
          storageMode: 'local',
          usageCount: 0,
          lastUsedAt: null,
          parsedPreview: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await saveResumeToIndexedDB(id, meta, uploadFile);
        setResumes((prev) => [meta, ...prev]);
        toast({
          title: 'Resume saved locally in IndexedDB',
          description: 'Local-Only Mode prevented cloud upload.',
          variant: 'success',
        });
      } else {
        const formData = new FormData();
        formData.append('file', uploadFile);
        if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());
        formData.append('category', uploadCategory);
        formData.append('keywords', uploadKeywords);
        formData.append('isDefault', String(uploadIsDefault));

        const token = getAuthToken();
        const response = await fetch(`${API_BASE_URL}/api/resumes/upload`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: formData,
        });
        const payload = (await response.json()) as { resume?: ResumeMetadata; error?: string };
        if (!response.ok || !payload.resume) {
          throw new ApiError(payload.error || 'Upload failed', response.status);
        }

        // Also cache locally in IndexedDB for fast offline & extension fallback
        await saveResumeToIndexedDB(payload.resume.id, payload.resume, uploadFile).catch(
          () => undefined
        );
        await loadResumes();
        toast({ title: 'Resume uploaded', variant: 'success' });
      }

      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadKeywords('');
      setUploadIsDefault(false);
    } catch (err) {
      toast({
        title: 'Resume upload failed',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const getResumeBlob = async (resume: ResumeMetadata): Promise<Blob> => {
    const local = await getResumeFromIndexedDB(resume.id).catch(() => undefined);
    if (local?.blob) return local.blob;
    const blob = await apiDownloadBlob(`/api/resumes/${resume.id}/download`);
    await saveResumeToIndexedDB(resume.id, resume, blob).catch(() => undefined);
    return blob;
  };

  const handlePreview = async (resume: ResumeMetadata) => {
    try {
      const blob = await getResumeBlob(resume);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewResume(resume);
    } catch (err) {
      toast({
        title: 'Unable to preview resume',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDownload = async (resume: ResumeMetadata) => {
    try {
      const blob = await getResumeBlob(resume);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resume.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        title: 'Download failed',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleSetDefault = async (resume: ResumeMetadata) => {
    try {
      if (resume.storageMode === 'cloud') {
        await apiRequest(`/api/resumes/${resume.id}/default`, { method: 'PUT' });
      }
      setResumes((prev) => prev.map((r) => ({ ...r, isDefault: r.id === resume.id })));
      toast({ title: `"${resume.title}" marked as default`, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Could not update default resume',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (resume: ResumeMetadata) => {
    try {
      if (resume.storageMode === 'cloud') {
        await apiRequest(`/api/resumes/${resume.id}`, { method: 'DELETE' });
      }
      await deleteResumeFromIndexedDB(resume.id).catch(() => undefined);
      setResumes((prev) => prev.filter((r) => r.id !== resume.id));
      toast({ title: 'Resume deleted', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Could not delete resume',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const openEdit = (resume: ResumeMetadata) => {
    setEditing(resume);
    setEditTitle(resume.title);
    setEditCategory(resume.category);
    setEditKeywords(resume.keywords.join(', '));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const keywords = editKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    try {
      if (editing.storageMode === 'cloud') {
        const res = await apiRequest<{ resume: ResumeMetadata }>(`/api/resumes/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: editTitle.trim(),
            category: editCategory.trim(),
            keywords,
          }),
        });
        setResumes((prev) => prev.map((r) => (r.id === editing.id ? res.resume : r)));
      } else {
        const local = await getResumeFromIndexedDB(editing.id);
        if (local) {
          const updated: ResumeMetadata = {
            ...editing,
            title: editTitle.trim(),
            category: editCategory.trim(),
            keywords,
          };
          await saveResumeToIndexedDB(editing.id, updated, local.blob);
          setResumes((prev) => prev.map((r) => (r.id === editing.id ? updated : r)));
        }
      }
      setEditing(null);
      toast({ title: 'Resume details updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to update resume',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleParseResume = async (resume: ResumeMetadata) => {
    if (resume.storageMode === 'local') {
      toast({
        title: 'Cloud parser unavailable for Local-Only file',
        description: 'Disable Local-Only Mode and upload to parse server-side.',
        variant: 'error',
      });
      return;
    }
    setParsingId(resume.id);
    try {
      const res = await apiRequest<{ parsedPreview: ParsedResumePreview }>(
        `/api/resumes/${resume.id}/parse`,
        { method: 'POST' }
      );
      setApplyPersonal(false);
      setApplySkills(false);
      setParseTarget({ resume, preview: res.parsedPreview });
    } catch (err) {
      toast({
        title: 'Resume parsing failed',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setParsingId(null);
    }
  };

  const handleConfirmMerge = async () => {
    if (!parseTarget) return;
    const { preview } = parseTarget;
    try {
      if (applyPersonal && preview.personal) {
        const existingRes = await apiRequest<{ profile: UserProfile | null }>('/api/profile');
        const current = existingRes.profile;
        const merged: Partial<UserProfile> = {
          firstName: preview.personal.firstName || current?.firstName || 'First',
          lastName: preview.personal.lastName || current?.lastName || 'Last',
          fullName: preview.personal.fullName || current?.fullName || 'Full Name',
          email: preview.personal.email || current?.email || user?.email || '',
          phone: preview.personal.phone || current?.phone || '0000000000',
          currentCity: current?.currentCity || 'City',
          state: current?.state || 'State',
          country: current?.country || 'Country',
          postalCode: current?.postalCode || '00000',
          fullAddress: current?.fullAddress || 'Address',
          linkedinUrl: preview.personal.linkedinUrl || current?.linkedinUrl || '',
          githubUrl: preview.personal.githubUrl || current?.githubUrl || '',
          portfolioUrl: preview.personal.portfolioUrl || current?.portfolioUrl || '',
        };
        await apiRequest('/api/profile', {
          method: 'PUT',
          body: JSON.stringify(merged),
        });
      }

      if (applySkills && preview.skills.length > 0) {
        await Promise.all(
          preview.skills.slice(0, 15).map((name) =>
            apiRequest('/api/skills', {
              method: 'POST',
              body: JSON.stringify({
                category: 'technical',
                name,
                proficiency: 'intermediate',
              }),
            })
          )
        );
      }

      toast({
        title: 'Confirmed fields imported',
        description: 'Only the sections you selected were applied.',
        variant: 'success',
      });
      setParseTarget(null);
    } catch (err) {
      toast({
        title: 'Could not import parsed fields',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const selectForApplication = (id: string) => {
    setSelectedApplicationResumeId(id);
    localStorage.setItem('autoapply_selected_resume_id', id);
    toast({ title: 'Active resume updated for applications', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resume Manager</h1>
          <p className="text-sm text-muted-foreground">
            Upload PDF or DOCX resumes, categorize by target job role, preview safely, and parse with explicit merge confirmation.
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" />
          Upload Resume
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded"
          description="Upload tailored PDF or DOCX resumes (up to 5 MB) so the smart resume selector can pick the best match per role."
          action={
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" />
              Upload First Resume
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((resume) => {
            const isSelectedForApp = selectedApplicationResumeId === resume.id;
            return (
              <Card
                key={resume.id}
                className={isSelectedForApp ? 'border-primary ring-1 ring-primary/30' : undefined}
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{resume.title}</CardTitle>
                      <CardDescription className="truncate">
                        {resume.originalFilename} · {formatBytes(resume.fileSize)}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {resume.isDefault ? <Badge variant="success">Default</Badge> : null}
                      <Badge variant="outline">
                        {resume.storageMode === 'local' ? 'IndexedDB' : 'Cloud'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{resume.category}</Badge>
                    {resume.keywords.map((kw) => (
                      <Badge key={kw} variant="outline" className="text-[11px]">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={isSelectedForApp ? 'default' : 'outline'}
                      onClick={() => selectForApplication(resume.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isSelectedForApp ? 'Selected for Apply' : 'Use for Application'}
                    </Button>
                    {!resume.isDefault ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleSetDefault(resume)}
                      >
                        <Star className="h-3.5 w-3.5" />
                        Set Default
                      </Button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => handlePreview(resume)}>
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDownload(resume)}>
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={parsingId === resume.id}
                        onClick={() => handleParseResume(resume)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {parsingId === resume.id ? 'Parsing...' : 'Parse'}
                      </Button>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Rename resume"
                        onClick={() => openEdit(resume)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete resume"
                        onClick={() => handleDelete(resume)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Resume (PDF or DOCX)</DialogTitle>
            <DialogDescription>
              Files are validated by magic bytes and stored securely (max 5 MB).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resume-file">Resume File (.pdf or .docx)</Label>
              <Input
                id="resume-file"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setUploadFile(file);
                  if (file && !uploadTitle) {
                    setUploadTitle(file.name.replace(/\.(pdf|docx)$/i, ''));
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="resume-title">Display Name</Label>
              <Input
                id="resume-title"
                placeholder="Cloud Engineer 2026"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="resume-category">Target Job Role Category</Label>
              <NativeSelect
                id="resume-category"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
              >
                {ROLE_PRESETS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="resume-keywords">
                Matching Keywords (comma-separated, used for smart selection)
              </Label>
              <Input
                id="resume-keywords"
                placeholder="AWS, Docker, Kubernetes, Terraform"
                value={uploadKeywords}
                onChange={(e) => setUploadKeywords(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded"
                checked={uploadIsDefault}
                onChange={(e) => setUploadIsDefault(e.target.checked)}
              />
              Set as default resume
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Upload'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Metadata Modal */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Resume Details</DialogTitle>
            <DialogDescription>
              Rename your resume and adjust category keywords for smart matching.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Resume Name</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-category">Job Role Category</Label>
              <Input
                id="edit-category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-keywords">Keywords (comma-separated)</Label>
              <Input
                id="edit-keywords"
                value={editKeywords}
                onChange={(e) => setEditKeywords(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Modal */}
      <Dialog
        open={Boolean(previewResume)}
        onOpenChange={(open) => {
          if (!open) setPreviewResume(null);
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{previewResume?.title}</DialogTitle>
            <DialogDescription>{previewResume?.originalFilename}</DialogDescription>
          </DialogHeader>
          {previewResume?.mimeType === 'application/pdf' && previewUrl ? (
            <iframe
              title="Resume PDF Preview"
              src={previewUrl}
              className="h-[68vh] w-full rounded-md border"
            />
          ) : (
            <div className="space-y-3 rounded-lg border bg-muted/40 p-5 text-sm">
              <p className="font-medium">DOCX Preview Summary</p>
              <p className="text-muted-foreground">
                Browsers do not natively render `.docx` files inline. You can download the file directly or run Parse to inspect extracted text fields.
              </p>
              {previewResume ? (
                <Button onClick={() => handleDownload(previewResume)}>
                  <Download className="h-4 w-4" />
                  Download {previewResume.originalFilename}
                </Button>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Parse Merge Confirmation Modal */}
      <Dialog
        open={Boolean(parseTarget)}
        onOpenChange={(open) => !open && setParseTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Parsed Resume Fields</DialogTitle>
            <DialogDescription>
              Existing profile information is never overwritten automatically. Select the extracted sections you wish to import.
            </DialogDescription>
          </DialogHeader>

          {parseTarget ? (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border p-3 space-y-2">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={applyPersonal}
                    onChange={(e) => setApplyPersonal(e.target.checked)}
                  />
                  Import Personal Info (only fills selected values)
                </label>
                <div className="pl-6 text-xs text-muted-foreground space-y-1">
                  <p>Name: {parseTarget.preview.personal?.fullName || 'Not detected'}</p>
                  <p>Email: {parseTarget.preview.personal?.email || 'Not detected'}</p>
                  <p>Phone: {parseTarget.preview.personal?.phone || 'Not detected'}</p>
                  <p>LinkedIn: {parseTarget.preview.personal?.linkedinUrl || 'Not detected'}</p>
                </div>
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={applySkills}
                    onChange={(e) => setApplySkills(e.target.checked)}
                  />
                  Import Detected Skills ({parseTarget.preview.skills.length})
                </label>
                <div className="flex flex-wrap gap-1.5 pl-6">
                  {parseTarget.preview.skills.length > 0 ? (
                    parseTarget.preview.skills.map((skill) => (
                      <Badge key={skill} variant="secondary">
                        {skill}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">No skills matched</span>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setParseTarget(null)}>
              Keep Existing Profile
            </Button>
            <Button
              disabled={!applyPersonal && !applySkills}
              onClick={handleConfirmMerge}
            >
              Confirm & Apply Selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

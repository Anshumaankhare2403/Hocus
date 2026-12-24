import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ClipboardList,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { z } from 'zod';
import type {
  ApplicationRecord,
  ApplicationStatus,
  PlatformId,
  ResumeMetadata,
} from '@autoapply/shared-types';
import { applicationSchema, type ApplicationInput } from '@autoapply/validation';
import { apiRequest, ApiError } from '@/lib/api';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

type ApplicationFormInput = z.input<typeof applicationSchema>;

const STATUS_OPTIONS: Array<{ value: ApplicationStatus; label: string }> = [
  { value: 'interested', label: 'Interested' },
  { value: 'applied', label: 'Applied' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

const PLATFORM_OPTIONS: Array<{ value: PlatformId; label: string }> = [
  { value: 'generic', label: 'Career Portal / Generic' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'indeed', label: 'Indeed' },
  { value: 'naukri', label: 'Naukri' },
  { value: 'internshala', label: 'Internshala' },
  { value: 'wellfound', label: 'Wellfound' },
  { value: 'greenhouse', label: 'Greenhouse' },
  { value: 'lever', label: 'Lever' },
  { value: 'workday', label: 'Workday' },
];

function statusBadgeVariant(
  status: ApplicationStatus
): 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline' {
  switch (status) {
    case 'selected':
      return 'success';
    case 'interview':
    case 'assessment':
      return 'default';
    case 'applied':
      return 'secondary';
    case 'rejected':
    case 'withdrawn':
      return 'destructive';
    default:
      return 'outline';
  }
}

export function ApplicationsPage() {
  const { toast } = useToast();
  const [applications, setApplications] = React.useState<ApplicationRecord[]>([]);
  const [resumes, setResumes] = React.useState<ResumeMetadata[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<'all' | ApplicationStatus>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ApplicationRecord | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplicationFormInput, unknown, ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      companyName: '',
      jobTitle: '',
      jobUrl: '',
      applicationDate: new Date().toISOString().slice(0, 10),
      resumeId: '',
      resumeTitle: '',
      status: 'interested',
      platform: 'generic',
      notes: '',
      recruiterDetails: { name: '', email: '', phone: '' },
    },
  });

  const loadData = React.useCallback(async () => {
    try {
      const [appRes, resRes] = await Promise.all([
        apiRequest<{ applications: ApplicationRecord[] }>('/api/applications'),
        apiRequest<{ resumes: ResumeMetadata[] }>('/api/resumes'),
      ]);
      setApplications(appRes.applications);
      setResumes(resRes.resumes);
    } catch (err) {
      toast({
        title: 'Failed to load applications',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const openNew = () => {
    setEditing(null);
    const defaultResume = resumes.find((r) => r.isDefault) || resumes[0];
    reset({
      companyName: '',
      jobTitle: '',
      jobUrl: '',
      applicationDate: new Date().toISOString().slice(0, 10),
      resumeId: defaultResume?.id || '',
      resumeTitle: defaultResume?.title || '',
      status: 'interested',
      platform: 'generic',
      notes: '',
      recruiterDetails: { name: '', email: '', phone: '' },
    });
    setDialogOpen(true);
  };

  const openEdit = (item: ApplicationRecord) => {
    setEditing(item);
    reset({
      companyName: item.companyName,
      jobTitle: item.jobTitle,
      jobUrl: item.jobUrl,
      applicationDate: item.applicationDate.slice(0, 10),
      resumeId: item.resumeId || '',
      resumeTitle: item.resumeTitle || '',
      status: item.status,
      platform: item.platform || 'generic',
      notes: item.notes || '',
      recruiterDetails: {
        name: item.recruiterDetails?.name || '',
        email: item.recruiterDetails?.email || '',
        phone: item.recruiterDetails?.phone || '',
      },
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: ApplicationInput) => {
    const selectedResume = resumes.find((r) => r.id === values.resumeId);
    const payload: ApplicationInput = {
      ...values,
      resumeId: values.resumeId || null,
      resumeTitle: selectedResume?.title || values.resumeTitle || '',
    };

    try {
      if (editing) {
        const res = await apiRequest<{ application: ApplicationRecord }>(
          `/api/applications/${editing.id}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setApplications((prev) =>
          prev.map((a) => (a.id === editing.id ? res.application : a))
        );
        toast({ title: 'Application updated', variant: 'success' });
      } else {
        const res = await apiRequest<{ application: ApplicationRecord }>('/api/applications', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setApplications((prev) => [res.application, ...prev]);
        toast({ title: 'Application logged', variant: 'success' });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: 'Failed to save application',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleQuickStatusChange = async (
    item: ApplicationRecord,
    nextStatus: ApplicationStatus
  ) => {
    try {
      const res = await apiRequest<{ application: ApplicationRecord }>(
        `/api/applications/${item.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            companyName: item.companyName,
            jobTitle: item.jobTitle,
            jobUrl: item.jobUrl,
            applicationDate: item.applicationDate,
            resumeId: item.resumeId || null,
            resumeTitle: item.resumeTitle || '',
            status: nextStatus,
            platform: item.platform || 'generic',
            notes: item.notes || '',
            recruiterDetails: item.recruiterDetails || { name: '', email: '', phone: '' },
          }),
        }
      );
      setApplications((prev) =>
        prev.map((a) => (a.id === item.id ? res.application : a))
      );
    } catch (err) {
      toast({
        title: 'Could not update status',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/applications/${id}`, { method: 'DELETE' });
      setApplications((prev) => prev.filter((a) => a.id !== id));
      toast({ title: 'Application deleted', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Could not delete application',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.companyName.toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q) ||
        (a.notes || '').toLowerCase().includes(q)
      );
    });
  }, [applications, searchQuery, statusFilter]);

  const analytics = React.useMemo(() => {
    const counts: Record<ApplicationStatus, number> = {
      interested: 0,
      applied: 0,
      assessment: 0,
      interview: 0,
      selected: 0,
      rejected: 0,
      withdrawn: 0,
    };
    for (const app of applications) {
      counts[app.status] = (counts[app.status] || 0) + 1;
    }
    return counts;
  }, [applications]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Application Tracking & Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Track submitted applications, resumes used, recruiter contacts, and interview pipeline stages.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Add Application
        </Button>
      </div>

      {/* Funnel Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {STATUS_OPTIONS.map((st) => (
          <Card
            key={st.value}
            className="cursor-pointer hover:border-primary/50"
            onClick={() =>
              setStatusFilter((prev) => (prev === st.value ? 'all' : st.value))
            }
          >
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">{st.label}</p>
              <p className="mt-1 text-2xl font-bold">{analytics[st.value]}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Tracked Applications ({filtered.length})</CardTitle>
            <CardDescription>
              Autofilling a form never auto-marks it as applied unless you confirm submission.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company or role..."
                className="w-56 pl-8"
              />
            </div>
            <NativeSelect
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ApplicationStatus)
              }
              className="w-40"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-56 w-full rounded-xl" />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No matching applications"
              description="Record an application manually or save one directly from the Chrome extension after autofill."
              action={
                <Button onClick={openNew}>
                  <Plus className="h-4 w-4" />
                  Log Application
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role & Company</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Resume Used</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Recruiter</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 font-medium">
                          <span>{item.jobTitle}</span>
                          <a
                            href={item.jobUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open job listing for ${item.jobTitle}`}
                            className="text-primary hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {item.companyName}
                          {item.platform ? ` · ${item.platform}` : ''}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {item.applicationDate.slice(0, 10)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {item.resumeTitle || 'Not specified'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge variant={statusBadgeVariant(item.status)} className="capitalize">
                          {item.status}
                        </Badge>
                        <NativeSelect
                          aria-label={`Update status for ${item.jobTitle}`}
                          value={item.status}
                          onChange={(e) =>
                            handleQuickStatusChange(
                              item,
                              e.target.value as ApplicationStatus
                            )
                          }
                          className="h-7 w-28 text-xs"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st.value} value={st.value}>
                              {st.label}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.recruiterDetails?.name || item.recruiterDetails?.email || '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit application"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete application"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Application' : 'Track Job Application'}</DialogTitle>
            <DialogDescription>
              Log company, job link, resume used, status, notes, and recruiter contact details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="companyName">Company Name</Label>
                <Input id="companyName" {...register('companyName')} />
                {errors.companyName ? (
                  <p className="text-xs text-destructive">{errors.companyName.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="jobTitle">Job Title</Label>
                <Input id="jobTitle" {...register('jobTitle')} />
                {errors.jobTitle ? (
                  <p className="text-xs text-destructive">{errors.jobTitle.message}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="jobUrl">Job URL</Label>
                <Input
                  id="jobUrl"
                  placeholder="https://boards.greenhouse.io/..."
                  {...register('jobUrl')}
                />
                {errors.jobUrl ? (
                  <p className="text-xs text-destructive">{errors.jobUrl.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="applicationDate">Application Date</Label>
                <Input id="applicationDate" type="date" {...register('applicationDate')} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="status">Application Status</Label>
                <NativeSelect id="status" {...register('status')}>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="platform">Platform</Label>
                <NativeSelect id="platform" {...register('platform')}>
                  {PLATFORM_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resumeId">Resume Used</Label>
                <NativeSelect id="resumeId" {...register('resumeId')}>
                  <option value="">None / External</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="recruiterName">Recruiter Name</Label>
                <Input id="recruiterName" {...register('recruiterDetails.name')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recruiterEmail">Recruiter Email</Label>
                <Input
                  id="recruiterEmail"
                  type="email"
                  {...register('recruiterDetails.email')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recruiterPhone">Recruiter Phone</Label>
                <Input id="recruiterPhone" {...register('recruiterDetails.phone')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...register('notes')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Save Application'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

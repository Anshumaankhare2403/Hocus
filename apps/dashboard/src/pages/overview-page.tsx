import { Link } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  FileText,
  Puzzle,
  UserCheck,
} from 'lucide-react';
import type { DashboardOverviewStats } from '@autoapply/shared-types';
import { HocusBadgeLogo } from '@/components/brand/hocus-brand';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

interface OverviewPageProps {
  stats: DashboardOverviewStats | null;
  loading?: boolean;
}

export function OverviewPage({ stats, loading = false }: OverviewPageProps) {
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full rounded-sm" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 w-full rounded-sm" />
          <Skeleton className="h-64 w-full rounded-sm" />
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Resumes',
      value: stats?.totalResumes ?? 0,
      hint: 'PDF & DOCX profiles ready',
      icon: FileText,
    },
    {
      label: 'Active Profiles',
      value: stats?.activeProfiles ?? 0,
      hint: 'Personal info status',
      icon: UserCheck,
    },
    {
      label: 'Applications Tracked',
      value: stats?.applicationsTracked ?? 0,
      hint: 'Manual & post-autofill logs',
      icon: ClipboardList,
    },
    {
      label: 'Autofill Activity',
      value: stats?.autofillActions ?? 0,
      hint: `${stats?.totalFieldsFilled ?? 0} total fields filled`,
      icon: Activity,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Brand Strip */}
      <div className="flex flex-col justify-between gap-4 border bg-card p-5 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <HocusBadgeLogo size="sm" className="w-40 shrink-0" />
          <div className="space-y-1">
            <p className="editorial-label text-muted-foreground">
              FORM FILLER W.E. · INDIA · ESTD 2026
            </p>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard Overview</h1>
            <p className="text-xs text-muted-foreground">
              Bringing together thoughtful choices, elevated standards, and a distinctly modern autofill workflow.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={stats?.extensionConnected ? 'success' : 'secondary'} className="gap-1.5 py-1">
            <Puzzle className="h-3.5 w-3.5" />
            {stats?.extensionConnected ? 'Extension Connected' : 'Extension Disconnected'}
          </Badge>
          <Button asChild size="sm">
            <Link to="/resumes">Upload Resume</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="editorial-label font-medium text-muted-foreground">
                  {item.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-foreground" />
              </CardHeader>
              <CardContent>
                <div className="font-mono text-3xl font-bold tabular-nums">{item.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
            <div>
              <CardTitle>Recently Used Resumes</CardTitle>
              <CardDescription className="mt-1">
                Quick view of resumes selected across applications
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/resumes">Manage</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-4">
            {stats?.recentResumes && stats.recentResumes.length > 0 ? (
              <div className="space-y-2.5">
                {stats.recentResumes.map((resume) => (
                  <div
                    key={resume.id}
                    className="flex items-center justify-between rounded-sm border p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{resume.title}</p>
                        {resume.isDefault ? <Badge variant="success">Default</Badge> : null}
                      </div>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {resume.category} · Used {resume.usageCount}x
                      </p>
                    </div>
                    <Badge variant="outline">
                      {resume.storageMode === 'local' ? 'Local' : 'Cloud'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FileText}
                title="No resumes uploaded yet"
                description="Upload PDF or DOCX resumes and tag them by job role for smart autofill selection."
                action={
                  <Button asChild size="sm">
                    <Link to="/resumes">Add Resume</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
            <div>
              <CardTitle>Recent Application History</CardTitle>
              <CardDescription className="mt-1">
                Track statuses after reviewing and submitting forms
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/applications">View All</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-4">
            {stats?.recentApplications && stats.recentApplications.length > 0 ? (
              <div className="space-y-2.5">
                {stats.recentApplications.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between rounded-sm border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{app.jobTitle}</p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {app.companyName} · {app.applicationDate.slice(0, 10)}
                      </p>
                    </div>
                    <Badge variant="secondary">{app.status}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="No applications tracked yet"
                description="Log applications manually or save them from the Chrome extension after autofill."
                action={
                  <Button asChild size="sm">
                    <Link to="/applications">Track Application</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <div>
            <CardTitle>Recent Autofill Activity</CardTitle>
            <CardDescription className="mt-1">
              Summary telemetry from the extension (field counts only — never form secrets or resume content)
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/settings">Extension Status</Link>
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          {stats?.recentActivity && stats.recentActivity.length > 0 ? (
            <div className="space-y-2">
              {stats.recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    <div>
                      <span className="font-mono text-xs uppercase">{act.platform}</span>
                      <span className="text-muted-foreground"> · {act.domain}</span>
                      {act.jobTitle ? (
                        <span className="text-muted-foreground"> · {act.jobTitle}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="success">{act.fieldsFilled} filled</Badge>
                    {act.manualAttentionCount > 0 ? (
                      <Badge variant="warning">{act.manualAttentionCount} manual</Badge>
                    ) : null}
                    {act.resumeAttached ? <Badge variant="outline">Resume attached</Badge> : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground">
              No extension autofill runs recorded yet. Connect the Chrome extension to see field-fill reports here.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

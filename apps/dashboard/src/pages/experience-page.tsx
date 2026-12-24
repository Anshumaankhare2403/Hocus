import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Briefcase, Pencil, Plus, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import type { ExperienceRecord } from '@autoapply/shared-types';
import { experienceSchema, type ExperienceInput } from '@autoapply/validation';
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
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

type ExperienceFormInput = z.input<typeof experienceSchema>;

export function ExperiencePage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<ExperienceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ExperienceRecord | null>(null);
  const [responsibilitiesText, setResponsibilitiesText] = React.useState('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ExperienceFormInput, unknown, ExperienceInput>({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      companyName: '',
      jobTitle: '',
      employmentType: 'full-time',
      startDate: '',
      endDate: '',
      currentlyWorking: false,
      jobDescription: '',
      responsibilities: [],
    },
  });

  const currentlyWorking = watch('currentlyWorking');

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiRequest<{ experience: ExperienceRecord[] }>('/api/experience');
        if (active) setItems(res.experience);
      } catch (err) {
        if (active) {
          toast({
            title: 'Failed to load experience',
            description: err instanceof ApiError ? err.message : undefined,
            variant: 'error',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [toast]);

  const openNew = () => {
    setEditing(null);
    setResponsibilitiesText('');
    reset({
      companyName: '',
      jobTitle: '',
      employmentType: 'full-time',
      startDate: '',
      endDate: '',
      currentlyWorking: false,
      jobDescription: '',
      responsibilities: [],
    });
    setDialogOpen(true);
  };

  const openEdit = (item: ExperienceRecord) => {
    setEditing(item);
    setResponsibilitiesText(item.responsibilities.join('\n'));
    reset({
      companyName: item.companyName,
      jobTitle: item.jobTitle,
      employmentType: item.employmentType,
      startDate: item.startDate,
      endDate: item.endDate || '',
      currentlyWorking: item.currentlyWorking,
      jobDescription: item.jobDescription,
      responsibilities: item.responsibilities,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: ExperienceInput) => {
    const responsibilities = responsibilitiesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: ExperienceInput = {
      ...values,
      endDate: values.currentlyWorking ? null : values.endDate || null,
      responsibilities,
    };

    try {
      if (editing) {
        const res = await apiRequest<{ experience: ExperienceRecord }>(
          `/api/experience/${editing.id}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setItems((prev) => prev.map((it) => (it.id === editing.id ? res.experience : it)));
        toast({ title: 'Work experience updated', variant: 'success' });
      } else {
        const res = await apiRequest<{ experience: ExperienceRecord }>('/api/experience', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setItems((prev) => [res.experience, ...prev]);
        toast({ title: 'Work experience added', variant: 'success' });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: 'Failed to save work experience',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/experience/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
      toast({ title: 'Experience record removed', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to delete experience',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Work Experience</h1>
          <p className="text-sm text-muted-foreground">
            Track roles, employment types, timelines, descriptions, and bullet responsibilities.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Add Experience
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No work experience added"
          description="Add internships, full-time roles, or freelance work to populate experience sections automatically."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Add First Role
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{item.jobTitle}</CardTitle>
                    <Badge variant="secondary" className="capitalize">
                      {item.employmentType}
                    </Badge>
                    {item.currentlyWorking ? <Badge variant="success">Current</Badge> : null}
                  </div>
                  <CardDescription className="mt-1">
                    {item.companyName} · {item.startDate} –{' '}
                    {item.currentlyWorking ? 'Present' : item.endDate || 'N/A'}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit experience"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete experience"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {item.jobDescription ? (
                  <p className="text-muted-foreground">{item.jobDescription}</p>
                ) : null}
                {item.responsibilities.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {item.responsibilities.map((resp, idx) => (
                      <li key={idx}>{resp}</li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Work Experience' : 'Add Work Experience'}</DialogTitle>
            <DialogDescription>
              Add company details, role dates, and responsibilities.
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
              <div className="space-y-1.5">
                <Label htmlFor="employmentType">Employment Type</Label>
                <NativeSelect id="employmentType" {...register('employmentType')}>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="internship">Internship</option>
                  <option value="contract">Contract</option>
                  <option value="freelance">Freelance</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="startDate">Start Date</Label>
                <Input id="startDate" type="month" {...register('startDate')} />
                {errors.startDate ? (
                  <p className="text-xs text-destructive">{errors.startDate.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="month"
                  disabled={Boolean(currentlyWorking)}
                  {...register('endDate')}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 rounded" {...register('currentlyWorking')} />
              I currently work here
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="jobDescription">Job Description</Label>
              <Textarea id="jobDescription" {...register('jobDescription')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="responsibilities">Key Responsibilities (one per line)</Label>
              <Textarea
                id="responsibilities"
                value={responsibilitiesText}
                onChange={(e) => setResponsibilitiesText(e.target.value)}
                placeholder={'Built REST APIs in Node.js\nReduced p95 latency by 35%'}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Experience'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

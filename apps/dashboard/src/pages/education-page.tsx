import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import type { EducationRecord } from '@autoapply/shared-types';
import { educationSchema, type EducationInput } from '@autoapply/validation';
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
import { useToast } from '@/components/ui/toast';

type EducationFormValues = z.input<typeof educationSchema>;

const EMPTY_EDU: EducationFormValues = {
  institution: '',
  degree: '',
  specialization: '',
  startYear: new Date().getFullYear() - 4,
  graduationYear: new Date().getFullYear(),
  score: '',
  scoreType: 'cgpa',
  isCurrent: false,
};

export function EducationPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<EducationRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EducationRecord | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EducationFormValues, unknown, EducationInput>({
    resolver: zodResolver(educationSchema),
    defaultValues: EMPTY_EDU,
  });

  const isCurrent = watch('isCurrent');

  const loadItems = React.useCallback(async () => {
    try {
      const res = await apiRequest<{ education: EducationRecord[] }>('/api/education');
      setItems(res.education);
    } catch (err) {
      toast({
        title: 'Failed to load education records',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const openNew = () => {
    setEditing(null);
    reset(EMPTY_EDU);
    setDialogOpen(true);
  };

  const openEdit = (item: EducationRecord) => {
    setEditing(item);
    reset({
      institution: item.institution,
      degree: item.degree,
      specialization: item.specialization,
      startYear: item.startYear,
      graduationYear: item.graduationYear ?? null,
      score: item.score,
      scoreType: item.scoreType,
      isCurrent: item.isCurrent,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: EducationInput) => {
    try {
      if (editing) {
        const res = await apiRequest<{ education: EducationRecord }>(
          `/api/education/${editing.id}`,
          { method: 'PUT', body: JSON.stringify(values) }
        );
        setItems((prev) => prev.map((it) => (it.id === editing.id ? res.education : it)));
        toast({ title: 'Education record updated', variant: 'success' });
      } else {
        const res = await apiRequest<{ education: EducationRecord }>('/api/education', {
          method: 'POST',
          body: JSON.stringify(values),
        });
        setItems((prev) => [res.education, ...prev]);
        toast({ title: 'Education record added', variant: 'success' });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: 'Failed to save education record',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/education/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
      toast({ title: 'Education record removed', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to delete education record',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Education Management</h1>
          <p className="text-sm text-muted-foreground">
            Store multiple degrees, institutions, graduation years, and CGPA / percentage scores.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Add Education
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No education records yet"
          description="Add your university, degree, specialization, and grades so application forms fill accurately."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Add First Degree
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div>
                  <CardTitle className="text-base">{item.institution}</CardTitle>
                  <CardDescription className="mt-1">
                    {item.degree} · {item.specialization}
                  </CardDescription>
                </div>
                {item.isCurrent ? <Badge variant="success">Currently Studying</Badge> : null}
              </CardHeader>
              <CardContent className="flex items-center justify-between pt-2">
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p>
                    Years: {item.startYear} –{' '}
                    {item.isCurrent ? 'Present' : item.graduationYear ?? 'N/A'}
                  </p>
                  <p>
                    Score: <span className="font-medium text-foreground">{item.score}</span> (
                    {item.scoreType === 'cgpa' ? 'CGPA' : '%'})
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit education"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete education"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Education' : 'Add Education Record'}</DialogTitle>
            <DialogDescription>
              Provide academic details as they should appear on job applications.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="institution">College / University</Label>
              <Input id="institution" {...register('institution')} />
              {errors.institution ? (
                <p className="text-xs text-destructive">{errors.institution.message}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="degree">Degree</Label>
                <Input id="degree" placeholder="B.Tech / B.S. / M.S." {...register('degree')} />
                {errors.degree ? (
                  <p className="text-xs text-destructive">{errors.degree.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="specialization">Specialization / Major</Label>
                <Input
                  id="specialization"
                  placeholder="Computer Science"
                  {...register('specialization')}
                />
                {errors.specialization ? (
                  <p className="text-xs text-destructive">{errors.specialization.message}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="startYear">Start Year</Label>
                <Input id="startYear" type="number" {...register('startYear')} />
                {errors.startYear ? (
                  <p className="text-xs text-destructive">{errors.startYear.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="graduationYear">Graduation Year</Label>
                <Input
                  id="graduationYear"
                  type="number"
                  disabled={Boolean(isCurrent)}
                  {...register('graduationYear')}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="scoreType">Score Format</Label>
                <NativeSelect id="scoreType" {...register('scoreType')}>
                  <option value="cgpa">CGPA</option>
                  <option value="percentage">Percentage</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="score">Score</Label>
                <Input id="score" placeholder="8.9 or 89%" {...register('score')} />
                {errors.score ? (
                  <p className="text-xs text-destructive">{errors.score.message}</p>
                ) : null}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 rounded" {...register('isCurrent')} />
              Currently pursuing this degree
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Record'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

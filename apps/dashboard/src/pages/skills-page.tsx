import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Award, Plus, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import type { SkillCategory, SkillRecord } from '@autoapply/shared-types';
import { skillSchema, type SkillInput } from '@autoapply/validation';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  technical: 'Technical Skills',
  programming_language: 'Programming Languages',
  framework: 'Frameworks & Libraries',
  cloud: 'Cloud Technologies',
  database: 'Databases',
  soft_skill: 'Soft Skills',
  certification: 'Certifications',
  language: 'Languages Known',
};

type SkillFormValues = z.input<typeof skillSchema>;

export function SkillsPage() {
  const { toast } = useToast();
  const [skills, setSkills] = React.useState<SkillRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeCategory, setActiveCategory] = React.useState<'all' | SkillCategory>('all');
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SkillFormValues, unknown, SkillInput>({
    resolver: zodResolver(skillSchema),
    defaultValues: {
      category: 'technical',
      name: '',
      proficiency: 'advanced',
      issuer: '',
      issueDate: '',
      expiryDate: '',
      credentialUrl: '',
    },
  });

  const selectedCategory = watch('category');

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiRequest<{ skills: SkillRecord[] }>('/api/skills');
        if (active) setSkills(res.skills);
      } catch (err) {
        if (active) {
          toast({
            title: 'Failed to load skills',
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

  const openAdd = (presetCategory?: SkillCategory) => {
    reset({
      category: presetCategory || (activeCategory === 'all' ? 'technical' : activeCategory),
      name: '',
      proficiency: 'advanced',
      issuer: '',
      issueDate: '',
      expiryDate: '',
      credentialUrl: '',
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: SkillInput) => {
    try {
      const res = await apiRequest<{ skill: SkillRecord }>('/api/skills', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSkills((prev) => [...prev, res.skill]);
      setDialogOpen(false);
      toast({ title: `${res.skill.name} added`, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to add skill',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/skills/${id}`, { method: 'DELETE' });
      setSkills((prev) => prev.filter((s) => s.id !== id));
      toast({ title: 'Removed', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to delete item',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const categories = Object.keys(CATEGORY_LABELS) as SkillCategory[];
  const visibleCategories = activeCategory === 'all' ? categories : [activeCategory];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Skills & Certifications</h1>
          <p className="text-sm text-muted-foreground">
            Organize languages, frameworks, cloud platforms, databases, certifications, and spoken languages.
          </p>
        </div>
        <Button onClick={() => openAdd()}>
          <Plus className="h-4 w-4" />
          Add Skill / Cert
        </Button>
      </div>

      <Tabs
        value={activeCategory}
        onValueChange={(v) => setActiveCategory(v as 'all' | SkillCategory)}
      >
        <TabsList className="h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="all">All ({skills.length})</TabsTrigger>
          {categories.map((cat) => (
            <TabsTrigger key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={activeCategory} className="space-y-4">
          {loading ? (
            <Skeleton className="h-56 rounded-xl" />
          ) : skills.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No skills or certifications yet"
              description="Add technical skills, cloud technologies, certifications, and spoken languages."
              action={
                <Button onClick={() => openAdd()}>
                  <Plus className="h-4 w-4" />
                  Add First Skill
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleCategories.map((cat) => {
                const catItems = skills.filter((s) => s.category === cat);
                if (activeCategory === 'all' && catItems.length === 0) return null;
                return (
                  <Card key={cat}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                      <div>
                        <CardTitle className="text-base">{CATEGORY_LABELS[cat]}</CardTitle>
                        <CardDescription>{catItems.length} item(s)</CardDescription>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => openAdd(cat)}>
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    </CardHeader>
                    <CardContent>
                      {catItems.length === 0 ? (
                        <p className="text-xs text-muted-foreground">None added in this category.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {catItems.map((item) => (
                            <div
                              key={item.id}
                              className="inline-flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm"
                            >
                              <span className="font-medium">{item.name}</span>
                              {item.proficiency ? (
                                <Badge variant="outline" className="text-[11px] capitalize">
                                  {item.proficiency}
                                </Badge>
                              ) : null}
                              {item.issuer ? (
                                <span className="text-xs text-muted-foreground">
                                  ({item.issuer})
                                </span>
                              ) : null}
                              <button
                                type="button"
                                aria-label={`Remove ${item.name}`}
                                onClick={() => handleDelete(item.id)}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Skill or Certification</DialogTitle>
            <DialogDescription>
              Categorize your skill so autofill and resume matchers can surface it accurately.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category">Category</Label>
                <NativeSelect id="category" {...register('category')}>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proficiency">Proficiency</Label>
                <NativeSelect id="proficiency" {...register('proficiency')}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="expert">Expert</option>
                  <option value="conversational">Conversational</option>
                  <option value="fluent">Fluent</option>
                  <option value="native">Native</option>
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="skill-name">Name</Label>
              <Input
                id="skill-name"
                placeholder={
                  selectedCategory === 'certification'
                    ? 'AWS Certified Solutions Architect'
                    : 'TypeScript'
                }
                {...register('name')}
              />
              {errors.name ? (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              ) : null}
            </div>

            {selectedCategory === 'certification' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="issuer">Issuing Organization</Label>
                  <Input id="issuer" placeholder="Amazon Web Services" {...register('issuer')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="issueDate">Issue Date</Label>
                  <Input id="issueDate" type="month" {...register('issueDate')} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="credentialUrl">Credential URL</Label>
                  <Input
                    id="credentialUrl"
                    placeholder="https://www.credly.com/..."
                    {...register('credentialUrl')}
                  />
                  {errors.credentialUrl ? (
                    <p className="text-xs text-destructive">{errors.credentialUrl.message}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Add Item'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

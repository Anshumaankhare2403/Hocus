import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, Trash2 } from 'lucide-react';
import type { UserProfile } from '@autoapply/shared-types';
import type { z } from 'zod';
import { profileSchema, type ProfileInput } from '@autoapply/validation';
import { apiRequest, ApiError } from '@/lib/api';
import { getLocalKV, setLocalKV } from '@/lib/indexeddb';
import { useAuth } from '@/contexts/auth-context';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

const LOCAL_PROFILE_KEY = 'local_profile_draft';

const EMPTY_PROFILE: ProfileInput = {
  firstName: '',
  lastName: '',
  fullName: '',
  email: '',
  phone: '',
  alternatePhone: '',
  dateOfBirth: '',
  gender: '',
  currentCity: '',
  state: '',
  country: '',
  postalCode: '',
  fullAddress: '',
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
  headline: '',
  summary: '',
};

export function ProfilePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof profileSchema>, unknown, ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: EMPTY_PROFILE,
  });

  const firstName = watch('firstName');
  const lastName = watch('lastName');

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (user?.localOnlyMode) {
          const local = await getLocalKV<ProfileInput>(LOCAL_PROFILE_KEY);
          if (active && local) reset({ ...EMPTY_PROFILE, ...local });
        } else {
          const data = await apiRequest<{ profile: UserProfile | null }>('/api/profile');
          if (active && data.profile) {
            reset({ ...EMPTY_PROFILE, ...data.profile });
          } else if (active && user) {
            reset({ ...EMPTY_PROFILE, email: user.email, fullName: user.name });
          }
        }
      } catch (err) {
        toast({
          title: 'Failed to load profile',
          description: err instanceof ApiError ? err.message : undefined,
          variant: 'error',
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reset, toast, user]);

  const syncFullName = () => {
    const combined = `${firstName || ''} ${lastName || ''}`.trim();
    if (combined) {
      setValue('fullName', combined, { shouldValidate: true, shouldDirty: true });
    }
  };

  const onSubmit = async (values: ProfileInput) => {
    try {
      if (user?.localOnlyMode) {
        await setLocalKV(LOCAL_PROFILE_KEY, values);
        toast({
          title: 'Saved locally in IndexedDB',
          description: 'Local-Only Mode is active; profile was not uploaded to cloud.',
          variant: 'success',
        });
        return;
      }

      const data = await apiRequest<{ profile: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(values),
      });
      await setLocalKV(LOCAL_PROFILE_KEY, data.profile);
      reset({ ...EMPTY_PROFILE, ...data.profile });
      toast({ title: 'Personal information saved', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save profile',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleClearProfile = async () => {
    try {
      if (!user?.localOnlyMode) {
        await apiRequest('/api/profile', { method: 'DELETE' });
      }
      await setLocalKV(LOCAL_PROFILE_KEY, EMPTY_PROFILE);
      reset(EMPTY_PROFILE);
      setConfirmClearOpen(false);
      toast({ title: 'Profile cleared', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Unable to clear profile',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  if (loading) {
    return <Skeleton className="h-[520px] w-full rounded-xl" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Personal Information</h1>
          <p className="text-sm text-muted-foreground">
            Master profile used by the Chrome extension when autofilling job applications.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setConfirmClearOpen(true)}>
          <Trash2 className="h-4 w-4 text-destructive" />
          Clear Profile
        </Button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identity & Contact</CardTitle>
            <CardDescription>Primary details matched across application forms</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">First Name</Label>
              <Input id="firstName" {...register('firstName')} />
              {errors.firstName ? (
                <p className="text-xs text-destructive">{errors.firstName.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last Name</Label>
              <Input id="lastName" {...register('lastName')} />
              {errors.lastName ? (
                <p className="text-xs text-destructive">{errors.lastName.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="fullName">Full Name</Label>
                <button
                  type="button"
                  onClick={syncFullName}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Combine first + last
                </button>
              </div>
              <Input id="fullName" {...register('fullName')} />
              {errors.fullName ? (
                <p className="text-xs text-destructive">{errors.fullName.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register('email')} />
              {errors.email ? (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" placeholder="+1 555 010 9988" {...register('phone')} />
              {errors.phone ? (
                <p className="text-xs text-destructive">{errors.phone.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="alternatePhone">Alternate Phone</Label>
              <Input id="alternatePhone" {...register('alternatePhone')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dateOfBirth">Date of Birth</Label>
              <Input id="dateOfBirth" type="date" {...register('dateOfBirth')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gender">Gender (Optional)</Label>
              <NativeSelect id="gender" {...register('gender')}>
                <option value="">Prefer not to specify</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="headline">Professional Headline (Optional)</Label>
              <Input
                id="headline"
                placeholder="Full Stack Software Engineer"
                {...register('headline')}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location & Address</CardTitle>
            <CardDescription>Used for city, state, country, postal code, and address fields</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="currentCity">Current City</Label>
              <Input id="currentCity" {...register('currentCity')} />
              {errors.currentCity ? (
                <p className="text-xs text-destructive">{errors.currentCity.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="state">State / Province</Label>
              <Input id="state" {...register('state')} />
              {errors.state ? (
                <p className="text-xs text-destructive">{errors.state.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="country">Country</Label>
              <Input id="country" {...register('country')} />
              {errors.country ? (
                <p className="text-xs text-destructive">{errors.country.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="postalCode">Postal Code</Label>
              <Input id="postalCode" {...register('postalCode')} />
              {errors.postalCode ? (
                <p className="text-xs text-destructive">{errors.postalCode.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
              <Label htmlFor="fullAddress">Full Address</Label>
              <Input id="fullAddress" {...register('fullAddress')} />
              {errors.fullAddress ? (
                <p className="text-xs text-destructive">{errors.fullAddress.message}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Links & Summary</CardTitle>
            <CardDescription>Public developer and portfolio links</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="linkedinUrl">LinkedIn URL</Label>
              <Input
                id="linkedinUrl"
                placeholder="https://linkedin.com/in/username"
                {...register('linkedinUrl')}
              />
              {errors.linkedinUrl ? (
                <p className="text-xs text-destructive">{errors.linkedinUrl.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="githubUrl">GitHub URL</Label>
              <Input
                id="githubUrl"
                placeholder="https://github.com/username"
                {...register('githubUrl')}
              />
              {errors.githubUrl ? (
                <p className="text-xs text-destructive">{errors.githubUrl.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="portfolioUrl">Portfolio URL</Label>
              <Input
                id="portfolioUrl"
                placeholder="https://yourportfolio.dev"
                {...register('portfolioUrl')}
              />
              {errors.portfolioUrl ? (
                <p className="text-xs text-destructive">{errors.portfolioUrl.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="summary">Professional Summary (Optional)</Label>
              <Textarea
                id="summary"
                placeholder="Concise background summary for generic cover/about textareas..."
                {...register('summary')}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Saving...' : 'Save Personal Profile'}
          </Button>
        </div>
      </form>

      <Dialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear personal profile?</DialogTitle>
            <DialogDescription>
              This deletes your saved personal details from AutoApply Pro. Your uploaded resumes and tracked applications remain intact.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClearOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleClearProfile}>
              Clear Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

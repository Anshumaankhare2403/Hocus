import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@autoapply/validation';
import { useAuth } from '@/contexts/auth-context';
import { ApiError } from '@/lib/api';
import { HocusBadgeLogo } from '@/components/brand/hocus-brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      toast({ title: 'Welcome back', variant: 'success' });
      const from = (location.state as { from?: string } | null)?.from || '/overview';
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#222222] p-4 text-[#DADAD6]">
      <div className="mb-6 flex flex-col items-center gap-2">
        <HocusBadgeLogo size="md" />
      </div>

      <Card className="w-full max-w-md border-[#424242] bg-[#1C1C1C] text-[#DADAD6] shadow-elevated">
        <CardHeader className="space-y-1.5 border-b border-[#323232] pb-4">
          <p className="editorial-label text-[#9E9E98]">AUTOAPPLY PRO // ACCESS</p>
          <CardTitle className="text-xl">Sign in to your workspace</CardTitle>
          <CardDescription className="text-[#9E9E98]">
            Manage your master career profile, resumes, and autofill extension
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError ? (
              <div
                role="alert"
                className="rounded-sm border border-destructive/60 bg-destructive/15 px-3 py-2 text-xs text-red-200"
              >
                {serverError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="editorial-label text-[#9E9E98]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="border-[#3A3A3A] bg-[#222222] text-[#DADAD6] placeholder:text-[#6E6E68]"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-red-400">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="editorial-label text-[#9E9E98]">
                  Password
                </Label>
                <Link
                  to="/forgot-password"
                  className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#DADAD6] underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="border-[#3A3A3A] bg-[#222222] text-[#DADAD6]"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-red-400">{errors.password.message}</p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full border-[#DADAD6] bg-[#DADAD6] text-[#1C1C1C] hover:bg-[#EAEAE6]"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[#9E9E98]">
            New to Hocus · AutoApply Pro?{' '}
            <Link to="/register" className="font-mono font-medium text-[#DADAD6] underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema, type ResetPasswordInput } from '@autoapply/validation';
import { apiRequest, ApiError } from '@/lib/api';
import { HocusBadgeLogo } from '@/components/brand/hocus-brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: searchParams.get('token') || '',
      password: '',
    },
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    setServerError(null);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(values),
      });
      toast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      navigate('/login');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to reset password');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#222222] p-4 text-[#DADAD6]">
      <div className="mb-6">
        <HocusBadgeLogo size="sm" />
      </div>

      <Card className="w-full max-w-md border-[#424242] bg-[#1C1C1C] text-[#DADAD6] shadow-elevated">
        <CardHeader className="border-b border-[#323232] pb-4">
          <p className="editorial-label text-[#9E9E98]">AUTOAPPLY PRO // CREDENTIALS</p>
          <CardTitle className="text-xl">Reset Password</CardTitle>
          <CardDescription className="text-[#9E9E98]">
            Paste your reset token and choose a new strong password.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {serverError ? (
            <div className="rounded-sm border border-destructive/60 bg-destructive/15 px-3 py-2 text-xs text-red-200">
              {serverError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="token" className="editorial-label text-[#9E9E98]">
                Reset Token
              </Label>
              <Input
                id="token"
                className="border-[#3A3A3A] bg-[#222222] font-mono text-xs text-[#DADAD6]"
                {...register('token')}
              />
              {errors.token ? (
                <p className="text-xs text-red-400">{errors.token.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="editorial-label text-[#9E9E98]">
                New Password
              </Label>
              <Input
                id="password"
                type="password"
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
              {isSubmitting ? 'Resetting...' : 'Reset Password'}
            </Button>
          </form>

          <p className="text-center font-mono text-[11px] text-[#9E9E98]">
            <Link to="/login" className="text-[#DADAD6] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

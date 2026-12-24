import * as React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@autoapply/validation';
import { apiRequest, ApiError } from '@/lib/api';
import { HocusBadgeLogo } from '@/components/brand/hocus-brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ForgotPasswordPage() {
  const [message, setMessage] = React.useState<string | null>(null);
  const [devResetToken, setDevResetToken] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setServerError(null);
    setMessage(null);
    setDevResetToken(null);
    try {
      const res = await apiRequest<{
        message: string;
        devResetPreview?: { resetToken: string; expiresAt: string };
      }>('/api/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(values),
      });
      setMessage(res.message);
      if (res.devResetPreview?.resetToken) {
        setDevResetToken(res.devResetPreview.resetToken);
      }
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to send reset request');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#222222] p-4 text-[#DADAD6]">
      <div className="mb-6">
        <HocusBadgeLogo size="sm" />
      </div>

      <Card className="w-full max-w-md border-[#424242] bg-[#1C1C1C] text-[#DADAD6] shadow-elevated">
        <CardHeader className="border-b border-[#323232] pb-4">
          <p className="editorial-label text-[#9E9E98]">AUTOAPPLY PRO // RECOVERY</p>
          <CardTitle className="text-xl">Forgot Password</CardTitle>
          <CardDescription className="text-[#9E9E98]">
            Enter your account email to generate a secure password reset token.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {serverError ? (
            <div className="rounded-sm border border-destructive/60 bg-destructive/15 px-3 py-2 text-xs text-red-200">
              {serverError}
            </div>
          ) : null}

          {message ? (
            <div className="space-y-2 rounded-sm border border-emerald-500/50 bg-emerald-950/40 px-3 py-2.5 text-xs">
              <p>{message}</p>
              {devResetToken ? (
                <div className="pt-1">
                  <p className="font-mono text-[10px] uppercase text-[#9E9E98]">
                    Local development reset shortcut:
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                    className="font-mono font-medium text-[#DADAD6] underline"
                  >
                    Continue to Reset Password
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="editorial-label text-[#9E9E98]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                className="border-[#3A3A3A] bg-[#222222] text-[#DADAD6]"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-red-400">{errors.email.message}</p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full border-[#DADAD6] bg-[#DADAD6] text-[#1C1C1C] hover:bg-[#EAEAE6]"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Sending...' : 'Request Reset'}
            </Button>
          </form>

          <div className="flex justify-between font-mono text-[11px] text-[#9E9E98]">
            <Link to="/login" className="text-[#DADAD6] hover:underline">
              Back to Sign In
            </Link>
            <Link to="/reset-password" className="text-[#DADAD6] hover:underline">
              Already have a token?
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

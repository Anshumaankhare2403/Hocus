import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, Link2, ShieldAlert, Unplug } from 'lucide-react';
import type { ThemeMode, UserAccount } from '@autoapply/shared-types';
import { changePasswordSchema } from '@autoapply/validation';
import { z } from 'zod';
import { useAuth } from '@/contexts/auth-context';
import { API_BASE_URL, apiRequest, ApiError, setAuthToken } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';

type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

export function SettingsPage() {
  const { user, updateSettings, setUserDirect } = useAuth();
  const { toast } = useToast();
  const [name, setName] = React.useState(user?.name || '');
  const [themePref, setThemePref] = React.useState<ThemeMode>(user?.themePreference || 'dark');
  const [localOnlyMode, setLocalOnlyMode] = React.useState(Boolean(user?.localOnlyMode));
  const [savingAccount, setSavingAccount] = React.useState(false);

  const [extensionToken, setExtensionToken] = React.useState<string | null>(null);
  const [copiedToken, setCopiedToken] = React.useState(false);
  const [connectingExt, setConnectingExt] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      setName(user.name);
      setThemePref(user.themePreference || 'light');
      setLocalOnlyMode(Boolean(user.localOnlyMode));
    }
  }, [user]);

  const {
    register,
    handleSubmit,
    reset: resetPasswordForm,
    formState: { errors: pwErrors, isSubmitting: changingPw },
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
  });

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      await updateSettings({ name, themePreference: themePref, localOnlyMode });
      toast({ title: 'Settings updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to update settings',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const handlePasswordChange = async (values: ChangePasswordForm) => {
    try {
      const res = await apiRequest<{ message: string; token: string }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify(values),
      });
      setAuthToken(res.token);
      resetPasswordForm();
      toast({ title: 'Password updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Unable to update password',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleConnectExtension = async () => {
    setConnectingExt(true);
    try {
      const res = await apiRequest<{ extensionToken: string; user: UserAccount }>(
        '/api/extension/connect',
        {
          method: 'POST',
          body: JSON.stringify({
            deviceName: 'AutoApply Pro Chrome Extension',
            extensionVersion: '1.0.0',
          }),
        }
      );
      setUserDirect(res.user);
      setExtensionToken(res.extensionToken);

      // Post handshake message for the AutoApply Pro Chrome extension dashboard bridge
      window.postMessage(
        {
          type: 'AUTOAPPLY_EXTENSION_PAIR',
          payload: {
            extensionToken: res.extensionToken,
            apiBaseUrl: API_BASE_URL,
            user: { id: res.user.id, email: res.user.email, name: res.user.name },
          },
        },
        window.location.origin
      );

      toast({
        title: 'Extension token issued',
        description: 'Sent secure pairing payload to extension bridge (or copy token below).',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Failed to connect extension',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setConnectingExt(false);
    }
  };

  const handleDisconnectExtension = async () => {
    try {
      const res = await apiRequest<{ user: UserAccount }>('/api/extension/disconnect', {
        method: 'POST',
      });
      setUserDirect(res.user);
      setExtensionToken(null);
      window.postMessage({ type: 'AUTOAPPLY_EXTENSION_DISCONNECT' }, window.location.origin);
      toast({ title: 'Extension disconnected', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to disconnect extension',
        description: err instanceof ApiError ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const copyToken = async () => {
    if (!extensionToken) return;
    await navigator.clipboard.writeText(extensionToken);
    setCopiedToken(true);
    window.setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account & Extension Settings</h1>
        <p className="text-sm text-muted-foreground">
          Control theme preferences, local-only privacy mode, security, and Chrome extension pairing.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Chrome Extension Pairing</CardTitle>
              <CardDescription>
                Authenticate your local Chrome extension with a scoped extension token.
              </CardDescription>
            </div>
            <Badge variant={user?.extensionConnectedAt ? 'success' : 'secondary'}>
              {user?.extensionConnectedAt ? 'Connected' : 'Disconnected'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleConnectExtension} disabled={connectingExt}>
              <Link2 className="h-4 w-4" />
              {connectingExt ? 'Generating Token...' : 'Connect / Re-pair Extension'}
            </Button>
            {user?.extensionConnectedAt ? (
              <Button variant="outline" onClick={handleDisconnectExtension}>
                <Unplug className="h-4 w-4" />
                Disconnect Extension
              </Button>
            ) : null}
          </div>

          {extensionToken ? (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="font-medium">
                Scoped Extension Token (paste into Extension Popup Settings if manual pairing is needed):
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 truncate rounded border bg-background px-2.5 py-1.5 font-mono">
                  {extensionToken}
                </code>
                <Button size="sm" variant="outline" onClick={copyToken}>
                  {copiedToken ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedToken ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile & Privacy Preferences</CardTitle>
            <CardDescription>
              Configure display settings and user-controlled cloud synchronization
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="settings-name">Display Name</Label>
                <Input
                  id="settings-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-theme">Color Theme</Label>
                <NativeSelect
                  id="settings-theme"
                  value={themePref}
                  onChange={(e) => setThemePref(e.target.value as ThemeMode)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="system">System default</option>
                </NativeSelect>
              </div>

              <div className="flex items-start justify-between gap-4 rounded-lg border p-3.5">
                <div className="space-y-1">
                  <Label htmlFor="local-only-switch" className="text-sm font-medium">
                    Local-Only Mode (IndexedDB)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Keep newly saved profile drafts and local resumes inside your browser IndexedDB instead of uploading files to cloud storage.
                  </p>
                </div>
                <Switch
                  id="local-only-switch"
                  checked={localOnlyMode}
                  onCheckedChange={setLocalOnlyMode}
                />
              </div>

              <Button type="submit" disabled={savingAccount}>
                {savingAccount ? 'Saving...' : 'Save Preferences'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>
              Updating your password rotates your token version and invalidates older sessions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(handlePasswordChange)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  {...register('currentPassword')}
                />
                {pwErrors.currentPassword ? (
                  <p className="text-xs text-destructive">{pwErrors.currentPassword.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New Password</Label>
                <Input id="newPassword" type="password" {...register('newPassword')} />
                {pwErrors.newPassword ? (
                  <p className="text-xs text-destructive">{pwErrors.newPassword.message}</p>
                ) : null}
              </div>

              <Button type="submit" variant="secondary" disabled={changingPw}>
                <ShieldAlert className="h-4 w-4" />
                {changingPw ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

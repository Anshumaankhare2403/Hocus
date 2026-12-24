import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@/components/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { AppShell } from '@/components/layout/app-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { LoginPage } from '@/pages/auth/login-page';
import { RegisterPage } from '@/pages/auth/register-page';
import { ForgotPasswordPage } from '@/pages/auth/forgot-password-page';
import { ResetPasswordPage } from '@/pages/auth/reset-password-page';
import { OverviewContainer } from '@/pages/overview-container';
import { ProfilePage } from '@/pages/profile-page';
import { EducationPage } from '@/pages/education-page';
import { ExperiencePage } from '@/pages/experience-page';
import { SkillsPage } from '@/pages/skills-page';
import { ResumesPage } from '@/pages/resumes-page';
import { ApplicationsPage } from '@/pages/applications-page';
import { SettingsPage } from '@/pages/settings-page';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      extensionConnected={Boolean(user.extensionConnectedAt)}
      localOnlyMode={Boolean(user.localOnlyMode)}
      onLogout={() => {
        void logout();
      }}
    >
      {children}
    </AppShell>
  );
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/overview" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicOnly>
                    <LoginPage />
                  </PublicOnly>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnly>
                    <RegisterPage />
                  </PublicOnly>
                }
              />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route path="/" element={<Navigate to="/overview" replace />} />
              <Route
                path="/overview"
                element={
                  <ProtectedShell>
                    <OverviewContainer />
                  </ProtectedShell>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedShell>
                    <ProfilePage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/education"
                element={
                  <ProtectedShell>
                    <EducationPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/experience"
                element={
                  <ProtectedShell>
                    <ExperiencePage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/skills"
                element={
                  <ProtectedShell>
                    <SkillsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/resumes"
                element={
                  <ProtectedShell>
                    <ResumesPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/applications"
                element={
                  <ProtectedShell>
                    <ApplicationsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedShell>
                    <SettingsPage />
                  </ProtectedShell>
                }
              />
              <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;

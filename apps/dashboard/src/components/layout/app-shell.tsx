import * as React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Award,
  Briefcase,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Puzzle,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { HocusBadgeLogo } from '@/components/brand/hocus-brand';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/overview', icon: LayoutDashboard },
  { label: 'Personal Info', to: '/profile', icon: User },
  { label: 'Education', to: '/education', icon: GraduationCap },
  { label: 'Experience', to: '/experience', icon: Briefcase },
  { label: 'Skills & Certs', to: '/skills', icon: Award },
  { label: 'Resumes', to: '/resumes', icon: FileText },
  { label: 'Applications', to: '/applications', icon: ClipboardList },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
  userEmail?: string;
  extensionConnected?: boolean;
  localOnlyMode?: boolean;
  onLogout?: () => void;
}

export function AppShell({
  children,
  userName,
  userEmail,
  extensionConnected = false,
  localOnlyMode = false,
  onLogout,
}: AppShellProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const location = useLocation();

  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link
          to="/overview"
          className="block border-b px-4 py-4 transition-opacity hover:opacity-90"
        >
          <HocusBadgeLogo size="sm" className="w-full" />
          <div className="mt-2.5 flex items-center justify-between text-muted-foreground">
            <span className="editorial-label">AutoApply Pro</span>
            <span className="editorial-label">ESTD 2026</span>
          </div>
        </Link>

        <nav className="space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-sm border px-3 py-2 font-mono text-xs uppercase tracking-[0.07em] transition-colors',
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-transparent text-muted-foreground hover:border-border hover:bg-accent hover:text-accent-foreground'
                  )
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t p-4">
        <div className="rounded-sm border bg-muted/50 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em]">
              <Puzzle className="h-3.5 w-3.5" />
              Extension
            </span>
            <Badge variant={extensionConnected ? 'success' : 'secondary'}>
              {extensionConnected ? 'Connected' : 'Not paired'}
            </Badge>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {extensionConnected
              ? 'Ready to autofill supported job forms.'
              : 'Pair your Chrome extension in Settings.'}
          </p>
        </div>

        {userEmail ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide">
                {userName || 'Account'}
              </p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{userEmail}</p>
            </div>
            {onLogout ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Log out"
                title="Log out"
                onClick={onLogout}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-card lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 border-r bg-card shadow-elevated">
            <div className="flex justify-end p-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="h-[calc(100%-3rem)]">{sidebarContent}</div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="editorial-label text-muted-foreground">FORM FILLER W.E.</span>
              <span className="text-muted-foreground">/</span>
              {localOnlyMode ? (
                <Badge variant="warning" className="gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Local-Only
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Sync Ready
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to="/settings">Extension Sync</Link>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

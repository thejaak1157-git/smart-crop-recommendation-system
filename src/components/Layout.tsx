import { useState, type ReactNode } from 'react';
import {
  CloudRain,
  FileText,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Sprout,
  Sun,
  User,
  Wheat,
  X,
  Info,
  Home,
} from 'lucide-react';
import type { FarmerProfile, PageRoute } from '../types';

interface PublicLayoutProps {
  route: PageRoute;
  farmer: FarmerProfile | null;
  onNavigate: (route: PageRoute) => void;
  children: ReactNode;
}

export function PublicLayout({ route, farmer, onNavigate, children }: PublicLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: Array<{ label: string; route: PageRoute }> = [
    { label: 'Home', route: 'home' },
    { label: 'About', route: 'about' },
    { label: 'Crop Guide', route: 'crops' },
    { label: farmer ? 'Dashboard' : 'Sign In', route: farmer ? 'dashboard' : 'login' },
  ];

  const handleNav = (r: PageRoute) => {
    setMenuOpen(false);
    onNavigate(r);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-[1540px] flex-col bg-canvas xl:border-x xl:border-line">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-sm">
          <div className="flex h-[72px] items-center justify-between gap-8 px-4 sm:px-8 lg:px-11">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="font-display text-[2rem] font-bold leading-none tracking-[-0.03em] text-brand whitespace-nowrap shrink-0 cursor-pointer"
            >
              AgroSense
            </button>

            <nav className="hidden md:flex items-center gap-8 text-[0.88rem] font-medium text-ink-muted">
              {navItems.map((item) => {
                const active = route === item.route || (item.route === 'crops' && route === 'crop-detail');
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={`whitespace-nowrap shrink-0 cursor-pointer py-1.5 transition-colors hover:text-brand ${
                      active ? 'text-brand font-semibold border-b-[1.5px] border-brand' : 'border-b-[1.5px] border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav(farmer ? 'recommendations' : 'register')}
                className="hidden sm:inline-flex items-center justify-center rounded-full border border-brand bg-brand px-5 py-2.5 text-[0.84rem] font-semibold tracking-[-0.01em] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-brand-hover"
              >
                {farmer ? 'Open Workspace' : 'Get Started'}
              </button>

              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Toggle menu"
                className="inline-flex md:hidden items-center justify-center rounded-lg border border-line bg-surface p-2 text-ink cursor-pointer"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {menuOpen && (
            <div className="border-t border-line bg-canvas px-4 py-4 md:hidden">
              <div className="flex flex-col gap-2">
                {navItems.map((item) => (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleNav(farmer ? 'dashboard' : 'register')}
                  className="mt-1 w-full rounded-full bg-brand px-5 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  {farmer ? 'Open Workspace' : 'Get Started'}
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-line bg-canvas">
          <div className="flex flex-col gap-3 px-4 py-4 text-[0.78rem] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-11 lg:py-4">
            <div>
              <strong className="font-semibold text-ink">AgroSense</strong>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Smart Crop Recommendation System</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Historical precipitation data via Open-Meteo Archive API</span>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <button type="button" onClick={() => handleNav('about')} className="hover:text-brand cursor-pointer transition-colors">
                About Us
              </button>
              <button type="button" onClick={() => handleNav('crops')} className="hover:text-brand cursor-pointer transition-colors">
                Crop Guide
              </button>
              <button type="button" onClick={() => handleNav('login')} className="hover:text-brand cursor-pointer transition-colors">
                Farmer Login
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

interface WorkspaceLayoutProps {
  route: PageRoute;
  farmer: FarmerProfile;
  onNavigate: (route: PageRoute) => void;
  onLogout: () => void;
  children: ReactNode;
}

const SIDEBAR_GROUPS: Array<{
  title: string;
  items: Array<{ label: string; route: PageRoute; icon: typeof LayoutDashboard }>;
}> = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', route: 'dashboard', icon: LayoutDashboard },
      { label: 'Home Page', route: 'home', icon: Home },
      { label: 'About Project', route: 'about', icon: Info },
    ],
  },
  {
    title: 'Farm Inputs',
    items: [
      { label: 'Soil Details', route: 'soil', icon: Layers },
      { label: 'Soil Certificates', route: 'certificates', icon: FileText },
      { label: 'Location Setup', route: 'location', icon: MapPin },
      { label: 'Weather & Season', route: 'cultivation', icon: Sun },
    ],
  },
  {
    title: 'Analysis & Results',
    items: [
      { label: 'Rainfall Analysis', route: 'rainfall', icon: CloudRain },
      { label: 'Recommendations', route: 'recommendations', icon: Sprout },
      { label: 'Crop Library', route: 'crops', icon: Wheat },
      { label: 'Saved History', route: 'history', icon: History },
    ],
  },
  {
    title: 'Account',
    items: [{ label: 'Farmer Profile', route: 'profile', icon: User }],
  },
];

const ROUTE_TITLES: Record<PageRoute, string> = {
  home: 'Home',
  about: 'About Project',
  register: 'Register',
  login: 'Login',
  dashboard: 'Farmer Dashboard',
  soil: 'Soil Details',
  certificates: 'Soil Certificates',
  location: 'Agricultural Location',
  cultivation: 'Weather & Cultivation Period',
  rainfall: 'Historical Rainfall Analysis',
  recommendations: 'Crop Recommendations',
  crops: 'Crop Information Library',
  'crop-detail': 'Crop Details',
  history: 'Recommendation History',
  profile: 'Farmer Profile',
};

export function WorkspaceLayout({
  route,
  farmer,
  onNavigate,
  onLogout,
  children,
}: WorkspaceLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelect = (r: PageRoute) => {
    setSidebarOpen(false);
    onNavigate(r);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface border-r border-line">
      <div className="flex h-[72px] items-center justify-between px-5 border-b border-line">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="font-display text-[1.9rem] font-bold leading-none tracking-[-0.03em] text-brand cursor-pointer whitespace-nowrap"
        >
          AgroSense
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-muted lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-xs font-medium text-ink-muted">{group.title}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  route === item.route || (item.route === 'crops' && route === 'crop-detail');
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleSelect(item.route)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-brand-soft text-brand font-semibold'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-semibold text-ink">
            {farmer.fullName || farmer.username}
          </p>
          <p className="truncate text-xs text-ink-muted">{farmer.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-64 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-4 border-b border-line bg-canvas/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="inline-flex lg:hidden items-center justify-center rounded-lg border border-line bg-surface p-2 text-ink cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden sm:inline font-mono text-xs text-ink-muted whitespace-nowrap">Workspace</span>
              <span className="hidden sm:inline text-ink-muted" aria-hidden="true">/</span>
              <span className="truncate font-display text-xl font-semibold text-ink">
                {ROUTE_TITLES[route]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelect('recommendations')}
            className="inline-flex items-center justify-center rounded-full border border-brand bg-brand px-5 py-2 text-[0.84rem] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-brand-hover"
          >
            New Recommendation
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

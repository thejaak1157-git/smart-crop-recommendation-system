import { useState, type FormEvent } from 'react';
import { ArrowRight, CloudRain, Eye, EyeOff, FileText, MapPin, ShieldCheck, Sprout, Target } from 'lucide-react';
import { apiRequest, setAuthToken } from '../api';
import type { CropRecord, FarmerProfile, PageRoute } from '../types';
import { CropVisual } from '../components/CropVisual';

const HERO_IMG = '/src/assets/images/hero_farmland_1798273123288.jpg';
const SOIL_IMG = '/src/assets/images/soil_analysis_1798273123446.jpg';
const RAIN_IMG = '/src/assets/images/weather_monsoon_1798273123151.jpg';

export function HomePage({
  crops,
  farmer,
  onNavigate,
  onSelectCrop,
}: {
  crops: CropRecord[];
  farmer: FarmerProfile | null;
  onNavigate: (r: PageRoute) => void;
  onSelectCrop: (slug: string) => void;
}) {
  const featured = crops.filter((c) => Boolean(c.imageUrl)).slice(0, 3);

  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6 lg:pr-4">
            <p className="text-sm font-medium text-brand">
              Smart Crop Recommendation System
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Data-backed crop selection rooted in soil and five-year rainfall
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary">
              Record your field soil profile, upload lab testing certificates, geocode your farm
              location, and analyze five complete calendar years of Open-Meteo historical rainfall
              to evaluate suitable crops with transparent, explainable scoring.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(farmer ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 rounded-full border border-brand bg-brand px-6 py-3 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-brand-hover"
              >
                <span>{farmer ? 'Go to Dashboard' : 'Create Farmer Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-medium text-ink cursor-pointer transition-colors hover:bg-surface-muted"
              >
                <span>About Us</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 overflow-hidden rounded-xl border border-line bg-surface-muted sm:h-96 lg:h-full lg:min-h-[380px]">
              <img
                src={HERO_IMG}
                alt="Golden morning view of terraced agricultural farmland"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero split */}
        <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Soil Profiles', value: '6 Soil Types', note: 'Based on pH, N, P, K lab inputs' },
            { label: 'Historical Window', value: '5 Full Years', note: 'Open-Meteo daily precipitation archive' },
            { label: 'Crop Database', value: `${crops.length || 18} Crops`, note: 'FAO & ICAR reference guidelines' },
            { label: 'Scoring Method', value: 'Rule-Based', note: 'Transparent, non-probabilistic index' },
          ].map((stat) => (
            <div key={stat.label} className="bg-surface px-6 py-5">
              <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Overview */}
      <section className="border-t border-line bg-surface py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
              End-to-end agricultural decision workflow
            </h2>
            <p className="mt-3 text-base text-ink-secondary">
              Every recommendation stores verified field inputs, real archived precipitation, and
              clear agronomic explanations inside your private farmer workspace.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01. Soil & Lab Records',
                desc: 'Select sandy, clay, black, red, alluvial, or loamy soil. Add optional pH and NPK readings and upload PDF or image testing certificates securely.',
                icon: FileText,
              },
              {
                step: '02. Location Geocoding',
                desc: 'Look up your country, state, district, and city or village to resolve verified latitude, longitude, elevation, and timezone coordinates.',
                icon: MapPin,
              },
              {
                step: '03. Rainfall Analysis',
                desc: 'Collect five complete calendar years of daily rainfall from Open-Meteo, compute monthly averages, track missing days, and handle Dec–Jan seasons.',
                icon: CloudRain,
              },
              {
                step: '04. Explainable Ranking',
                desc: 'Evaluate soil, rainfall, pH, nutrients, and growing season compatibility with itemized scores, reasons, fertilizer tips, and pest prevention.',
                icon: Sprout,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-xl border border-line bg-canvas p-6">
                  <Icon className="h-5 w-5 text-brand" strokeWidth={1.8} />
                  <h3 className="mt-4 font-display text-lg font-semibold text-ink">{item.step}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Visual Feature Split */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="h-56 overflow-hidden bg-surface-muted">
              <img
                src={SOIL_IMG}
                alt="Fertile dark loamy soil sample on an agricultural lab table"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-6">
              <h3 className="font-display text-xl font-semibold text-ink">
                Honest soil data handling
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                If pH or NPK readings are not available from a lab report, AgroSense never fills in
                guessed defaults. Missing parameters are excluded and transparently flagged in your
                recommendation breakdown.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="h-56 overflow-hidden bg-surface-muted">
              <img
                src={RAIN_IMG}
                alt="Seasonal rainfall over healthy green crop fields"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-6">
              <h3 className="font-display text-xl font-semibold text-ink">
                Historical records, not forecasts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                All monthly averages are computed directly from the previous five complete calendar
                years of Open-Meteo archive data (Sum across 5 years ÷ 5), with missing observation
                days explicitly reported alongside every chart.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Crop Library Preview */}
      {featured.length > 0 && (
        <section className="border-t border-line bg-surface py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
                  Featured crop profiles
                </h2>
                <p className="mt-2 text-sm text-ink-secondary">
                  Explore agronomic soil, water, rainfall, fertilizer, and pest prevention guides.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('crops')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Browse all {crops.length} crops</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {featured.map((crop) => (
                <button
                  key={crop.id}
                  type="button"
                  onClick={() => onSelectCrop(crop.slug)}
                  className="group overflow-hidden rounded-xl border border-line bg-canvas text-left cursor-pointer transition-colors hover:border-line-strong"
                >
                  <CropVisual imageUrl={crop.imageUrl} name={crop.name} category={crop.category} className="h-48 w-full" />
                  <div className="p-5">
                    <p className="text-xs text-ink-muted">
                      {crop.category} · {crop.durationDays}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-ink group-hover:text-brand">
                      {crop.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-secondary">{crop.description}</p>
                    <p className="mt-3 text-xs font-mono text-ink-muted tabular-nums">
                      pH {crop.phMin}–{crop.phMax} · {crop.rainfallMinMm}–{crop.rainfallMaxMm} mm
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export function AboutPage(_props: { onNavigate: (r: PageRoute) => void }) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-11 lg:py-10">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-[1.05fr_1.35fr] lg:gap-10">
        {/* Left Editorial Column: About Us + Our Purpose */}
        <div className="flex flex-col justify-between gap-6">
          {/* 1. About Us */}
          <section className="space-y-4">
            <h1 className="font-display text-[clamp(2.4rem,3.4vw,3.3rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
              About Us
            </h1>
            <p className="text-[0.95rem] leading-[1.65] text-ink-muted">
              AgroSense is a simple, helpful platform designed for the Smart Crop Recommendation
              System. It brings soil details, location weather patterns, and easy-to-read crop
              guidance together in one place so farmers can plan each season with clarity.
            </p>
            <div className="overflow-hidden rounded-[10px] border border-line bg-surface-muted h-52 sm:h-56">
              <img
                src={HERO_IMG}
                alt="Green agricultural fields in morning sunlight"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </section>

          {/* 2. Our Purpose */}
          <section className="grid grid-cols-1 gap-4 rounded-[10px] border border-line bg-surface p-5 sm:grid-cols-[140px_1fr] sm:items-center">
            <div className="h-36 overflow-hidden rounded-[8px] bg-surface-muted sm:h-full">
              <img
                src={SOIL_IMG}
                alt="Rich fertile farm soil sample"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h2 className="font-display text-[1.45rem] font-bold leading-tight text-ink">
                Our Purpose
              </h2>
              <p className="mt-2 text-[0.86rem] leading-[1.6] text-ink-muted">
                Choosing the right crop each season can be difficult when weather and rainfall
                vary from year to year. Our purpose is to help farmers make better planting
                decisions using soil details, local weather conditions, and five years of past
                monthly rainfall data.
              </p>
            </div>
          </section>
        </div>

        {/* Right Editorial Column: How It Works + Data Storage and Privacy + Our Goal */}
        <div className="flex flex-col justify-between gap-5">
          {/* 3. How It Works */}
          <section className="rounded-[10px] border border-line bg-surface p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
            <h2 className="font-display text-[1.55rem] font-bold tracking-[-0.01em] text-ink">
              How It Works
            </h2>
            <div className="mt-4 flex flex-col gap-3.5">
              <div className="grid grid-cols-[36px_1fr] gap-3.5 rounded-[8px] border border-line bg-canvas p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-surface-muted text-brand">
                  <FileText className="h-[18px] w-[18px]" />
                </div>
                <div>
                  <h3 className="font-display text-[1.22rem] font-bold leading-tight text-ink">
                    Enter Farm Details
                  </h3>
                  <p className="mt-1 text-[0.82rem] leading-[1.5] text-ink-muted">
                    Add your soil type, optional soil test readings, farm location, expected
                    weather type, and chosen cultivation months.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-[36px_1fr] gap-3.5 rounded-[8px] border border-line bg-canvas p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-rain-soft text-rain">
                  <CloudRain className="h-[18px] w-[18px]" />
                </div>
                <div>
                  <h3 className="font-display text-[1.22rem] font-bold leading-tight text-ink">
                    Analyse Rainfall
                  </h3>
                  <p className="mt-1 text-[0.82rem] leading-[1.5] text-ink-muted">
                    The platform collects past monthly rainfall for your area and summarizes
                    average rainfall trends across your planting window.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-[36px_1fr] gap-3.5 rounded-[8px] border border-line bg-canvas p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-brand-soft text-brand">
                  <Sprout className="h-[18px] w-[18px]" />
                </div>
                <div>
                  <h3 className="font-display text-[1.22rem] font-bold leading-tight text-ink">
                    View Crop Suggestions
                  </h3>
                  <p className="mt-1 text-[0.82rem] leading-[1.5] text-ink-muted">
                    Receive suitable crop suggestions with clear reasons, water needs, growing
                    seasons, and helpful farming care tips.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Data Storage and Privacy */}
          <section className="rounded-[10px] border border-line bg-surface p-6">
            <div className="grid grid-cols-[36px_1fr] gap-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-earth-soft text-earth">
                <ShieldCheck className="h-[18px] w-[18px]" />
              </div>
              <div>
                <h2 className="font-display text-[1.4rem] font-bold leading-tight text-ink">
                  Data Storage and Privacy
                </h2>
                <p className="mt-2 text-[0.85rem] leading-[1.6] text-ink-muted">
                  Your personal account details, soil profiles, uploaded soil testing
                  certificates, and past crop recommendations are stored securely in your
                  private farmer workspace. Each record is linked to your account so only you
                  can view, download, or manage your own farm information.
                </p>
              </div>
            </div>
          </section>

          {/* 5. Our Goal */}
          <section className="rounded-[10px] border border-[#e1d6c5] bg-earth-soft p-6">
            <div className="grid grid-cols-[36px_1fr] gap-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-surface text-brand">
                <Target className="h-[18px] w-[18px]" />
              </div>
              <div>
                <h2 className="font-display text-[1.4rem] font-bold leading-tight text-[#4a3825]">
                  Our Goal
                </h2>
                <p className="mt-2 text-[0.85rem] leading-[1.6] text-[#5c4c3b]">
                  Our goal is to make crop selection and practical farming information simpler,
                  clearer, and more accessible for every farmer—helping turn everyday soil and
                  rainfall knowledge into confident seasonal planning.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage({
  onAuthSuccess,
  onNavigate,
}: {
  onAuthSuccess: (farmer: FarmerProfile) => void;
  onNavigate: (r: PageRoute) => void;
}) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ farmer: FarmerProfile; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, fullName, farmName, password }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.farmer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-12">
        <div className="relative hidden lg:block lg:col-span-5 bg-surface-muted">
          <img
            src={SOIL_IMG}
            alt="Soil testing lab setup"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-8 flex flex-col justify-end">
            <h2 className="font-display text-2xl font-semibold text-white">
              Your private farm records, kept organized
            </h2>
            <p className="mt-2 text-sm text-white/85">
              Every farmer account accesses only its own soil tests, uploaded certificates,
              locations, and historical recommendations.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:col-span-7">
          <h1 className="font-display text-3xl font-bold text-ink">Create farmer account</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Register to start analyzing soil details and five-year rainfall records.
          </p>

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-username">
                  Username *
                </label>
                <input
                  id="reg-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ramesh_farm"
                  className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-email">
                  Email address *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@example.com"
                  className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-fullname">
                  Full name
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-farm">
                  Farm name
                </label>
                <input
                  id="reg-farm"
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Green Valley Plot"
                  className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-password">
                  Password *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, letters + numbers"
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-ink-muted"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink" htmlFor="reg-confirm">
                  Confirm password *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-ink-muted"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    aria-pressed={showConfirmPassword}
                    className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-xs text-ink-muted">
              Password requirement: at least 8 characters including both letters and numbers.
            </p>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Register Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-secondary">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-brand hover:underline cursor-pointer"
            >
              Sign in here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export function LoginPage({
  onAuthSuccess,
  onNavigate,
}: {
  onAuthSuccess: (farmer: FarmerProfile) => void;
  onNavigate: (r: PageRoute) => void;
}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ farmer: FarmerProfile; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.farmer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-12">
        <div className="relative hidden lg:block lg:col-span-5 bg-surface-muted">
          <img
            src={RAIN_IMG}
            alt="Rain-nourished agricultural landscape"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-8 flex flex-col justify-end">
            <h2 className="font-display text-2xl font-semibold text-white">
              Welcome back
            </h2>
            <p className="mt-2 text-sm text-white/85">
              Access your saved field locations, soil certificates, five-year rainfall charts, and
              recommendation history.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:col-span-7 flex flex-col justify-center">
          <h1 className="font-display text-3xl font-bold text-ink">Farmer sign in</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Sign in with your username or registered email address.
          </p>

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink" htmlFor="login-identifier">
                Username or email
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="user@example.com"
                className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-ink" htmlFor="login-password">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-ink-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-ink-muted hover:text-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-secondary">
            New to AgroSense?{' '}
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="font-semibold text-brand hover:underline cursor-pointer"
            >
              Create a farmer account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

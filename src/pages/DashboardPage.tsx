import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { apiRequest } from '../api';
import { MONTH_SHORT, type DashboardPayload, type PageRoute } from '../types';
import { RainfallCharts } from '../components/RainfallCharts';

interface DashboardPageProps {
  onNavigate: (r: PageRoute) => void;
  onOpenHistory: (id: number) => void;
  onSelectCrop: (slug: string) => void;
}

export function DashboardPage({ onNavigate, onOpenHistory, onSelectCrop }: DashboardPageProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<DashboardPayload>('/api/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-line bg-surface" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-line bg-surface" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error || 'Dashboard data could not be retrieved.'}
      </div>
    );
  }

  const checklist = [
    { label: 'Soil type saved', done: Boolean(data.latestSoil), route: 'soil' as PageRoute },
    { label: 'Agricultural location geocoded', done: Boolean(data.latestLocation), route: 'location' as PageRoute },
    { label: 'Cultivation window set', done: Boolean(data.latestCultivation), route: 'cultivation' as PageRoute },
    { label: '5-year rainfall collected', done: Boolean(data.latestRainfall), route: 'rainfall' as PageRoute },
  ];

  const topCrops = data.latestRecommendation?.recommendations.slice(0, 3) || [];

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-muted">Total Recommendations</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink tabular-nums">
            {data.counts.totalRecommendations}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Saved runs in your account</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-muted">Active Location</p>
          <p className="mt-2 truncate font-display text-lg font-semibold text-ink">
            {data.latestLocation ? data.latestLocation.cityVillage : 'Not selected'}
          </p>
          <p className="mt-1 truncate text-xs text-ink-secondary font-mono tabular-nums">
            {data.latestLocation
              ? `${data.latestLocation.latitude.toFixed(3)}, ${data.latestLocation.longitude.toFixed(3)}`
              : 'Add farm coordinates'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-muted">Current Soil Profile</p>
          <p className="mt-2 truncate font-display text-lg font-semibold text-ink">
            {data.latestSoil ? data.latestSoil.soilType : 'Not recorded'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary tabular-nums">
            {data.latestSoil
              ? data.latestSoil.ph !== null
                ? `pH ${data.latestSoil.ph} · ${data.counts.totalCertificates} cert(s)`
                : `pH not provided · ${data.counts.totalCertificates} cert(s)`
              : 'Enter soil test details'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-muted">Selected Window Rainfall</p>
          <p className="mt-2 font-display text-2xl font-bold text-rain tabular-nums">
            {data.latestRainfall && data.latestRainfall.selectedPeriodTotalMm !== null
              ? `${data.latestRainfall.selectedPeriodTotalMm.toFixed(1)} mm`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {data.latestCultivation
              ? `${MONTH_SHORT[data.latestCultivation.startMonth - 1]}–${MONTH_SHORT[data.latestCultivation.endMonth - 1]} · ${data.latestCultivation.weatherType}`
              : 'Set cultivation months'}
          </p>
        </div>
      </div>

      {/* Setup Readiness Checklist */}
      <div className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Recommendation Readiness
            </h2>
            <p className="text-sm text-ink-secondary">
              Complete these four inputs before generating a new crop suitability report.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover cursor-pointer whitespace-nowrap"
          >
            <span>Run Recommendation</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {checklist.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.route)}
              className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm cursor-pointer transition-colors ${
                item.done
                  ? 'border-brand/30 bg-brand-soft text-brand font-medium'
                  : 'border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink'
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 opacity-60" />
              )}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Rainfall Preview & Latest Top Crops */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Latest Rainfall Analysis
              </h2>
              <p className="text-xs text-ink-muted">
                {data.latestRainfall
                  ? `${data.latestRainfall.locationLabel} · ${data.latestRainfall.years[0]}–${data.latestRainfall.years[data.latestRainfall.years.length - 1]} monthly average`
                  : 'Historical Open-Meteo precipitation will appear once fetched.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rainfall')}
              className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
            >
              Full Analysis
            </button>
          </div>

          {data.latestRainfall ? (
            <RainfallCharts analysis={data.latestRainfall} compact />
          ) : (
            <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-canvas px-6 text-center">
              <p className="text-sm font-medium text-ink">No historical rainfall loaded yet</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Select your farm coordinates and fetch five complete calendar years from Open-Meteo.
              </p>
              <button
                type="button"
                onClick={() => onNavigate(data.latestLocation ? 'rainfall' : 'location')}
                className="mt-4 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                {data.latestLocation ? 'Fetch Rainfall Data' : 'Select Location First'}
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-ink">Latest Top Crops</h2>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
            >
              View All
            </button>
          </div>

          {topCrops.length > 0 ? (
            <div className="divide-y divide-line">
              {topCrops.map((item, idx) => (
                <button
                  key={item.crop.id}
                  type="button"
                  onClick={() => onSelectCrop(item.crop.slug)}
                  className="flex w-full items-center justify-between gap-4 py-3.5 text-left cursor-pointer hover:bg-canvas/70 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {idx + 1}. {item.crop.name}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Soil: {item.soilCompatibility} · Rain: {item.rainfallCompatibility}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-brand tabular-nums">
                      {item.suitabilityScore.toFixed(1)}
                    </p>
                    <p className="text-[11px] text-ink-muted">index</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-canvas px-6 text-center">
              <p className="text-sm font-medium text-ink">No recommendations yet</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Run your first evaluation to view top-ranked crops and explanations here.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Recent History Table */}
      <div className="rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h2 className="font-display text-lg font-semibold text-ink">Recent Recommendation History</h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
          >
            All Records
          </button>
        </div>

        {data.recentHistory.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-ink-secondary">
            Your saved recommendation runs will appear here once generated.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Location</th>
                  <th className="px-6 py-3">Soil Type</th>
                  <th className="px-6 py-3 text-right">Window Rain</th>
                  <th className="px-6 py-3">Top Match</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.recentHistory.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="px-6 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap tabular-nums">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3 text-ink">{row.locationLabel}</td>
                    <td className="px-6 py-3 text-ink-secondary">{row.soilType}</td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-ink-secondary tabular-nums">
                      {row.selectedPeriodRainfallMm !== null
                        ? `${row.selectedPeriodRainfallMm.toFixed(1)} mm`
                        : '—'}
                    </td>
                    <td className="px-6 py-3 font-medium text-ink">
                      {row.topCropName}{' '}
                      <span className="font-mono text-xs text-brand tabular-nums">
                        ({row.topScore.toFixed(1)})
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenHistory(row.id)}
                        className="text-xs font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Open Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

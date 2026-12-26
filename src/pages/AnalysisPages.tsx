import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CloudRain,
  RefreshCw,
  Search,
  Sprout,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  MONTH_NAMES,
  MONTH_SHORT,
  SOIL_TYPES,
  type AgriculturalLocation,
  type CropRecord,
  type CultivationDetails,
  type FarmerProfile,
  type HistoryListItem,
  type PageRoute,
  type RainfallAnalysisSummary,
  type RecommendationHistoryRecord,
  type SoilCertificate,
  type SoilDetails,
} from '../types';
import { RainfallCharts } from '../components/RainfallCharts';
import { CropVisual } from '../components/CropVisual';

// ==================== RAINFALL ANALYSIS PAGE ====================
export function RainfallAnalysisPage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const [locations, setLocations] = useState<AgriculturalLocation[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);
  const [cultivation, setCultivation] = useState<CultivationDetails | null>(null);
  const [analysis, setAnalysis] = useState<RainfallAnalysisSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const [locRes, cultRes] = await Promise.all([
          apiRequest<{ locations: AgriculturalLocation[] }>('/api/locations'),
          apiRequest<{ records: CultivationDetails[] }>('/api/cultivation'),
        ]);
        if (!active) return;
        setLocations(locRes.locations);
        const latestCult = cultRes.records[0] || null;
        setCultivation(latestCult);
        if (locRes.locations.length > 0) {
          const firstId = locRes.locations[0].id;
          setSelectedLocationId(firstId);
          const qs = new URLSearchParams({ locationId: String(firstId) });
          if (latestCult) {
            qs.set('startMonth', String(latestCult.startMonth));
            qs.set('endMonth', String(latestCult.endMonth));
          }
          const rainRes = await apiRequest<{ analysis: RainfallAnalysisSummary | null }>(
            `/api/rainfall/analysis?${qs.toString()}`
          );
          if (active) setAnalysis(rainRes.analysis);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load rainfall data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectLocation = async (id: number) => {
    setSelectedLocationId(id);
    setError(null);
    try {
      const qs = new URLSearchParams({ locationId: String(id) });
      if (cultivation) {
        qs.set('startMonth', String(cultivation.startMonth));
        qs.set('endMonth', String(cultivation.endMonth));
      }
      const res = await apiRequest<{ analysis: RainfallAnalysisSummary | null }>(
        `/api/rainfall/analysis?${qs.toString()}`
      );
      setAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect location rainfall.');
    }
  };

  const handleFetchOpenMeteo = async () => {
    if (!selectedLocationId) return;
    setFetching(true);
    setError(null);
    try {
      const res = await apiRequest<{ analysis: RainfallAnalysisSummary }>('/api/rainfall/fetch', {
        method: 'POST',
        body: JSON.stringify({
          locationId: selectedLocationId,
          startMonth: cultivation?.startMonth ?? null,
          endMonth: cultivation?.endMonth ?? null,
        }),
      });
      setAnalysis(res.analysis);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to fetch historical rainfall from Open-Meteo.'
      );
    } finally {
      setFetching(false);
    }
  };

  if (loading) {
    return <div className="h-80 animate-pulse rounded-xl border border-line bg-surface" />;
  }

  if (locations.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface p-12 text-center">
        <CloudRain className="mx-auto h-8 w-8 text-rain" />
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">No farm location selected</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Add and geocode your agricultural location first so we can fetch five complete calendar years of precipitation from Open-Meteo.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('location')}
          className="mt-6 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
        >
          Go to Location Setup
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Historical Monthly Rainfall Analysis</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Based on the previous five complete calendar years of Open-Meteo daily <span className="font-mono">precipitation_sum</span> archive records. Not a future weather forecast.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select saved location"
            value={selectedLocationId ?? ''}
            onChange={(e) => handleSelectLocation(Number(e.target.value))}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.cityVillage}, {loc.country}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={fetching || !selectedLocationId}
            onClick={handleFetchOpenMeteo}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${fetching ? 'animate-spin' : ''}`} />
            <span>{fetching ? 'Collecting 5 Years...' : analysis ? 'Refresh Archive Data' : 'Fetch 5-Year Rainfall'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {!analysis ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center">
          <CloudRain className="mx-auto h-8 w-8 text-rain" />
          <h2 className="mt-3 font-display text-xl font-semibold text-ink">
            Ready to fetch archived rainfall
          </h2>
          <p className="mt-2 max-w-lg mx-auto text-sm text-ink-secondary">
            Click <strong>Fetch 5-Year Rainfall</strong> above to retrieve daily precipitation totals from Open-Meteo, aggregate monthly totals, check for missing days, and calculate five-year monthly averages.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-muted">Annual Average Total</p>
              <p className="mt-1 font-display text-2xl font-bold text-ink font-mono tabular-nums">
                {analysis.totalAnnualAverageMm.toFixed(1)} mm
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Archive years {analysis.years[0]}–{analysis.years[analysis.years.length - 1]}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-muted">Cultivation Window Total</p>
              <p className="mt-1 font-display text-2xl font-bold text-brand font-mono tabular-nums">
                {analysis.selectedPeriodTotalMm !== null
                  ? `${analysis.selectedPeriodTotalMm.toFixed(1)} mm`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {analysis.startMonth && analysis.endMonth
                  ? `${MONTH_SHORT[analysis.startMonth - 1]} to ${MONTH_SHORT[analysis.endMonth - 1]} (${analysis.selectedPeriodMonths.length} mo)`
                  : 'Set cultivation months'}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-muted">Highest Rainfall Month</p>
              <p className="mt-1 font-display text-xl font-semibold text-rain">
                {analysis.highestMonth?.monthName || '—'}
              </p>
              <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
                {analysis.highestMonth
                  ? `${analysis.highestMonth.averageRainfallMm.toFixed(1)} mm avg`
                  : ''}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-muted">Lowest Rainfall Month</p>
              <p className="mt-1 font-display text-xl font-semibold text-earth">
                {analysis.lowestMonth?.monthName || '—'}
              </p>
              <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
                {analysis.lowestMonth
                  ? `${analysis.lowestMonth.averageRainfallMm.toFixed(1)} mm avg`
                  : ''}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-rain-soft px-5 py-3.5 text-sm text-ink">
            <strong>Historical trend note:</strong> {analysis.trendNote}
            {analysis.missingDaysTotal > 0 ? (
              <span className="ml-2 text-earth">
                ({analysis.missingDaysTotal} missing observation day(s) detected in source archive.)
              </span>
            ) : (
              <span className="ml-2 text-ink-secondary">(Zero missing days across the 5-year series.)</span>
            )}
          </div>

          {/* Three Chart.js charts */}
          <RainfallCharts analysis={analysis} />

          {/* Monthly Matrix Table */}
          <div className="rounded-xl border border-line bg-surface">
            <div className="border-b border-line px-6 py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-lg font-semibold text-ink">
                Monthly Rainfall Table (mm)
              </h2>
              <p className="text-xs text-ink-muted">
                Formula: 5-Year Average = Sum across 5 complete calendar years ÷ 5
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    {analysis.years.map((y) => (
                      <th key={y} className="px-4 py-3 text-right font-mono tabular-nums">
                        {y}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right font-mono">5-Yr Sum</th>
                    <th className="px-4 py-3 text-right font-mono">Average</th>
                    <th className="px-4 py-3 text-right">Missing Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analysis.monthlyAverages.map((row) => {
                    const inWindow = analysis.selectedPeriodMonths.includes(row.month);
                    return (
                      <tr key={row.month} className={inWindow ? 'bg-brand-soft/45' : 'hover:bg-canvas/60'}>
                        <td className="px-4 py-2.5 font-medium text-ink">
                          {row.monthName}
                          {inWindow && <span className="ml-2 text-[11px] font-normal text-brand">selected</span>}
                        </td>
                        {analysis.years.map((y) => (
                          <td key={y} className="px-4 py-2.5 text-right font-mono text-xs text-ink-secondary tabular-nums">
                            {row.byYear[y] === null || row.byYear[y] === undefined
                              ? 'Missing'
                              : row.byYear[y]!.toFixed(1)}
                          </td>
                        ))}
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-ink tabular-nums">
                          {row.fiveYearSumMm.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-brand tabular-nums">
                          {row.averageRainfallMm.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-ink-muted tabular-nums">
                          {row.missingTotalDays}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ==================== RECOMMENDATIONS PAGE ====================
export function RecommendationsPage({
  activeHistory,
  onHistoryLoaded,
  onNavigate,
  onSelectCrop,
}: {
  activeHistory: RecommendationHistoryRecord | null;
  onHistoryLoaded: (h: RecommendationHistoryRecord) => void;
  onNavigate: (r: PageRoute) => void;
  onSelectCrop: (slug: string) => void;
}) {
  const [soils, setSoils] = useState<SoilDetails[]>([]);
  const [locations, setLocations] = useState<AgriculturalLocation[]>([]);
  const [cultivations, setCultivations] = useState<CultivationDetails[]>([]);
  const [certs, setCerts] = useState<SoilCertificate[]>([]);

  const [soilId, setSoilId] = useState<number | ''>('');
  const [locationId, setLocationId] = useState<number | ''>('');
  const [cultivationId, setCultivationId] = useState<number | ''>('');
  const [certificateId, setCertificateId] = useState<number | ''>('');
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ records: SoilDetails[] }>('/api/soil'),
      apiRequest<{ locations: AgriculturalLocation[] }>('/api/locations'),
      apiRequest<{ records: CultivationDetails[] }>('/api/cultivation'),
      apiRequest<{ certificates: SoilCertificate[] }>('/api/certificates'),
    ])
      .then(([s, l, c, cert]) => {
        if (!active) return;
        setSoils(s.records);
        setLocations(l.locations);
        setCultivations(c.records);
        setCerts(cert.certificates);
        if (s.records[0]) setSoilId(s.records[0].id);
        if (l.locations[0]) setLocationId(l.locations[0].id);
        if (c.records[0]) setCultivationId(c.records[0].id);
        if (cert.certificates[0]) setCertificateId(cert.certificates[0].id);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load form options.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!soilId || !locationId || !cultivationId) {
      setError('Please save soil details, location, and cultivation period before generating recommendations.');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await apiRequest<{ history: RecommendationHistoryRecord }>(
        '/api/recommendations/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            soilId: Number(soilId),
            locationId: Number(locationId),
            cultivationId: Number(cultivationId),
            certificateId: certificateId ? Number(certificateId) : null,
          }),
        }
      );
      onHistoryLoaded(res.history);
      if (res.history.recommendations[0]) {
        setExpandedSlug(res.history.recommendations[0].crop.slug);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate recommendations.');
    } finally {
      setGenerating(false);
    }
  };

  const displayed = activeHistory
    ? showAll
      ? activeHistory.recommendations
      : activeHistory.recommendations.slice(0, 6)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Crop Recommendation Engine</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Evaluates documented crop rules against your saved soil profile, five-year historical rainfall, and selected cultivation window.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Generator Controls */}
      <form onSubmit={handleGenerate} className="rounded-xl border border-line bg-surface p-6 space-y-5">
        {loading ? (
          <p className="text-sm text-ink-muted">Loading saved farm inputs...</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="rec-soil">
                  Soil profile *
                </label>
                <select
                  id="rec-soil"
                  value={soilId}
                  onChange={(e) => setSoilId(Number(e.target.value) || '')}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                >
                  {soils.length === 0 && <option value="">None saved yet</option>}
                  {soils.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.soilType}{s.ph !== null ? ` (pH ${s.ph})` : ''}
                    </option>
                  ))}
                </select>
                {soils.length === 0 && (
                  <button type="button" onClick={() => onNavigate('soil')} className="mt-1 text-xs text-brand hover:underline cursor-pointer">
                    Add soil profile
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="rec-loc">
                  Agricultural location *
                </label>
                <select
                  id="rec-loc"
                  value={locationId}
                  onChange={(e) => setLocationId(Number(e.target.value) || '')}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                >
                  {locations.length === 0 && <option value="">None saved yet</option>}
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.cityVillage}, {l.country}
                    </option>
                  ))}
                </select>
                {locations.length === 0 && (
                  <button type="button" onClick={() => onNavigate('location')} className="mt-1 text-xs text-brand hover:underline cursor-pointer">
                    Add farm location
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="rec-cult">
                  Cultivation window *
                </label>
                <select
                  id="rec-cult"
                  value={cultivationId}
                  onChange={(e) => setCultivationId(Number(e.target.value) || '')}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                >
                  {cultivations.length === 0 && <option value="">None saved yet</option>}
                  {cultivations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {MONTH_SHORT[c.startMonth - 1]}–{MONTH_SHORT[c.endMonth - 1]} ({c.weatherType})
                    </option>
                  ))}
                </select>
                {cultivations.length === 0 && (
                  <button type="button" onClick={() => onNavigate('cultivation')} className="mt-1 text-xs text-brand hover:underline cursor-pointer">
                    Set cultivation period
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="rec-cert">
                  Attached certificate (opt.)
                </label>
                <select
                  id="rec-cert"
                  value={certificateId}
                  onChange={(e) => setCertificateId(Number(e.target.value) || '')}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                >
                  <option value="">None attached</option>
                  {certs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.originalName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-ink-muted">
                Automatically collects Open-Meteo 5-year rainfall if not yet cached for the chosen location.
              </p>
              <button
                type="submit"
                disabled={generating || !soilId || !locationId || !cultivationId}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-50"
              >
                <Sprout className="h-4 w-4" />
                <span>{generating ? 'Evaluating Crops...' : 'Generate Recommendation'}</span>
              </button>
            </div>
          </>
        )}
      </form>

      {/* Results View */}
      {activeHistory && (
        <div className="space-y-5">
          <div className="rounded-xl border border-line bg-earth-soft px-5 py-4 text-sm text-earth space-y-1">
            <p className="font-semibold">
              Rule-Based Compatibility Index — Not a scientifically validated probability
            </p>
            <p className="text-xs leading-relaxed">
              {activeHistory.dataCompletenessNote} Report generated on{' '}
              {new Date(activeHistory.createdAt).toLocaleString()}.
              {activeHistory.selectedPeriodRainfallMm !== null &&
                ` Historical 5-year rainfall total for selected window: ${activeHistory.selectedPeriodRainfallMm.toFixed(1)} mm.`}
            </p>
          </div>

          <div className="space-y-4">
            {displayed.map((item, idx) => {
              const isExpanded = expandedSlug === item.crop.slug;
              return (
                <div
                  key={item.crop.id}
                  className="overflow-hidden rounded-xl border border-line bg-surface"
                >
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                    <CropVisual
                      imageUrl={item.crop.imageUrl}
                      name={item.crop.name}
                      category={item.crop.category}
                      className="h-28 w-full shrink-0 rounded-lg sm:h-24 sm:w-32"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-muted">
                        Rank #{idx + 1} · {item.crop.category} · {item.crop.durationDays}
                      </p>
                      <h3 className="mt-0.5 font-display text-xl font-semibold text-ink">
                        {item.crop.name}
                      </h3>
                      <p className="mt-1 text-xs text-ink-secondary">
                        Soil: <strong>{item.soilCompatibility}</strong>
                        <span className="mx-2" aria-hidden="true">·</span>
                        Rainfall: <strong>{item.rainfallCompatibility}</strong>
                        <span className="mx-2" aria-hidden="true">·</span>
                        Season: <strong>{item.seasonCompatibility}</strong>
                      </p>
                      {item.reasons[0] && (
                        <p className="mt-2 text-sm text-ink-secondary">{item.reasons[0]}</p>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-mono text-2xl font-bold text-brand tabular-nums">
                          {item.suitabilityScore.toFixed(1)}
                        </p>
                        <p className="text-[11px] text-ink-muted">out of 100</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectCrop(item.crop.slug)}
                          className="text-xs font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Crop Guide
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedSlug(isExpanded ? null : item.crop.slug)}
                          className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer whitespace-nowrap"
                        >
                          <span>{isExpanded ? 'Hide' : 'Why?'}</span>
                          {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-line bg-canvas px-5 py-5 space-y-4">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold text-ink mb-2">Why it was recommended</p>
                          <ul className="space-y-1.5 text-sm text-ink-secondary list-disc pl-5">
                            {item.reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        {item.limitations.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-earth mb-2">Considerations & limitations</p>
                            <ul className="space-y-1.5 text-sm text-ink-secondary list-disc pl-5">
                              {item.limitations.map((l) => (
                                <li key={l}>{l}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-line bg-surface-muted text-ink-muted">
                            <tr>
                              <th className="px-4 py-2">Criterion</th>
                              <th className="px-4 py-2">Status</th>
                              <th className="px-4 py-2 text-right font-mono">Score</th>
                              <th className="px-4 py-2">Explanation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {item.breakdown.map((b) => (
                              <tr key={b.factor}>
                                <td className="px-4 py-2 font-medium text-ink whitespace-nowrap">{b.factor}</td>
                                <td className="px-4 py-2 whitespace-nowrap text-ink-secondary">{b.status}</td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                                  {b.status === 'Not Provided' ? '—' : `${b.score} / ${b.maxScore}`}
                                </td>
                                <td className="px-4 py-2 text-ink-secondary">{b.detail}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeHistory.recommendations.length > 6 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowAll((p) => !p)}
                className="rounded-lg border border-line bg-surface px-5 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                {showAll
                  ? 'Show Top 6 Crops'
                  : `Show All ${activeHistory.recommendations.length} Evaluated Crops`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ==================== CROP LIBRARY & DETAILS ====================
export function CropCatalogPage({
  crops,
  onSelectCrop,
}: {
  crops: CropRecord[];
  onSelectCrop: (slug: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [soilFilter, setSoilFilter] = useState('All');

  const filtered = crops.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.scientificName.toLowerCase().includes(q);
    const matchesSoil =
      soilFilter === 'All' || c.suitableSoils.includes(soilFilter as CropRecord['suitableSoils'][number]);
    return matchesSearch && matchesSoil;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-0 py-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Crop Information Library</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Reference agronomic profiles documenting soil type, pH range, rainfall demand, fertilizer guidance, and pest prevention.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crops..."
              className="rounded-lg border border-line bg-surface pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <select
            aria-label="Filter by soil type"
            value={soilFilter}
            onChange={(e) => setSoilFilter(e.target.value)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            <option value="All">All soil types</option>
            {SOIL_TYPES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-ink-secondary">
          No crops match your current search and soil filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((crop) => (
            <button
              key={crop.id}
              type="button"
              onClick={() => onSelectCrop(crop.slug)}
              className="group overflow-hidden rounded-xl border border-line bg-surface text-left cursor-pointer transition-colors hover:border-line-strong"
            >
              <CropVisual
                imageUrl={crop.imageUrl}
                name={crop.name}
                category={crop.category}
                className="h-44 w-full"
              />
              <div className="p-5">
                <p className="text-xs text-ink-muted">
                  {crop.category} · {crop.durationDays}
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold text-ink group-hover:text-brand">
                  {crop.name}
                </h2>
                <p className="mt-1.5 line-clamp-2 text-sm text-ink-secondary">{crop.description}</p>
                <p className="mt-3 font-mono text-xs text-ink-muted tabular-nums">
                  pH {crop.phMin}–{crop.phMax} · {crop.rainfallMinMm}–{crop.rainfallMaxMm} mm
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CropDetailPage({
  crop,
  onBack,
}: {
  crop: CropRecord;
  onBack: () => void;
}) {
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-12">
        <div className="lg:col-span-5">
          <CropVisual
            imageUrl={crop.imageUrl}
            name={crop.name}
            category={crop.category}
            className="h-64 w-full lg:h-full lg:min-h-[300px]"
          />
        </div>
        <div className="p-6 sm:p-8 lg:col-span-7">
          <p className="text-xs font-medium text-brand">{crop.category}</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink">{crop.name}</h1>
          <p className="text-sm italic text-ink-muted">{crop.scientificName}</p>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">{crop.description}</p>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">Suitable Soils</dt>
              <dd className="mt-0.5 font-medium text-ink">{crop.suitableSoils.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Growing Season</dt>
              <dd className="mt-0.5 font-medium text-ink">{crop.optimalSeasons.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Rainfall Requirement</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
                {crop.rainfallMinMm}–{crop.rainfallMaxMm} mm
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Optimal Soil pH</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
                {crop.phMin} – {crop.phMax}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Temperature Range</dt>
              <dd className="mt-0.5 font-medium text-ink">{crop.temperatureRange}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Growing Duration</dt>
              <dd className="mt-0.5 font-medium text-ink">{crop.durationDays}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Water & Nutrient Guidance</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            <strong>Water requirement:</strong> {crop.waterRequirement}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            <strong>Fertilizer guidance:</strong> {crop.fertilizerGuidance}
          </p>
          <p className="mt-3 font-mono text-xs text-ink-muted tabular-nums">
            Reference minimum NPK: N {crop.minNitrogen} · P {crop.minPhosphorus} · K {crop.minPotassium} kg/ha
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Pests & Preventive Practices</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            <strong>Common pests & diseases:</strong> {crop.commonPests}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            <strong>Preventive practices:</strong> {crop.preventivePractices}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-canvas px-6 py-4 text-xs text-ink-muted">
        <strong>Reference source:</strong> {crop.referenceSource}. Typical optimal months:{' '}
        {crop.optimalMonths.map((m) => MONTH_NAMES[m - 1]).join(', ')}.
      </div>
    </div>
  );
}

// ==================== RECOMMENDATION HISTORY ====================
export function HistoryPage({
  onOpenHistory,
}: {
  onOpenHistory: (id: number) => void;
}) {
  const [items, setItems] = useState<HistoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ history: HistoryListItem[] }>('/api/recommendations/history');
      setItems(res.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recommendation history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/recommendations/history/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete history entry.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Recommendation History</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          All past recommendations stored privately in your SQLite account. Reopen any entry to inspect its full crop ranking and rainfall snapshot.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-line bg-surface">
        {loading ? (
          <div className="p-6 text-sm text-ink-muted">Loading saved recommendations...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-secondary">
            No saved recommendation runs yet. Generate a recommendation to archive it here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Location</th>
                  <th className="px-6 py-3">Soil</th>
                  <th className="px-6 py-3">Window</th>
                  <th className="px-6 py-3 text-right">Rainfall</th>
                  <th className="px-6 py-3">Top Crop</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/60">
                    <td className="px-6 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3 text-ink">
                      {item.location
                        ? [item.location.cityVillage, item.location.country].filter(Boolean).join(', ')
                        : '—'}
                    </td>
                    <td className="px-6 py-3 text-ink-secondary">{item.soil?.soilType || '—'}</td>
                    <td className="px-6 py-3 text-ink-secondary whitespace-nowrap">
                      {item.cultivation
                        ? `${MONTH_SHORT[item.cultivation.startMonth - 1]}–${MONTH_SHORT[item.cultivation.endMonth - 1]}`
                        : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                      {item.selectedPeriodRainfallMm !== null
                        ? `${item.selectedPeriodRainfallMm.toFixed(1)} mm`
                        : '—'}
                    </td>
                    <td className="px-6 py-3 font-medium text-ink">
                      {item.topCropName}{' '}
                      <span className="font-mono text-xs text-brand tabular-nums">
                        ({item.topScore.toFixed(1)})
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenHistory(item.id)}
                        className="mr-3 text-xs font-semibold text-brand hover:underline cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete history entry"
                        className="inline-flex items-center justify-center rounded p-1 text-ink-muted hover:bg-red-50 hover:text-red-700 cursor-pointer align-middle"
                      >
                        <Trash2 className="h-4 w-4" />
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

// ==================== FARMER PROFILE PAGE ====================
export function ProfilePage({
  farmer,
  onUpdated,
}: {
  farmer: FarmerProfile;
  onUpdated: (f: FarmerProfile) => void;
}) {
  const [fullName, setFullName] = useState(farmer.fullName);
  const [phone, setPhone] = useState(farmer.phone);
  const [farmName, setFarmName] = useState(farmer.farmName);
  const [farmAreaAcres, setFarmAreaAcres] = useState(
    farmer.farmAreaAcres !== null ? String(farmer.farmAreaAcres) : ''
  );
  const [primaryCountry, setPrimaryCountry] = useState(farmer.primaryCountry);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ farmer: FarmerProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          phone,
          farmName,
          farmAreaAcres: farmAreaAcres.trim() === '' ? null : Number(farmAreaAcres),
          primaryCountry,
        }),
      });
      onUpdated(res.farmer);
      setMessage({ type: 'ok', text: 'Farmer profile updated successfully.' });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update profile.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Farmer Profile</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Account: <span className="font-mono text-ink">{farmer.username}</span> · {farmer.email}
        </p>
      </div>

      {message && (
        <div
          role={message.type === 'err' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === 'ok'
              ? 'border-brand/30 bg-brand-soft text-brand'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="prof-name">
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="prof-phone">
              Phone number
            </label>
            <input
              id="prof-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="prof-farm">
              Farm name
            </label>
            <input
              id="prof-farm"
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="prof-area">
              Cultivated area (acres)
            </label>
            <input
              id="prof-area"
              type="number"
              step="0.1"
              min="0"
              value={farmAreaAcres}
              onChange={(e) => setFarmAreaAcres(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink" htmlFor="prof-country">
            Primary country
          </label>
          <input
            id="prof-country"
            type="text"
            value={primaryCountry}
            onChange={(e) => setPrimaryCountry(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

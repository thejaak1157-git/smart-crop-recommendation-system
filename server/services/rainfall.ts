import { execute, queryAll, queryOne } from '../db.ts';
import {
  MONTH_NAMES,
  type AgriculturalLocation,
  type MonthlyRainfallAverage,
  type RainfallAnalysisSummary,
} from '../types.ts';

const ARCHIVE_ENDPOINT = 'https://archive-api.open-meteo.com/v1/archive';

export function getCultivationMonths(startMonth: number, endMonth: number): number[] {
  const months: number[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (guard < 12) {
    months.push(cursor);
    if (cursor === endMonth) break;
    cursor = cursor === 12 ? 1 : cursor + 1;
    guard++;
  }
  return months;
}

export function getPreviousFiveCompleteYears(): number[] {
  const currentYear = new Date().getUTCFullYear();
  const lastComplete = currentYear - 1;
  return [
    lastComplete - 4,
    lastComplete - 3,
    lastComplete - 2,
    lastComplete - 1,
    lastComplete,
  ];
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export async function fetchAndStoreHistoricalRainfall(
  location: AgriculturalLocation
): Promise<{ years: number[]; fetchedAt: string; missingDaysTotal: number }> {
  const years = getPreviousFiveCompleteYears();
  const startDate = `${years[0]}-01-01`;
  const endDate = `${years[years.length - 1]}-12-31`;

  const url = new URL(ARCHIVE_ENDPOINT);
  url.searchParams.set('latitude', location.latitude.toFixed(4));
  url.searchParams.set('longitude', location.longitude.toFixed(4));
  url.searchParams.set('start_date', startDate);
  url.searchParams.set('end_date', endDate);
  url.searchParams.set('daily', 'precipitation_sum');
  url.searchParams.set('timezone', location.timezone || 'auto');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  let payload: {
    daily?: {
      time?: unknown[];
      precipitation_sum?: unknown[];
    };
    error?: boolean;
    reason?: string;
  };

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Open-Meteo archive API returned HTTP ${response.status}.`;
      try {
        const body = (await response.json()) as { reason?: string };
        if (body?.reason) detail = body.reason;
      } catch {
        // Keep HTTP error message
      }
      throw new Error(detail);
    }

    payload = (await response.json()) as typeof payload;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Historical rainfall request timed out. Please try again.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'Unable to fetch historical rainfall from Open-Meteo.'
    );
  } finally {
    clearTimeout(timer);
  }

  if (payload.error) {
    throw new Error(payload.reason || 'Open-Meteo reported an error for these coordinates.');
  }

  const times = payload.daily?.time;
  const precip = payload.daily?.precipitation_sum;
  if (!Array.isArray(times) || !Array.isArray(precip) || times.length === 0 || times.length !== precip.length) {
    throw new Error('Invalid or empty precipitation response received from Open-Meteo.');
  }

  // Group daily precipitation by YYYY-MM
  const bucket = new Map<string, { year: number; month: number; sum: number; validDays: number; missingDays: number }>();

  for (const year of years) {
    for (let month = 1; month <= 12; month++) {
      const key = `${year}-${month}`;
      bucket.set(key, { year, month, sum: 0, validDays: 0, missingDays: 0 });
    }
  }

  for (let i = 0; i < times.length; i++) {
    const dateStr = typeof times[i] === 'string' ? (times[i] as string) : '';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!match) continue;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const key = `${year}-${month}`;
    const entry = bucket.get(key);
    if (!entry) continue;

    const rawVal = precip[i];
    if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal >= 0) {
      entry.sum += rawVal;
      entry.validDays += 1;
    } else {
      entry.missingDays += 1;
    }
  }

  // Clear stale rows for this location before storing fresh validated series
  execute('DELETE FROM rainfall_records WHERE location_id = ?', [location.id]);
  execute('DELETE FROM monthly_rainfall_analysis WHERE location_id = ?', [location.id]);

  let missingDaysTotal = 0;

  for (const year of years) {
    for (let month = 1; month <= 12; month++) {
      const entry = bucket.get(`${year}-${month}`)!;
      const expected = daysInMonth(year, month);
      const unaccounted = Math.max(0, expected - entry.validDays);
      const finalMissing = Math.max(entry.missingDays, unaccounted);
      missingDaysTotal += finalMissing;

      execute(
        `INSERT INTO rainfall_records
         (location_id, year, month, total_rainfall_mm, valid_days, expected_days, missing_days)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          location.id,
          year,
          month,
          round2(entry.sum),
          entry.validDays,
          expected,
          finalMissing,
        ]
      );
    }
  }

  const fetchedAt = new Date().toISOString();

  // Compute monthly five-year averages strictly following: Sum across 5 years / 5
  for (let month = 1; month <= 12; month++) {
    const byYear: Record<number, number | null> = {};
    let fiveYearSum = 0;
    let yearsWithData = 0;
    let missingForMonth = 0;

    for (const year of years) {
      const entry = bucket.get(`${year}-${month}`)!;
      if (entry.validDays > 0) {
        byYear[year] = round2(entry.sum);
        fiveYearSum += entry.sum;
        yearsWithData += 1;
      } else {
        byYear[year] = null;
      }
      const expected = daysInMonth(year, month);
      missingForMonth += Math.max(entry.missingDays, Math.max(0, expected - entry.validDays));
    }

    const avg = yearsWithData === 5 ? fiveYearSum / 5 : yearsWithData > 0 ? fiveYearSum / yearsWithData : 0;

    execute(
      `INSERT INTO monthly_rainfall_analysis
       (location_id, month, five_year_sum_mm, average_rainfall_mm, years_with_data, missing_total_days, years_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        location.id,
        month,
        round2(fiveYearSum),
        round2(avg),
        yearsWithData,
        missingForMonth,
        JSON.stringify(byYear),
        fetchedAt,
      ]
    );
  }

  return { years, fetchedAt, missingDaysTotal };
}

export function getRainfallAnalysis(
  location: AgriculturalLocation,
  startMonth: number | null = null,
  endMonth: number | null = null
): RainfallAnalysisSummary | null {
  const rows = queryAll<Record<string, unknown>>(
    `SELECT * FROM monthly_rainfall_analysis WHERE location_id = ? ORDER BY month ASC`,
    [location.id]
  );

  if (rows.length === 0) return null;

  const yearRows = queryAll<{ year: number }>(
    `SELECT DISTINCT year FROM rainfall_records WHERE location_id = ? ORDER BY year ASC`,
    [location.id]
  );
  const years = yearRows.map((r) => Number(r.year));

  let missingDaysTotal = 0;
  let totalAnnualAverage = 0;

  const monthlyAverages: MonthlyRainfallAverage[] = rows.map((r) => {
    const month = Number(r.month);
    const avg = Number(r.average_rainfall_mm);
    const missing = Number(r.missing_total_days);
    missingDaysTotal += missing;
    totalAnnualAverage += avg;

    let byYear: Record<number, number | null> = {};
    try {
      byYear = JSON.parse(String(r.years_json || '{}')) as Record<number, number | null>;
    } catch {
      byYear = {};
    }

    return {
      month,
      monthName: MONTH_NAMES[month - 1] || `Month ${month}`,
      fiveYearSumMm: Number(r.five_year_sum_mm),
      averageRainfallMm: avg,
      yearsWithData: Number(r.years_with_data),
      missingTotalDays: missing,
      byYear,
    };
  });

  const sortedByAvg = [...monthlyAverages].sort((a, b) => b.averageRainfallMm - a.averageRainfallMm);
  const highest = sortedByAvg[0]
    ? {
        month: sortedByAvg[0].month,
        monthName: sortedByAvg[0].monthName,
        averageRainfallMm: sortedByAvg[0].averageRainfallMm,
      }
    : null;
  const lowest = sortedByAvg[sortedByAvg.length - 1]
    ? {
        month: sortedByAvg[sortedByAvg.length - 1].month,
        monthName: sortedByAvg[sortedByAvg.length - 1].monthName,
        averageRainfallMm: sortedByAvg[sortedByAvg.length - 1].averageRainfallMm,
      }
    : null;

  // Compute simple 5-year annual total trend (first year vs last year)
  const annualTotals = years.map((yr) => {
    const rec = queryOne<{ total: number }>(
      `SELECT SUM(total_rainfall_mm) AS total FROM rainfall_records WHERE location_id = ? AND year = ?`,
      [location.id, yr]
    );
    return { year: yr, total: Number(rec?.total || 0) };
  });

  let trendNote = 'Historical annual rainfall series is available for comparison.';
  if (annualTotals.length >= 2) {
    const firstHalfAvg =
      (annualTotals[0].total + annualTotals[1].total) / 2;
    const lastHalfAvg =
      (annualTotals[annualTotals.length - 2].total + annualTotals[annualTotals.length - 1].total) / 2;
    if (firstHalfAvg > 0) {
      const pctChange = ((lastHalfAvg - firstHalfAvg) / firstHalfAvg) * 100;
      if (pctChange > 12) {
        trendNote = `Recent years (${annualTotals[annualTotals.length - 2].year}–${annualTotals[annualTotals.length - 1].year}) averaged ${pctChange.toFixed(1)}% higher historical precipitation than ${annualTotals[0].year}–${annualTotals[1].year}.`;
      } else if (pctChange < -12) {
        trendNote = `Recent years (${annualTotals[annualTotals.length - 2].year}–${annualTotals[annualTotals.length - 1].year}) averaged ${Math.abs(pctChange).toFixed(1)}% lower historical precipitation than ${annualTotals[0].year}–${annualTotals[1].year}.`;
      } else {
        trendNote = `Annual historical precipitation remained relatively steady across ${years[0]}–${years[years.length - 1]} (${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(1)}% shift between early and recent two-year averages).`;
      }
    }
  }

  let selectedPeriodMonths: number[] = [];
  let selectedPeriodTotalMm: number | null = null;
  if (startMonth && endMonth) {
    selectedPeriodMonths = getCultivationMonths(startMonth, endMonth);
    selectedPeriodTotalMm = round2(
      monthlyAverages
        .filter((m) => selectedPeriodMonths.includes(m.month))
        .reduce((acc, m) => acc + m.averageRainfallMm, 0)
    );
  }

  const labelParts = [location.cityVillage, location.district, location.state, location.country].filter(Boolean);

  return {
    locationId: location.id,
    locationLabel: labelParts.join(', '),
    latitude: location.latitude,
    longitude: location.longitude,
    years,
    startMonth,
    endMonth,
    selectedPeriodMonths,
    selectedPeriodTotalMm,
    monthlyAverages,
    highestMonth: highest,
    lowestMonth: lowest,
    totalAnnualAverageMm: round2(totalAnnualAverage),
    missingDaysTotal,
    trendNote,
    fetchedAt: String(rows[0].updated_at || ''),
    dataSource: 'Open-Meteo Historical Weather API (daily precipitation_sum archive)',
  };
}

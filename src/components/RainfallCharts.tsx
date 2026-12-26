import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { MONTH_SHORT, type RainfallAnalysisSummary } from '../types';

interface RainfallChartsProps {
  analysis: RainfallAnalysisSummary;
  compact?: boolean;
}

const YEAR_PALETTE = ['#1b5e3a', '#1d5c8a', '#b45309', '#6b7280', '#0f766e'];

export function MonthlyBarChart({ analysis, heightClass = 'h-72' }: { analysis: RainfallAnalysisSummary; heightClass?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const selectedSet = new Set(analysis.selectedPeriodMonths);
    const labels = analysis.monthlyAverages.map((m) => MONTH_SHORT[m.month - 1]);
    const values = analysis.monthlyAverages.map((m) => m.averageRainfallMm);
    const colors = analysis.monthlyAverages.map((m) =>
      selectedSet.size > 0 && selectedSet.has(m.month) ? '#1b5e3a' : '#8fb3a1'
    );

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: '5-Year Average Rainfall (mm)',
            data: values,
            backgroundColor: colors,
            borderRadius: 4,
            borderSkipped: false,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#132219',
            titleFont: { family: 'DM Sans', weight: 600 },
            bodyFont: { family: 'IBM Plex Mono' },
            padding: 10,
            callbacks: {
              label: (ctx) => `${Number(ctx.parsed.y || 0).toFixed(1)} mm avg`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#415548', font: { family: 'DM Sans', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#e3eae1' },
            ticks: {
              color: '#415548',
              font: { family: 'IBM Plex Mono', size: 11 },
              callback: (v) => `${v} mm`,
            },
          },
        },
      },
    });

    return () => chart.destroy();
  }, [analysis]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} aria-label="Monthly rainfall average bar chart" />
    </div>
  );
}

export function FiveYearComparisonChart({ analysis, heightClass = 'h-72' }: { analysis: RainfallAnalysisSummary; heightClass?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const labels = analysis.monthlyAverages.map((m) => MONTH_SHORT[m.month - 1]);
    const datasets = analysis.years.map((year, idx) => ({
      label: String(year),
      data: analysis.monthlyAverages.map((m) => m.byYear[year] ?? null),
      borderColor: YEAR_PALETTE[idx % YEAR_PALETTE.length],
      backgroundColor: YEAR_PALETTE[idx % YEAR_PALETTE.length],
      borderWidth: idx === analysis.years.length - 1 ? 2.4 : 1.6,
      tension: 0.25,
      pointRadius: 2.5,
      pointHoverRadius: 5,
      fill: false,
    }));

    const chart = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              padding: 16,
              color: '#415548',
              font: { family: 'IBM Plex Mono', size: 11 },
            },
          },
          tooltip: {
            backgroundColor: '#132219',
            bodyFont: { family: 'IBM Plex Mono', size: 11 },
            padding: 10,
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${ctx.parsed.y === null ? 'Missing' : `${ctx.parsed.y.toFixed(1)} mm`}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#415548', font: { family: 'DM Sans', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#e3eae1' },
            ticks: {
              color: '#415548',
              font: { family: 'IBM Plex Mono', size: 11 },
              callback: (v) => `${v} mm`,
            },
          },
        },
      },
    });

    return () => chart.destroy();
  }, [analysis]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} aria-label="Five-year rainfall comparison line chart" />
    </div>
  );
}

export function MonthlyAverageTrendChart({ analysis, heightClass = 'h-72' }: { analysis: RainfallAnalysisSummary; heightClass?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const labels = analysis.monthlyAverages.map((m) => MONTH_SHORT[m.month - 1]);
    const averages = analysis.monthlyAverages.map((m) => m.averageRainfallMm);
    const overallMean =
      averages.length > 0 ? averages.reduce((a, b) => a + b, 0) / averages.length : 0;

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Monthly Average (mm)',
            data: averages,
            borderColor: '#1d5c8a',
            backgroundColor: 'rgba(29, 92, 138, 0.12)',
            borderWidth: 2.2,
            fill: true,
            tension: 0.35,
            pointRadius: 3.5,
            pointBackgroundColor: '#1d5c8a',
          },
          {
            label: `Annual Monthly Mean (${overallMean.toFixed(1)} mm)`,
            data: averages.map(() => Number(overallMean.toFixed(1))),
            borderColor: '#6f5a3e',
            borderWidth: 1.4,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              padding: 16,
              color: '#415548',
              font: { family: 'DM Sans', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: '#132219',
            bodyFont: { family: 'IBM Plex Mono', size: 11 },
            padding: 10,
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y || 0).toFixed(1)} mm`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#415548', font: { family: 'DM Sans', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#e3eae1' },
            ticks: {
              color: '#415548',
              font: { family: 'IBM Plex Mono', size: 11 },
              callback: (v) => `${v} mm`,
            },
          },
        },
      },
    });

    return () => chart.destroy();
  }, [analysis]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} aria-label="Monthly average rainfall distribution chart" />
    </div>
  );
}

export function RainfallCharts({ analysis, compact = false }: RainfallChartsProps) {
  if (compact) {
    return (
      <div className="w-full">
        <MonthlyBarChart analysis={analysis} heightClass="h-60" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-line bg-surface p-6 rounded-xl">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-ink">1. Monthly Average Rainfall</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Dark green bars indicate your selected cultivation months ({analysis.years[0]}–{analysis.years[analysis.years.length - 1]} mean).
            </p>
          </div>
          <MonthlyBarChart analysis={analysis} />
        </div>

        <div className="border border-line bg-surface p-6 rounded-xl">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-ink">2. Five-Year Historical Comparison</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Monthly totals recorded for each complete calendar year from Open-Meteo archive data.
            </p>
          </div>
          <FiveYearComparisonChart analysis={analysis} />
        </div>
      </div>

      <div className="border border-line bg-surface p-6 rounded-xl">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-ink">3. Monthly Average Profile vs Annual Mean</h3>
          <p className="mt-1 text-xs text-ink-muted">
            Historical seasonal curve highlighting peak wet and dry months. Not a future weather forecast.
          </p>
        </div>
        <MonthlyAverageTrendChart analysis={analysis} heightClass="h-64" />
      </div>
    </div>
  );
}

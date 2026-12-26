import { useEffect, useState, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  MapPin,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest, downloadCertificateFile } from '../api';
import {
  getMonthsInRange,
  MONTH_NAMES,
  MONTH_SHORT,
  SOIL_TYPES,
  WEATHER_TYPES,
  type AgriculturalLocation,
  type CultivationDetails,
  type GeocodingResult,
  type PageRoute,
  type SoilCertificate,
  type SoilDetails,
  type SoilType,
  type WeatherType,
} from '../types';

// ==================== SOIL DETAILS PAGE ====================
export function SoilDetailsPage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const [records, setRecords] = useState<SoilDetails[]>([]);
  const [soilType, setSoilType] = useState<SoilType>('Loamy Soil');
  const [ph, setPh] = useState('');
  const [nitrogen, setNitrogen] = useState('');
  const [phosphorus, setPhosphorus] = useState('');
  const [potassium, setPotassium] = useState('');
  const [sampleDate, setSampleDate] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ records: SoilDetails[] }>('/api/soil');
      setRecords(res.records);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load soil records.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      await apiRequest('/api/soil', {
        method: 'POST',
        body: JSON.stringify({
          soilType,
          ph: ph.trim() === '' ? null : Number(ph),
          nitrogen: nitrogen.trim() === '' ? null : Number(nitrogen),
          phosphorus: phosphorus.trim() === '' ? null : Number(phosphorus),
          potassium: potassium.trim() === '' ? null : Number(potassium),
          sampleDate: sampleDate || null,
          notes,
        }),
      });
      setPh('');
      setNitrogen('');
      setPhosphorus('');
      setPotassium('');
      setSampleDate('');
      setNotes('');
      setMessage({ type: 'ok', text: 'Soil details saved to your farm profile.' });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not save soil details.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setMessage(null);
    try {
      await apiRequest(`/api/soil/${id}`, { method: 'DELETE' });
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not delete record.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Soil Type & Test Details</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Select your field soil type and optionally enter lab-measured values. Leave unknown fields blank — AgroSense never assumes missing values.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('certificates')}
          className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
        >
          Upload Soil Certificate
        </button>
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

      <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-surface p-6 space-y-6">
        <div>
          <p className="text-sm font-medium text-ink mb-3">Soil type *</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {SOIL_TYPES.map((type) => {
              const selected = soilType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSoilType(type)}
                  className={`rounded-lg border px-3 py-3 text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {type.replace(' Soil', '')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="soil-ph">
              Soil pH (optional)
            </label>
            <input
              id="soil-ph"
              type="number"
              step="0.1"
              min="0"
              max="14"
              value={ph}
              onChange={(e) => setPh(e.target.value)}
              placeholder="e.g. 6.5"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="soil-n">
              Nitrogen N (kg/ha, opt.)
            </label>
            <input
              id="soil-n"
              type="number"
              step="0.1"
              min="0"
              max="2000"
              value={nitrogen}
              onChange={(e) => setNitrogen(e.target.value)}
              placeholder="Leave blank if unknown"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="soil-p">
              Phosphorus P (kg/ha, opt.)
            </label>
            <input
              id="soil-p"
              type="number"
              step="0.1"
              min="0"
              max="2000"
              value={phosphorus}
              onChange={(e) => setPhosphorus(e.target.value)}
              placeholder="Leave blank if unknown"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="soil-k">
              Potassium K (kg/ha, opt.)
            </label>
            <input
              id="soil-k"
              type="number"
              step="0.1"
              min="0"
              max="2000"
              value={potassium}
              onChange={(e) => setPotassium(e.target.value)}
              placeholder="Leave blank if unknown"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="soil-date">
              Sample date (optional)
            </label>
            <input
              id="soil-date"
              type="date"
              value={sampleDate}
              onChange={(e) => setSampleDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-ink" htmlFor="soil-notes">
              Field observations (optional)
            </label>
            <input
              id="soil-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Drainage slope on north corner, previous crop chickpea"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-ink-muted">
            Selected: <span className="font-semibold text-ink">{soilType}</span>
          </p>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Soil Record'}
          </button>
        </div>
      </form>

      {/* Saved Soil Table */}
      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">Saved Soil Records</h2>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-ink-muted">Loading soil records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            No soil profiles saved yet. Submit the form above to record your first field sample.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-6 py-3">Soil Type</th>
                  <th className="px-6 py-3 text-right">pH</th>
                  <th className="px-6 py-3 text-right">N (kg/ha)</th>
                  <th className="px-6 py-3 text-right">P (kg/ha)</th>
                  <th className="px-6 py-3 text-right">K (kg/ha)</th>
                  <th className="px-6 py-3">Recorded</th>
                  <th className="px-6 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-canvas/60">
                    <td className="px-6 py-3 font-medium text-ink">
                      {r.soilType}
                      {r.notes && <p className="text-xs font-normal text-ink-muted truncate max-w-xs">{r.notes}</p>}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                      {r.ph !== null ? r.ph : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                      {r.nitrogen !== null ? r.nitrogen : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                      {r.phosphorus !== null ? r.phosphorus : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                      {r.potassium !== null ? r.potassium : '—'}
                    </td>
                    <td className="px-6 py-3 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        aria-label="Delete soil record"
                        className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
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

// ==================== SOIL CERTIFICATE UPLOAD PAGE ====================
export function CertificatesPage() {
  const [certs, setCerts] = useState<SoilCertificate[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [labName, setLabName] = useState('');
  const [testDate, setTestDate] = useState('');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ certificates: SoilCertificate[] }>('/api/certificates');
      setCerts(res.certificates);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load certificates.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMessage({ type: 'err', text: 'Please select a PDF, JPG, JPEG, or PNG file.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'err', text: 'File size exceeds the 5 MB upload limit.' });
      return;
    }

    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('labName', labName);
      formData.append('testDate', testDate);
      formData.append('notes', notes);

      await apiRequest('/api/certificates', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });

      setFile(null);
      setLabName('');
      setTestDate('');
      setNotes('');
      const input = document.getElementById('cert-file-input') as HTMLInputElement | null;
      if (input) input.value = '';
      setMessage({ type: 'ok', text: 'Soil testing certificate stored securely in your account.' });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleAccess = async (cert: SoilCertificate, inline: boolean) => {
    setMessage(null);
    try {
      await downloadCertificateFile(cert.id, cert.originalName, inline);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Download failed.' });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/certificates/${id}`, { method: 'DELETE' });
      setCerts((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not delete certificate.' });
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Soil Testing Certificates</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Upload PDF, JPG, JPEG, or PNG lab certificates (max 5 MB) as supporting documentation. Files are validated by content signature and accessible only to your account.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-earth-soft px-5 py-3.5 text-sm text-earth">
        Supporting document storage only: AgroSense does not automatically extract pH or NPK readings from uploaded certificates. Please enter measured values manually on the Soil Details page.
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

      <form onSubmit={handleUpload} className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div>
          <label
            htmlFor="cert-file-input"
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-canvas px-6 py-8 text-center cursor-pointer hover:border-brand transition-colors"
          >
            <Upload className="h-6 w-6 text-brand" />
            <p className="mt-2 text-sm font-medium text-ink">
              {file ? file.name : 'Choose a soil testing certificate file'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {file
                ? `${formatSize(file.size)} · Ready to upload`
                : 'Accepted: PDF, JPG, JPEG, PNG · Maximum 5 MB'}
            </p>
            <input
              id="cert-file-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="cert-lab">
              Testing laboratory (optional)
            </label>
            <input
              id="cert-lab"
              type="text"
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              placeholder="District Soil Lab"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="cert-date">
              Test date (optional)
            </label>
            <input
              id="cert-date"
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="cert-notes">
              Notes (optional)
            </label>
            <input
              id="cert-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Plot A sample certificate"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={uploading || !file}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Upload Certificate'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">Uploaded Documents</h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-ink-muted">Loading certificates...</div>
        ) : certs.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            No soil testing certificates uploaded yet.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {certs.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{cert.originalName}</p>
                    <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                      {formatSize(cert.sizeBytes)}
                      {cert.labName && ` · ${cert.labName}`}
                      {cert.testDate && ` · Tested ${cert.testDate}`}
                      {` · Uploaded ${new Date(cert.uploadedAt).toLocaleDateString()}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAccess(cert, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAccess(cert, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cert.id)}
                    aria-label="Delete certificate"
                    className="inline-flex items-center justify-center rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== LOCATION SELECTION & GEOCODING ====================
export function LocationPage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const [country, setCountry] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [cityVillage, setCityVillage] = useState('');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [locations, setLocations] = useState<AgriculturalLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadLocations = async () => {
    try {
      const res = await apiRequest<{ locations: AgriculturalLocation[] }>('/api/locations');
      setLocations(res.locations);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load saved locations.' });
    }
  };

  useEffect(() => {
    void loadLocations();
  }, []);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSearching(true);
    setResults([]);
    try {
      const res = await apiRequest<{ results: GeocodingResult[] }>('/api/locations/geocode', {
        method: 'POST',
        body: JSON.stringify({ country, state: stateName, district, cityVillage }),
      });
      setResults(res.results);
      if (res.results.length === 0) {
        setMessage({
          type: 'err',
          text: 'No matching coordinates found. Try a nearby town, district center, or alternate spelling.',
        });
      }
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Geocoding lookup failed.' });
    } finally {
      setSearching(false);
    }
  };

  const handleSaveCandidate = async (item: GeocodingResult, idx: number) => {
    setSavingIdx(idx);
    setMessage(null);
    try {
      await apiRequest('/api/locations', {
        method: 'POST',
        body: JSON.stringify({
          country: item.country || country,
          state: item.state || stateName,
          district: item.district || district,
          cityVillage: item.name || cityVillage,
          latitude: item.latitude,
          longitude: item.longitude,
          elevation: item.elevation,
          timezone: item.timezone,
          source: item.source,
        }),
      });
      setMessage({
        type: 'ok',
        text: `Saved ${item.name} (${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}). Proceed to Rainfall Analysis to fetch five years of data.`,
      });
      setResults([]);
      await loadLocations();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not save location.' });
    } finally {
      setSavingIdx(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/locations/${id}`, { method: 'DELETE' });
      setLocations((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not delete location.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Agricultural Location Setup</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Look up verified latitude and longitude via the Open-Meteo Geocoding API to collect accurate five-year rainfall records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('rainfall')}
          className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
        >
          Go to Rainfall Analysis
        </button>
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

      <form onSubmit={handleSearch} className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="loc-country">
              Country (helps rank results)
            </label>
            <input
              id="loc-country"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. India"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="loc-state">
              State / Province
            </label>
            <input
              id="loc-state"
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="e.g. Maharashtra"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="loc-district">
              District
            </label>
            <input
              id="loc-district"
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="e.g. Pune"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="loc-city">
              City or village *
            </label>
            <input
              id="loc-city"
              type="text"
              required
              minLength={2}
              value={cityVillage}
              onChange={(e) => setCityVillage(e.target.value)}
              placeholder="e.g. Baramati"
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>{searching ? 'Looking up coordinates...' : 'Find Coordinates'}</span>
          </button>
        </div>
      </form>

      {/* Candidate Geocoding Matches */}
      {results.length > 0 && (
        <div className="rounded-xl border border-line bg-surface">
          <div className="border-b border-line px-6 py-4">
            <h2 className="font-display text-lg font-semibold text-ink">Select Matching Location</h2>
          </div>
          <div className="divide-y divide-line">
            {results.map((item, idx) => (
              <div
                key={`${item.latitude}-${item.longitude}-${idx}`}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {[item.name, item.district, item.state, item.country].filter(Boolean).join(', ')}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
                    Lat {item.latitude.toFixed(4)} · Lon {item.longitude.toFixed(4)}
                    {item.elevation !== null && ` · Elev ${item.elevation} m`}
                    {` · ${item.timezone}`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingIdx !== null}
                  onClick={() => handleSaveCandidate(item, idx)}
                  className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {savingIdx === idx ? 'Saving...' : 'Save Location'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Locations */}
      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">Saved Farm Locations</h2>
        </div>
        {locations.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            No locations saved yet. Search your city or village above to resolve exact coordinates.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {[loc.cityVillage, loc.district, loc.state, loc.country].filter(Boolean).join(', ')}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
                      Lat {loc.latitude.toFixed(4)} · Lon {loc.longitude.toFixed(4)}
                      {loc.elevation !== null && ` · ${loc.elevation} m`}
                      {` · ${loc.timezone}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('rainfall')}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer whitespace-nowrap"
                  >
                    Rainfall Data
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(loc.id)}
                    aria-label="Delete location"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== WEATHER & CULTIVATION PERIOD ====================
export function CultivationPage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const [weatherType, setWeatherType] = useState<WeatherType>('Moderate');
  const [startMonth, setStartMonth] = useState<number>(6);
  const [endMonth, setEndMonth] = useState<number>(10);
  const [records, setRecords] = useState<CultivationDetails[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedMonths = getMonthsInRange(startMonth, endMonth);
  const crossesYear = startMonth > endMonth;

  const load = async () => {
    try {
      const res = await apiRequest<{ records: CultivationDetails[] }>('/api/cultivation');
      setRecords(res.records);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load cultivation records.' });
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/cultivation', {
        method: 'POST',
        body: JSON.stringify({ weatherType, startMonth, endMonth }),
      });
      setMessage({
        type: 'ok',
        text: `Saved cultivation window: ${MONTH_NAMES[startMonth - 1]} to ${MONTH_NAMES[endMonth - 1]} (${weatherType}).`,
      });
      await load();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not save cultivation window.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setMessage(null);
    try {
      await apiRequest(`/api/cultivation/${id}`, { method: 'DELETE' });
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete cultivation window.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Weather & Cultivation Period</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Choose your expected climate classification and sowing-to-harvest months. Cross-year windows like November to March are fully supported.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('rainfall')}
          className="text-sm font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
        >
          Analyze Window Rainfall
        </button>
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

      <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-surface p-6 space-y-6">
        <div>
          <p className="text-sm font-medium text-ink mb-2">
            Weather classification (user-provided context)
          </p>
          <p className="text-xs text-ink-muted mb-3">
            Treated as supplementary classification alongside measured Open-Meteo historical rainfall, not as a replacement for meteorological observations.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WEATHER_TYPES.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWeatherType(w)}
                className={`rounded-lg border px-4 py-3 text-sm font-medium cursor-pointer transition-colors ${
                  weatherType === w
                    ? 'border-brand bg-brand-soft text-brand'
                    : 'border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="cult-start">
              Starting cultivation month
            </label>
            <select
              id="cult-start"
              value={startMonth}
              onChange={(e) => setStartMonth(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-ink" htmlFor="cult-end">
              Ending cultivation month
            </label>
            <select
              id="cult-end"
              value={endMonth}
              onChange={(e) => setEndMonth(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Visual 12-Month Window Strip */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">
            Active cultivation months ({selectedMonths.length} months{crossesYear ? ' · crosses December–January' : ''})
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {MONTH_SHORT.map((label, idx) => {
              const mNum = idx + 1;
              const active = selectedMonths.includes(mNum);
              return (
                <div
                  key={label}
                  className={`rounded-md py-2 text-center text-xs font-mono ${
                    active ? 'bg-brand text-white font-semibold' : 'bg-surface-muted text-ink-muted'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Cultivation Period'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">Saved Cultivation Windows</h2>
        </div>
        {records.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            No cultivation windows recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {records.map((r) => {
              const count = getMonthsInRange(r.startMonth, r.endMonth).length;
              const wrap = r.startMonth > r.endMonth;
              return (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-sm">
                  <div>
                    <span className="font-semibold text-ink">
                      {MONTH_NAMES[r.startMonth - 1]} → {MONTH_NAMES[r.endMonth - 1]}
                    </span>
                    <span className="ml-2 text-xs text-ink-muted">
                      {count} months{wrap ? ' · cross-year' : ''} · {r.weatherType} weather
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      aria-label="Delete cultivation window"
                      className="inline-flex items-center justify-center rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

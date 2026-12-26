export interface GeocodingResult {
  name: string;
  country: string;
  countryCode: string;
  state: string;
  district: string;
  latitude: number;
  longitude: number;
  elevation: number | null;
  timezone: string;
  population: number | null;
  source: string;
}

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

export async function searchLocations(params: {
  cityVillage: string;
  district?: string;
  state?: string;
  country?: string;
}): Promise<GeocodingResult[]> {
  const queryParts = [params.cityVillage.trim()];
  if (params.district?.trim()) queryParts.push(params.district.trim());

  const url = new URL(GEOCODING_ENDPOINT);
  url.searchParams.set('name', params.cityVillage.trim());
  url.searchParams.set('count', '12');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Geocoding service returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      results?: Array<{
        name?: string;
        country?: string;
        country_code?: string;
        admin1?: string;
        admin2?: string;
        latitude?: number;
        longitude?: number;
        elevation?: number;
        timezone?: string;
        population?: number;
      }>;
    };

    const raw = Array.isArray(payload.results) ? payload.results : [];
    const mapped: GeocodingResult[] = raw
      .filter(
        (item) =>
          typeof item.name === 'string' &&
          typeof item.latitude === 'number' &&
          typeof item.longitude === 'number' &&
          Number.isFinite(item.latitude) &&
          Number.isFinite(item.longitude)
      )
      .map((item) => ({
        name: String(item.name),
        country: String(item.country || 'Unknown'),
        countryCode: String(item.country_code || ''),
        state: String(item.admin1 || ''),
        district: String(item.admin2 || ''),
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        elevation: typeof item.elevation === 'number' ? Number(item.elevation) : null,
        timezone: String(item.timezone || 'UTC'),
        population: typeof item.population === 'number' ? Number(item.population) : null,
        source: 'Open-Meteo Geocoding API',
      }));

    const countryNeedle = (params.country || '').trim().toLowerCase();
    const stateNeedle = (params.state || '').trim().toLowerCase();
    const districtNeedle = (params.district || '').trim().toLowerCase();

    // Prioritize matches against user-supplied country/state/district without hiding valid alternatives
    return mapped.sort((a, b) => {
      const scoreItem = (r: GeocodingResult) => {
        let s = 0;
        if (countryNeedle && r.country.toLowerCase().includes(countryNeedle)) s += 4;
        if (stateNeedle && r.state.toLowerCase().includes(stateNeedle)) s += 3;
        if (districtNeedle && r.district.toLowerCase().includes(districtNeedle)) s += 2;
        return s;
      };
      const diff = scoreItem(b) - scoreItem(a);
      if (diff !== 0) return diff;
      return (b.population || 0) - (a.population || 0);
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Location lookup timed out. Please try again.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'Unable to reach the geocoding service.'
    );
  } finally {
    clearTimeout(timer);
  }
}

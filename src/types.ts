export type SoilType =
  | 'Sandy Soil'
  | 'Clay Soil'
  | 'Black Soil'
  | 'Red Soil'
  | 'Alluvial Soil'
  | 'Loamy Soil';

export type WeatherType = 'Hot' | 'Cold' | 'Moderate' | 'Humid';

export const SOIL_TYPES: SoilType[] = [
  'Sandy Soil',
  'Clay Soil',
  'Black Soil',
  'Red Soil',
  'Alluvial Soil',
  'Loamy Soil',
];

export const WEATHER_TYPES: WeatherType[] = ['Hot', 'Cold', 'Moderate', 'Humid'];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export type PageRoute =
  | 'home'
  | 'about'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'soil'
  | 'certificates'
  | 'location'
  | 'cultivation'
  | 'rainfall'
  | 'recommendations'
  | 'crops'
  | 'crop-detail'
  | 'history'
  | 'profile';

export interface FarmerProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  farmName: string;
  farmAreaAcres: number | null;
  primaryCountry: string;
  createdAt: string;
  updatedAt: string;
}

export interface SoilDetails {
  id: number;
  farmerId: number;
  soilType: SoilType;
  ph: number | null;
  nitrogen: number | null;
  phosphorus: number | null;
  potassium: number | null;
  sampleDate: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SoilCertificate {
  id: number;
  farmerId: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  labName: string;
  testDate: string | null;
  notes: string;
  uploadedAt: string;
}

export interface AgriculturalLocation {
  id: number;
  farmerId: number;
  country: string;
  state: string;
  district: string;
  cityVillage: string;
  latitude: number;
  longitude: number;
  elevation: number | null;
  timezone: string;
  source: string;
  createdAt: string;
}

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

export interface CultivationDetails {
  id: number;
  farmerId: number;
  weatherType: WeatherType;
  startMonth: number;
  endMonth: number;
  createdAt: string;
}

export interface MonthlyRainfallAverage {
  month: number;
  monthName: string;
  fiveYearSumMm: number;
  averageRainfallMm: number;
  yearsWithData: number;
  missingTotalDays: number;
  byYear: Record<number, number | null>;
}

export interface RainfallAnalysisSummary {
  locationId: number;
  locationLabel: string;
  latitude: number;
  longitude: number;
  years: number[];
  startMonth: number | null;
  endMonth: number | null;
  selectedPeriodMonths: number[];
  selectedPeriodTotalMm: number | null;
  monthlyAverages: MonthlyRainfallAverage[];
  highestMonth: { month: number; monthName: string; averageRainfallMm: number } | null;
  lowestMonth: { month: number; monthName: string; averageRainfallMm: number } | null;
  totalAnnualAverageMm: number;
  missingDaysTotal: number;
  trendNote: string;
  fetchedAt: string;
  dataSource: string;
}

export interface CropRecord {
  id: number;
  slug: string;
  name: string;
  scientificName: string;
  category: string;
  imageUrl: string | null;
  description: string;
  suitableSoils: SoilType[];
  phMin: number;
  phMax: number;
  minNitrogen: number;
  minPhosphorus: number;
  minPotassium: number;
  rainfallMinMm: number;
  rainfallMaxMm: number;
  optimalSeasons: string[];
  optimalMonths: number[];
  suitableWeather: WeatherType[];
  waterRequirement: string;
  temperatureRange: string;
  durationDays: string;
  fertilizerGuidance: string;
  commonPests: string;
  preventivePractices: string;
  referenceSource: string;
}

export interface RecommendationFactorBreakdown {
  factor: string;
  score: number;
  maxScore: number;
  status: 'Optimal' | 'Moderate' | 'Low' | 'Not Provided';
  detail: string;
}

export interface CropRecommendationItem {
  crop: CropRecord;
  suitabilityScore: number;
  soilCompatibility: 'High' | 'Moderate' | 'Low';
  rainfallCompatibility: 'High' | 'Moderate' | 'Low';
  seasonCompatibility: 'High' | 'Moderate' | 'Low';
  reasons: string[];
  limitations: string[];
  breakdown: RecommendationFactorBreakdown[];
}

export interface RecommendationHistoryRecord {
  id: number;
  farmerId: number;
  soil: SoilDetails | null;
  location: AgriculturalLocation | null;
  cultivation: CultivationDetails | null;
  certificateId: number | null;
  selectedPeriodRainfallMm: number | null;
  dataCompletenessNote: string;
  createdAt: string;
  topCropName: string;
  topScore: number;
  recommendations: CropRecommendationItem[];
  rainfallSnapshot: RainfallAnalysisSummary | null;
}

export interface HistoryListItem {
  id: number;
  farmerId: number;
  topCropName: string;
  topScore: number;
  selectedPeriodRainfallMm: number | null;
  dataCompletenessNote: string;
  createdAt: string;
  soil: SoilDetails | null;
  location: AgriculturalLocation | null;
  cultivation: CultivationDetails | null;
}

export interface DashboardPayload {
  counts: {
    totalRecommendations: number;
    totalSoilRecords: number;
    totalCertificates: number;
    totalLocations: number;
  };
  latestSoil: SoilDetails | null;
  latestLocation: AgriculturalLocation | null;
  latestCultivation: CultivationDetails | null;
  latestRainfall: RainfallAnalysisSummary | null;
  latestRecommendation: RecommendationHistoryRecord | null;
  recentHistory: Array<{
    id: number;
    topCropName: string;
    topScore: number;
    selectedPeriodRainfallMm: number | null;
    createdAt: string;
    locationLabel: string;
    soilType: string;
  }>;
}

export function getMonthsInRange(startMonth: number, endMonth: number): number[] {
  const result: number[] = [];
  let m = startMonth;
  let count = 0;
  while (count < 12) {
    result.push(m);
    if (m === endMonth) break;
    m = m === 12 ? 1 : m + 1;
    count++;
  }
  return result;
}

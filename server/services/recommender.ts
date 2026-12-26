import {
  MONTH_NAMES,
  type CropRecord,
  type CropRecommendationItem,
  type CultivationDetails,
  type RainfallAnalysisSummary,
  type RecommendationFactorBreakdown,
  type SoilDetails,
} from '../types.ts';
import { getCultivationMonths } from './rainfall.ts';

function ratingFromRatio(ratio: number): 'High' | 'Moderate' | 'Low' {
  if (ratio >= 0.72) return 'High';
  if (ratio >= 0.42) return 'Moderate';
  return 'Low';
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function runCropRecommendationEngine(params: {
  crops: CropRecord[];
  soil: SoilDetails;
  cultivation: CultivationDetails;
  rainfall: RainfallAnalysisSummary | null;
}): {
  recommendations: CropRecommendationItem[];
  dataCompletenessNote: string;
} {
  const { crops, soil, cultivation, rainfall } = params;
  const selectedMonths = getCultivationMonths(cultivation.startMonth, cultivation.endMonth);
  const periodLabel = `${MONTH_NAMES[cultivation.startMonth - 1]} to ${MONTH_NAMES[cultivation.endMonth - 1]}`;
  const periodRainfallMm = rainfall?.selectedPeriodTotalMm ?? null;

  const missingInputs: string[] = [];
  if (soil.ph === null) missingInputs.push('soil pH');
  if (soil.nitrogen === null) missingInputs.push('nitrogen (N)');
  if (soil.phosphorus === null) missingInputs.push('phosphorus (P)');
  if (soil.potassium === null) missingInputs.push('potassium (K)');
  if (periodRainfallMm === null) missingInputs.push('five-year historical rainfall');

  const dataCompletenessNote =
    missingInputs.length === 0
      ? 'All soil test parameters and five-year historical rainfall records were provided.'
      : `Partial input data: ${missingInputs.join(', ')} not provided. Unsupplied fields were excluded rather than estimated, and final compatibility scores were normalized over evaluated criteria.`;

  const scored: CropRecommendationItem[] = crops.map((crop) => {
    const breakdown: RecommendationFactorBreakdown[] = [];
    const reasons: string[] = [];
    const limitations: string[] = [];

    let earnedPoints = 0;
    let maxPossiblePoints = 0;

    // 1. Soil Type Compatibility (30 pts)
    const soilMax = 30;
    maxPossiblePoints += soilMax;
    const isExactSoil = crop.suitableSoils.includes(soil.soilType);
    const isLoamBridge = soil.soilType === 'Loamy Soil' && !isExactSoil;
    const soilScore = isExactSoil ? 30 : isLoamBridge ? 18 : 6;
    earnedPoints += soilScore;

    breakdown.push({
      factor: 'Soil Type',
      score: soilScore,
      maxScore: soilMax,
      status: isExactSoil ? 'Optimal' : isLoamBridge ? 'Moderate' : 'Low',
      detail: isExactSoil
        ? `${soil.soilType} is listed as a primary suitable soil for ${crop.name}.`
        : isLoamBridge
        ? `Loamy soil offers balanced drainage and can support ${crop.name} with management, though it is not the primary soil listed.`
        : `${crop.name} prefers ${crop.suitableSoils.join(', ')}; ${soil.soilType} may limit drainage or water holding.`,
    });

    if (isExactSoil) {
      reasons.push(`Well-suited to your selected ${soil.soilType}.`);
    } else {
      limitations.push(`Primary soil suitability for ${crop.name} is ${crop.suitableSoils.slice(0, 2).join(' or ')}.`);
    }

    // 2. Soil pH (15 pts — excluded if not provided, never assumed!)
    if (soil.ph !== null) {
      const phMax = 15;
      maxPossiblePoints += phMax;
      let phScore = 0;
      let phStatus: 'Optimal' | 'Moderate' | 'Low' = 'Low';
      let phDetail = '';

      if (soil.ph >= crop.phMin && soil.ph <= crop.phMax) {
        phScore = 15;
        phStatus = 'Optimal';
        phDetail = `Reported pH ${soil.ph} falls within the documented ${crop.phMin}–${crop.phMax} range.`;
        reasons.push(`Soil pH (${soil.ph}) matches the optimal range (${crop.phMin}–${crop.phMax}).`);
      } else {
        const dist = soil.ph < crop.phMin ? crop.phMin - soil.ph : soil.ph - crop.phMax;
        if (dist <= 0.6) {
          phScore = 9;
          phStatus = 'Moderate';
          phDetail = `Reported pH ${soil.ph} is slightly outside ${crop.phMin}–${crop.phMax}; mild soil amendment may help.`;
          limitations.push(`Soil pH (${soil.ph}) is slightly outside the preferred ${crop.phMin}–${crop.phMax} band.`);
        } else {
          phScore = 2;
          phStatus = 'Low';
          phDetail = `Reported pH ${soil.ph} deviates notably from ${crop.phMin}–${crop.phMax}.`;
          limitations.push(`Soil pH (${soil.ph}) is outside the recommended ${crop.phMin}–${crop.phMax} range.`);
        }
      }

      earnedPoints += phScore;
      breakdown.push({
        factor: 'Soil pH',
        score: phScore,
        maxScore: phMax,
        status: phStatus,
        detail: phDetail,
      });
    } else {
      breakdown.push({
        factor: 'Soil pH',
        score: 0,
        maxScore: 0,
        status: 'Not Provided',
        detail: 'No soil pH value was supplied. Excluded from scoring without assuming a default.',
      });
    }

    // 3. Soil Nutrients NPK (up to 15 pts; 5 pts per provided nutrient)
    const nutrientChecks: Array<{
      label: string;
      val: number | null;
      minReq: number;
    }> = [
      { label: 'Nitrogen (N)', val: soil.nitrogen, minReq: crop.minNitrogen },
      { label: 'Phosphorus (P)', val: soil.phosphorus, minReq: crop.minPhosphorus },
      { label: 'Potassium (K)', val: soil.potassium, minReq: crop.minPotassium },
    ];

    const providedNutrients = nutrientChecks.filter((n) => n.val !== null);
    if (providedNutrients.length > 0) {
      let nEarned = 0;
      let nMax = 0;
      const details: string[] = [];

      for (const n of providedNutrients) {
        nMax += 5;
        const val = n.val as number;
        if (val >= n.minReq) {
          nEarned += 5;
          details.push(`${n.label} ${val} kg/ha meets reference minimum (${n.minReq}).`);
        } else if (val >= n.minReq * 0.65) {
          nEarned += 3;
          details.push(`${n.label} ${val} kg/ha is moderate vs ${n.minReq} reference.`);
        } else {
          nEarned += 1;
          details.push(`${n.label} ${val} kg/ha is below ${n.minReq} reference; supplementation advisable.`);
        }
      }

      earnedPoints += nEarned;
      maxPossiblePoints += nMax;

      const ratio = nEarned / nMax;
      if (ratio >= 0.8) {
        reasons.push('Provided NPK nutrient levels meet the reference minimums for this crop.');
      } else {
        limitations.push('One or more provided soil nutrients fall below baseline reference targets.');
      }

      breakdown.push({
        factor: 'Soil Nutrients (NPK)',
        score: nEarned,
        maxScore: nMax,
        status: ratio >= 0.8 ? 'Optimal' : ratio >= 0.5 ? 'Moderate' : 'Low',
        detail: details.join(' '),
      });
    } else {
      breakdown.push({
        factor: 'Soil Nutrients (NPK)',
        score: 0,
        maxScore: 0,
        status: 'Not Provided',
        detail: 'No N, P, or K lab values were supplied. Excluded from scoring.',
      });
    }

    // 4. Historical Rainfall Compatibility (25 pts)
    let rainfallRatio = 0.5;
    if (periodRainfallMm !== null) {
      const rainMax = 25;
      maxPossiblePoints += rainMax;
      let rainScore = 0;
      let rainStatus: 'Optimal' | 'Moderate' | 'Low' = 'Low';
      let rainDetail = '';

      if (periodRainfallMm >= crop.rainfallMinMm && periodRainfallMm <= crop.rainfallMaxMm) {
        rainScore = 25;
        rainStatus = 'Optimal';
        rainDetail = `Historical 5-year average total of ${periodRainfallMm.toFixed(1)} mm (${periodLabel}) fits within ${crop.rainfallMinMm}–${crop.rainfallMaxMm} mm.`;
        reasons.push(
          `Historical average rainfall (${periodRainfallMm.toFixed(1)} mm) for ${periodLabel} aligns with ${crop.name}'s ${crop.rainfallMinMm}–${crop.rainfallMaxMm} mm band.`
        );
      } else {
        const deficitOrExcess =
          periodRainfallMm < crop.rainfallMinMm
            ? crop.rainfallMinMm - periodRainfallMm
            : periodRainfallMm - crop.rainfallMaxMm;
        const direction = periodRainfallMm < crop.rainfallMinMm ? 'below' : 'above';

        if (deficitOrExcess <= 180) {
          rainScore = 15;
          rainStatus = 'Moderate';
          rainDetail = `${periodRainfallMm.toFixed(1)} mm is slightly ${direction} the ${crop.rainfallMinMm}–${crop.rainfallMaxMm} mm band (${deficitOrExcess.toFixed(0)} mm gap). Supplemental ${direction === 'below' ? 'irrigation' : 'drainage'} may be needed.`;
          limitations.push(
            `Historical rainfall (${periodRainfallMm.toFixed(1)} mm) is ${deficitOrExcess.toFixed(0)} mm ${direction} the target band.`
          );
        } else {
          rainScore = 4;
          rainStatus = 'Low';
          rainDetail = `${periodRainfallMm.toFixed(1)} mm is substantially ${direction} the ${crop.rainfallMinMm}–${crop.rainfallMaxMm} mm requirement.`;
          limitations.push(
            `Historical rainfall (${periodRainfallMm.toFixed(1)} mm) differs notably from the typical ${crop.rainfallMinMm}–${crop.rainfallMaxMm} mm requirement.`
          );
        }
      }

      earnedPoints += rainScore;
      rainfallRatio = rainScore / rainMax;

      breakdown.push({
        factor: 'Historical Rainfall',
        score: rainScore,
        maxScore: rainMax,
        status: rainStatus,
        detail: rainDetail,
      });
    } else {
      breakdown.push({
        factor: 'Historical Rainfall',
        score: 0,
        maxScore: 0,
        status: 'Not Provided',
        detail: 'Historical Open-Meteo rainfall has not been loaded for this location.',
      });
      limitations.push('Historical five-year rainfall data was not available during evaluation.');
    }

    // 5. Cultivation Period & User Weather Classification (15 pts)
    const seasonMax = 15;
    maxPossiblePoints += seasonMax;
    const overlapCount = selectedMonths.filter((m) => crop.optimalMonths.includes(m)).length;
    const overlapFraction = selectedMonths.length > 0 ? overlapCount / selectedMonths.length : 0;
    const monthPoints = Math.round(overlapFraction * 10);
    const weatherMatched = crop.suitableWeather.includes(cultivation.weatherType);
    const weatherPoints = weatherMatched ? 5 : 1;
    const seasonScore = monthPoints + weatherPoints;
    const seasonRatio = seasonScore / seasonMax;
    earnedPoints += seasonScore;

    if (overlapFraction >= 0.7 && weatherMatched) {
      reasons.push(
        `Cultivation window (${periodLabel}) and your "${cultivation.weatherType}" weather classification align with ${crop.optimalSeasons.join(' / ')}.`
      );
    } else if (overlapFraction >= 0.5) {
      reasons.push(`Majority of your selected window (${periodLabel}) overlaps with ${crop.name}'s typical growing months.`);
    } else {
      limitations.push(`Selected period (${periodLabel}) only partially overlaps with ${crop.optimalSeasons.join(' / ')}.`);
    }

    if (!weatherMatched) {
      limitations.push(
        `User-classified "${cultivation.weatherType}" weather differs from typical ${crop.suitableWeather.join('/')} preference.`
      );
    }

    breakdown.push({
      factor: 'Season & Weather Type',
      score: seasonScore,
      maxScore: seasonMax,
      status: seasonRatio >= 0.72 ? 'Optimal' : seasonRatio >= 0.45 ? 'Moderate' : 'Low',
      detail: `${overlapCount} of ${selectedMonths.length} selected months match typical ${crop.optimalSeasons.join(', ')} window; weather type "${cultivation.weatherType}" is user-provided context (not measured forecast).`,
    });

    const normalizedScore =
      maxPossiblePoints > 0 ? round1((earnedPoints / maxPossiblePoints) * 100) : 0;

    return {
      crop,
      suitabilityScore: normalizedScore,
      soilCompatibility: ratingFromRatio(soilScore / soilMax),
      rainfallCompatibility: periodRainfallMm !== null ? ratingFromRatio(rainfallRatio) : 'Moderate',
      seasonCompatibility: ratingFromRatio(seasonRatio),
      reasons,
      limitations,
      breakdown,
    };
  });

  scored.sort((a, b) => b.suitabilityScore - a.suitabilityScore);

  return {
    recommendations: scored,
    dataCompletenessNote,
  };
}

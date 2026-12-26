import initSqlJs, { type Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { SEEDED_CROPS } from './cropsSeed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'smart_crop.sqlite');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'media', 'soil_certificates');

let dbInstance: Database | null = null;
let saveQueued = false;

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');

  createSchema(dbInstance);
  seedCropsIfEmpty(dbInstance);
  persistDatabase();

  return dbInstance;
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database has not been initialized yet.');
  }
  return dbInstance;
}

export function persistDatabase(): void {
  if (!dbInstance || saveQueued) return;
  saveQueued = true;
  try {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  } finally {
    saveQueued = false;
  }
}

export function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(
  sql: string,
  params: (string | number | null)[] = []
): { lastInsertRowId: number; changes: number } {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  const idRow = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  const changes = db.getRowsModified();
  persistDatabase();
  return {
    lastInsertRowId: idRow ? Number(idRow.id) : 0,
    changes,
  };
}

function createSchema(db: Database): void {
  db.run(`
    -- 1. FarmerProfile (accounts & profile metadata)
    CREATE TABLE IF NOT EXISTS farmer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      farm_name TEXT NOT NULL DEFAULT '',
      farm_area_acres REAL,
      primary_country TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Authenticated sessions table (hashed random tokens)
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE
    );

    -- 2. SoilDetails
    CREATE TABLE IF NOT EXISTS soil_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      soil_type TEXT NOT NULL,
      ph REAL,
      nitrogen REAL,
      phosphorus REAL,
      potassium REAL,
      sample_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE
    );

    -- 3. SoilCertificate
    CREATE TABLE IF NOT EXISTS soil_certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      original_name TEXT NOT NULL,
      stored_filename TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      lab_name TEXT NOT NULL DEFAULT '',
      test_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE
    );

    -- 4. AgriculturalLocation
    CREATE TABLE IF NOT EXISTS agricultural_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      country TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      city_village TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      elevation REAL,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      source TEXT NOT NULL DEFAULT 'Open-Meteo Geocoding',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE
    );

    -- 5. CultivationDetails
    CREATE TABLE IF NOT EXISTS cultivation_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      weather_type TEXT NOT NULL,
      start_month INTEGER NOT NULL CHECK(start_month BETWEEN 1 AND 12),
      end_month INTEGER NOT NULL CHECK(end_month BETWEEN 1 AND 12),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE
    );

    -- 6. RainfallRecord (monthly totals derived from Open-Meteo daily precipitation)
    CREATE TABLE IF NOT EXISTS rainfall_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
      total_rainfall_mm REAL NOT NULL,
      valid_days INTEGER NOT NULL,
      expected_days INTEGER NOT NULL,
      missing_days INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(location_id, year, month),
      FOREIGN KEY (location_id) REFERENCES agricultural_locations(id) ON DELETE CASCADE
    );

    -- 7. MonthlyRainfallAnalysis (5-year average rollup per month per location)
    CREATE TABLE IF NOT EXISTS monthly_rainfall_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL,
      month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
      five_year_sum_mm REAL NOT NULL,
      average_rainfall_mm REAL NOT NULL,
      years_with_data INTEGER NOT NULL,
      missing_total_days INTEGER NOT NULL,
      years_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(location_id, month),
      FOREIGN KEY (location_id) REFERENCES agricultural_locations(id) ON DELETE CASCADE
    );

    -- 8. Crop
    CREATE TABLE IF NOT EXISTS crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      scientific_name TEXT NOT NULL,
      category TEXT NOT NULL,
      image_url TEXT,
      description TEXT NOT NULL,
      suitable_soils_json TEXT NOT NULL,
      ph_min REAL NOT NULL,
      ph_max REAL NOT NULL,
      min_nitrogen REAL NOT NULL,
      min_phosphorus REAL NOT NULL,
      min_potassium REAL NOT NULL,
      rainfall_min_mm REAL NOT NULL,
      rainfall_max_mm REAL NOT NULL,
      optimal_seasons_json TEXT NOT NULL,
      optimal_months_json TEXT NOT NULL,
      suitable_weather_json TEXT NOT NULL,
      water_requirement TEXT NOT NULL,
      temperature_range TEXT NOT NULL,
      duration_days TEXT NOT NULL,
      fertilizer_guidance TEXT NOT NULL,
      common_pests TEXT NOT NULL,
      preventive_practices TEXT NOT NULL,
      reference_source TEXT NOT NULL
    );

    -- 9. RecommendationHistory (snapshot header per run)
    CREATE TABLE IF NOT EXISTS recommendation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      soil_id INTEGER,
      location_id INTEGER,
      cultivation_id INTEGER,
      certificate_id INTEGER,
      selected_period_rainfall_mm REAL,
      data_completeness_note TEXT NOT NULL DEFAULT '',
      top_crop_name TEXT NOT NULL,
      top_score REAL NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (soil_id) REFERENCES soil_details(id) ON DELETE SET NULL,
      FOREIGN KEY (location_id) REFERENCES agricultural_locations(id) ON DELETE SET NULL,
      FOREIGN KEY (cultivation_id) REFERENCES cultivation_details(id) ON DELETE SET NULL,
      FOREIGN KEY (certificate_id) REFERENCES soil_certificates(id) ON DELETE SET NULL
    );

    -- 10. CropRecommendation (individual crop scores per history run)
    CREATE TABLE IF NOT EXISTS crop_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_id INTEGER NOT NULL,
      crop_id INTEGER NOT NULL,
      suitability_score REAL NOT NULL,
      soil_compatibility TEXT NOT NULL,
      rainfall_compatibility TEXT NOT NULL,
      season_compatibility TEXT NOT NULL,
      reasons_json TEXT NOT NULL,
      limitations_json TEXT NOT NULL,
      breakdown_json TEXT NOT NULL,
      FOREIGN KEY (history_id) REFERENCES recommendation_history(id) ON DELETE CASCADE,
      FOREIGN KEY (crop_id) REFERENCES crops(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_soil_farmer ON soil_details(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_cert_farmer ON soil_certificates(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_loc_farmer ON agricultural_locations(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_cult_farmer ON cultivation_details(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_rain_loc ON rainfall_records(location_id);
    CREATE INDEX IF NOT EXISTS idx_hist_farmer ON recommendation_history(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_rec_hist ON crop_recommendations(history_id);
  `);
}

function seedCropsIfEmpty(db: Database): void {
  const stmt = db.prepare(`
    INSERT INTO crops (
      slug, name, scientific_name, category, image_url, description,
      suitable_soils_json, ph_min, ph_max, min_nitrogen, min_phosphorus, min_potassium,
      rainfall_min_mm, rainfall_max_mm, optimal_seasons_json, optimal_months_json,
      suitable_weather_json, water_requirement, temperature_range, duration_days,
      fertilizer_guidance, common_pests, preventive_practices, reference_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      image_url = excluded.image_url,
      description = excluded.description,
      reference_source = excluded.reference_source
  `);

  try {
    for (const c of SEEDED_CROPS) {
      stmt.bind([
        c.slug,
        c.name,
        c.scientificName,
        c.category,
        c.imageUrl,
        c.description,
        JSON.stringify(c.suitableSoils),
        c.phMin,
        c.phMax,
        c.minNitrogen,
        c.minPhosphorus,
        c.minPotassium,
        c.rainfallMinMm,
        c.rainfallMaxMm,
        JSON.stringify(c.optimalSeasons),
        JSON.stringify(c.optimalMonths),
        JSON.stringify(c.suitableWeather),
        c.waterRequirement,
        c.temperatureRange,
        c.durationDays,
        c.fertilizerGuidance,
        c.commonPests,
        c.preventivePractices,
        c.referenceSource,
      ]);
      stmt.step();
      stmt.reset();
    }
  } finally {
    stmt.free();
  }
}

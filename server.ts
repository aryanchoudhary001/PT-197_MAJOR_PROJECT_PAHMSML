import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getDatasetPreview,
  getDatasetSummary,
  getFeatureImportance,
  getModelMetrics,
  predictCardio,
  type PatientInput,
} from './src/server/annModel.js';
import {
  connectToMongo,
  DatabaseConfigError,
  DatabaseConnectionError,
  isMongoConfigured,
} from './src/server/db.js';
import {
  PredictionHistoryModel,
  toPredictionHistoryDTO,
  type PredictionHistoryDTO,
} from './src/server/models/PredictionHistory.js';

try {
  if (fs.existsSync('.env')) {
    process.loadEnvFile();
  }
} catch {
  // Ignore missing or unreadable .env; platform environment variables take precedence
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAFE_PREDICTION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

// In-memory fallback store used when MONGODB_URI is not configured or MongoDB is unreachable
const inMemoryHistory: PredictionHistoryDTO[] = [];
let mongoFallbackWarned = false;

function warnMongoFallback(reason: unknown) {
  if (!mongoFallbackWarned) {
    mongoFallbackWarned = true;
    const msg = reason instanceof Error ? reason.message : String(reason);
    console.warn(`[AI Studio] MongoDB unavailable (${msg}) — using in-memory prediction history store`);
  }
}

function isDatabaseOfflineError(err: unknown): boolean {
  if (err instanceof DatabaseConfigError || err instanceof DatabaseConnectionError) {
    return true;
  }
  if (err && typeof err === 'object') {
    const name = 'name' in err ? String(err.name) : '';
    const message = 'message' in err ? String(err.message) : '';
    if (
      name === 'MongooseError' ||
      name === 'MongoNetworkError' ||
      name === 'MongoServerSelectionError' ||
      message.includes('buffering timed out')
    ) {
      return true;
    }
  }
  return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Escapes special regex characters before using user search text in a MongoDB $regex query.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validatePatientInput(raw: unknown): { ok: true; data: PatientInput } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Patient input must be a JSON object.' };
  }

  const requiredFields: (keyof PatientInput)[] = [
    'age',
    'gender',
    'height',
    'weight',
    'ap_hi',
    'ap_lo',
    'cholesterol',
    'gluc',
    'smoke',
    'alco',
    'active',
  ];

  for (const field of requiredFields) {
    const val = raw[field];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      return { ok: false, error: `Invalid or missing field: ${field}` };
    }
  }

  const age = raw.age as number;
  const gender = raw.gender as number;
  const height = raw.height as number;
  const weight = raw.weight as number;
  const ap_hi = raw.ap_hi as number;
  const ap_lo = raw.ap_lo as number;
  const cholesterol = raw.cholesterol as number;
  const gluc = raw.gluc as number;
  const smoke = raw.smoke as number;
  const alco = raw.alco as number;
  const active = raw.active as number;

  if (age < 18 || age > 100) return { ok: false, error: 'Age must be between 18 and 100 years.' };
  if (gender !== 1 && gender !== 2) return { ok: false, error: 'Gender must be 1 (Female) or 2 (Male).' };
  if (height < 100 || height > 230) return { ok: false, error: 'Height must be between 100 and 230 cm.' };
  if (weight < 30 || weight > 250) return { ok: false, error: 'Weight must be between 30 and 250 kg.' };
  if (ap_hi < 70 || ap_hi > 250) return { ok: false, error: 'Systolic BP must be between 70 and 250 mmHg.' };
  if (ap_lo < 40 || ap_lo > 150) return { ok: false, error: 'Diastolic BP must be between 40 and 150 mmHg.' };
  if (ap_hi <= ap_lo) {
    return { ok: false, error: 'Systolic blood pressure must be greater than diastolic blood pressure.' };
  }
  if (cholesterol !== 1 && cholesterol !== 2 && cholesterol !== 3) {
    return { ok: false, error: 'Cholesterol must be 1, 2, or 3.' };
  }
  if (gluc !== 1 && gluc !== 2 && gluc !== 3) {
    return { ok: false, error: 'Glucose must be 1, 2, or 3.' };
  }
  if (smoke !== 0 && smoke !== 1) return { ok: false, error: 'Smoking must be 0 or 1.' };
  if (alco !== 0 && alco !== 1) return { ok: false, error: 'Alcohol intake must be 0 or 1.' };
  if (active !== 0 && active !== 1) return { ok: false, error: 'Physical activity must be 0 or 1.' };

  return {
    ok: true,
    data: {
      age,
      gender,
      height,
      weight,
      ap_hi,
      ap_lo,
      cholesterol,
      gluc,
      smoke,
      alco,
      active,
    },
  };
}

function handleHistoryError(res: Response, err: unknown) {
  if (err instanceof DatabaseConfigError || err instanceof DatabaseConnectionError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  if (err && typeof err === 'object' && 'name' in err && err.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid prediction history payload.' });
  }
  console.error('[CardioPredict DB] Unexpected history error:', err instanceof Error ? err.message : err);
  return res.status(500).json({ error: 'Failed to process prediction history request.' });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    try {
      getModelMetrics();
      res.json({ status: 'ok' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Model initialization failed.';
      res.status(500).json({ status: 'error', error: message });
    }
  });

  app.get('/api/metrics', (_req, res) => {
    try {
      const metrics = getModelMetrics();
      res.json(metrics);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load model metrics.';
      res.status(500).json({ error: message });
    }
  });

  // Returns summary counts, cleaning breakdown, and feature distributions from the real Kaggle CSV.
  app.get('/api/dataset', (_req, res) => {
    try {
      const summary = getDatasetSummary();
      res.json(summary);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dataset summary.';
      res.status(500).json({ error: message });
    }
  });

  // Returns a paginated 10-row preview from the cleaned dataset (never all 70,000 rows at once).
  app.get('/api/dataset/preview', (req, res) => {
    const rawPage = Number(req.query.page);
    const rawPageSize = Number(req.query.pageSize);
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 50) : '';

    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
    const pageSize =
      Number.isFinite(rawPageSize) && rawPageSize > 0
        ? Math.min(25, Math.floor(rawPageSize))
        : 10;

    try {
      const preview = getDatasetPreview({ page, pageSize, search });
      res.json(preview);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dataset preview.';
      res.status(500).json({ error: message });
    }
  });

  // Computes (once) and caches Permutation Feature Importance on the held-out test dataset.
  app.get('/api/explainability', (_req, res) => {
    try {
      const importance = getFeatureImportance();
      res.json(importance);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to compute feature importance.';
      res.status(500).json({ error: message });
    }
  });

  // Runs ANN inference using strictly the 11 clinical/lifestyle features (never personName metadata).
  app.post('/api/predict', (req, res) => {
    const body = req.body as Partial<PatientInput>;
    const requiredFields: (keyof PatientInput)[] = [
      'age',
      'gender',
      'height',
      'weight',
      'ap_hi',
      'ap_lo',
      'cholesterol',
      'gluc',
      'smoke',
      'alco',
      'active',
    ];

    for (const field of requiredFields) {
      if (typeof body[field] !== 'number' || Number.isNaN(body[field])) {
        return res.status(400).json({ error: `Invalid or missing field: ${field}` });
      }
    }

    const input = body as PatientInput;
    if (input.ap_hi <= input.ap_lo) {
      return res.status(400).json({
        error: 'Systolic blood pressure must be greater than diastolic blood pressure.',
      });
    }

    try {
      const result = predictCardio(input);
      return res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Prediction failed due to model error.';
      return res.status(500).json({ error: message });
    }
  });

  // Explicitly saves a prediction record (with optional personName metadata) to MongoDB or fallback store.
  app.post('/api/history', async (req, res) => {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object.' });
    }

    const inputValidation = validatePatientInput(req.body.input);
    if (!inputValidation.ok) {
      return res.status(400).json({ error: inputValidation.error });
    }

    const predicted = req.body.predicted;
    const probability = req.body.probability;
    if (predicted !== 0 && predicted !== 1) {
      return res.status(400).json({ error: 'predicted must be 0 or 1.' });
    }
    if (typeof probability !== 'number' || !Number.isFinite(probability) || probability < 0 || probability > 1) {
      return res.status(400).json({ error: 'probability must be a finite number between 0 and 1.' });
    }

    let predictionTimestamp = new Date();
    if (typeof req.body.predictionTimestamp === 'string' && req.body.predictionTimestamp.trim()) {
      const parsed = new Date(req.body.predictionTimestamp);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'predictionTimestamp must be a valid ISO date string.' });
      }
      predictionTimestamp = parsed;
    }

    let personName: string | undefined;
    if (req.body.personName !== undefined && req.body.personName !== null) {
      if (typeof req.body.personName !== 'string') {
        return res.status(400).json({ error: 'personName must be a string.' });
      }
      const trimmedName = req.body.personName.trim();
      if (trimmedName.length > 80) {
        return res.status(400).json({ error: 'Person name must be 80 characters or fewer.' });
      }
      if (trimmedName.length > 0) {
        personName = trimmedName;
      }
    }

    const class1 = Math.min(1, Math.max(0, probability));
    const class0 = 1 - class1;
    const predictedProb = predicted === 1 ? class1 : class0;

    let recordsAfterCleaning: number | undefined;
    try {
      recordsAfterCleaning = getModelMetrics().records_after_cleaning;
    } catch {
      recordsAfterCleaning = undefined;
    }

    const recordPayload = {
      predictionId: crypto.randomUUID(),
      ...(personName !== undefined ? { personName } : {}),
      inputFeatures: inputValidation.data,
      predictedClass: predicted as 0 | 1,
      classProbabilities: {
        class0,
        class1,
        predicted: predictedProb,
      },
      predictionTimestamp,
      modelInfo: {
        modelType: 'ANN (MLPClassifier 32, 16 + StandardScaler)',
        threshold: 0.5,
        dataset: 'cardio_train_21a705d2.csv',
        targetColumn: 'cardio (0 / 1)',
        ...(recordsAfterCleaning !== undefined ? { recordsAfterCleaning } : {}),
      },
    };

    const saveInMemory = (): PredictionHistoryDTO => {
      const dto: PredictionHistoryDTO = {
        ...recordPayload,
        predictionTimestamp: predictionTimestamp.toISOString(),
        savedAt: new Date().toISOString(),
      };
      inMemoryHistory.unshift(dto);
      return dto;
    };

    if (!isMongoConfigured()) {
      warnMongoFallback('MONGODB_URI not set');
      return res.status(201).json({ item: saveInMemory() });
    }

    try {
      await connectToMongo();
      const created = await PredictionHistoryModel.create(recordPayload);

      return res.status(201).json({ item: toPredictionHistoryDTO(created.toObject()) });
    } catch (err) {
      if (isDatabaseOfflineError(err)) {
        warnMongoFallback(err);
        return res.status(201).json({ item: saveInMemory() });
      }
      return handleHistoryError(res, err);
    }
  });

  app.get('/api/history', async (req, res) => {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 50;
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';
    const searchLower = rawSearch.toLowerCase();

    const filterInMemory = () => {
      const matched = searchLower
        ? inMemoryHistory.filter((item) =>
            (item.personName ?? '').toLowerCase().includes(searchLower)
          )
        : inMemoryHistory;
      return matched.slice(0, limit);
    };

    if (!isMongoConfigured()) {
      warnMongoFallback('MONGODB_URI not set');
      return res.json({ items: filterInMemory() });
    }

    const mongoFilter = rawSearch
      ? {
          personName: {
            $regex: escapeRegex(rawSearch),
            $options: 'i',
          },
        }
      : {};

    try {
      await connectToMongo();
      const docs = await PredictionHistoryModel.find(mongoFilter)
        .sort({ predictionTimestamp: -1, createdAt: -1 })
        .limit(limit)
        .lean();

      return res.json({
        items: docs.map((doc) => toPredictionHistoryDTO(doc)),
      });
    } catch (err) {
      if (isDatabaseOfflineError(err)) {
        warnMongoFallback(err);
        return res.json({ items: filterInMemory() });
      }
      return handleHistoryError(res, err);
    }
  });

  app.get('/api/history/:id', async (req, res) => {
    const id = req.params.id;
    if (typeof id !== 'string' || !SAFE_PREDICTION_ID_RE.test(id)) {
      return res.status(400).json({ error: 'Invalid predictionId format.' });
    }

    const findInMemory = () => inMemoryHistory.find((item) => item.predictionId === id);

    if (!isMongoConfigured()) {
      const item = findInMemory();
      if (!item) {
        return res.status(404).json({ error: 'Saved prediction not found.' });
      }
      return res.json({ item });
    }

    try {
      await connectToMongo();
      const doc = await PredictionHistoryModel.findOne({ predictionId: id }).lean();
      if (!doc) {
        return res.status(404).json({ error: 'Saved prediction not found.' });
      }
      return res.json({ item: toPredictionHistoryDTO(doc) });
    } catch (err) {
      if (isDatabaseOfflineError(err)) {
        warnMongoFallback(err);
        const item = findInMemory();
        if (!item) {
          return res.status(404).json({ error: 'Saved prediction not found.' });
        }
        return res.json({ item });
      }
      return handleHistoryError(res, err);
    }
  });

  app.delete('/api/history/:id', async (req, res) => {
    const id = req.params.id;
    if (typeof id !== 'string' || !SAFE_PREDICTION_ID_RE.test(id)) {
      return res.status(400).json({ error: 'Invalid predictionId format.' });
    }

    const deleteInMemory = () => {
      const idx = inMemoryHistory.findIndex((item) => item.predictionId === id);
      if (idx === -1) return false;
      inMemoryHistory.splice(idx, 1);
      return true;
    };

    if (!isMongoConfigured()) {
      if (!deleteInMemory()) {
        return res.status(404).json({ error: 'Saved prediction not found.' });
      }
      return res.json({ deleted: true, predictionId: id });
    }

    try {
      await connectToMongo();
      const deleted = await PredictionHistoryModel.findOneAndDelete({ predictionId: id }).lean();
      if (!deleted) {
        return res.status(404).json({ error: 'Saved prediction not found.' });
      }
      return res.json({ deleted: true, predictionId: id });
    } catch (err) {
      if (isDatabaseOfflineError(err)) {
        warnMongoFallback(err);
        if (!deleteInMemory()) {
          return res.status(404).json({ error: 'Saved prediction not found.' });
        }
        return res.json({ deleted: true, predictionId: id });
      }
      return handleHistoryError(res, err);
    }
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (isDatabaseOfflineError(err)) {
        warnMongoFallback(err);
        if (req.method === 'GET') {
          return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
        }
        return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
      }
      return next(err);
    }
  );

  // In development, Vite serves React + client routes via middleware; in production, Express serves dist/.
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    try {
      // Initialize ANN model eagerly on startup
      getModelMetrics();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[CardioPredict ANN] Startup dataset/model error: ${message}`);
    }
    console.log(`CardioPredict server listening on http://0.0.0.0:${port}`);
  });
}

startServer();


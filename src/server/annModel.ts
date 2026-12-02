import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface PatientInput {
  age: number;
  gender: 1 | 2;
  height: number;
  weight: number;
  ap_hi: number;
  ap_lo: number;
  cholesterol: 1 | 2 | 3;
  gluc: 1 | 2 | 3;
  smoke: 0 | 1;
  alco: 0 | 1;
  active: 0 | 1;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
}

export interface PrPoint {
  recall: number;
  precision: number;
  threshold: number;
}

export interface ModelMetrics {
  records_after_cleaning: number;
  test_records: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  confusion_matrix: [[number, number], [number, number]];
  roc_curve: RocPoint[];
  pr_curve: PrPoint[];
}

export interface PredictionResult {
  probability: number;
  predicted: 0 | 1;
}

export interface FeatureImportanceItem {
  feature: keyof PatientInput;
  label: string;
  type: 'Numerical' | 'Categorical';
  rocAucDrop: number;
  rocAucStd: number;
  accuracyDrop: number;
  relativeSharePct: number;
}

export interface FeatureImportanceResponse {
  method: string;
  baseline_roc_auc: number;
  baseline_accuracy: number;
  test_records: number;
  repeats: number;
  seed: number;
  features: FeatureImportanceItem[];
}

export interface NumericFeatureStat {
  feature: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
}

export interface CategoricalBreakdownItem {
  code: number;
  label: string;
  count: number;
  percentage: number;
  cardioPositiveCount: number;
  cardioPositiveRate: number;
}

export interface CategoricalFeatureStat {
  feature: string;
  label: string;
  categories: CategoricalBreakdownItem[];
}

export interface DistributionBucket {
  label: string;
  total: number;
  class0: number;
  class1: number;
}

export interface DatasetSummaryResponse {
  datasetFile: string;
  delimiter: string;
  rawRows: number;
  cleanedRows: number;
  removedRows: number;
  cleaningReasons: CleaningBreakdown['reasons'];
  split: {
    trainRows: number;
    testRows: number;
    testRatio: number;
    stratified: boolean;
    seed: number;
  };
  targetDistribution: {
    class0Count: number;
    class1Count: number;
    class0Pct: number;
    class1Pct: number;
  };
  numericStats: NumericFeatureStat[];
  categoricalStats: CategoricalFeatureStat[];
  distributions: {
    ageGroups: DistributionBucket[];
    bloodPressureCategories: DistributionBucket[];
    cholesterol: DistributionBucket[];
    glucose: DistributionBucket[];
  };
}

interface DatasetRow {
  features: number[];
  label: 0 | 1;
}

// Deterministic PRNG (Mulberry32) so dataset splitting, weight initialization,
// and mini-batch shuffling produce repeatable results across server restarts.
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box-Muller transform: converts uniform [0,1) random numbers into a normal distribution
// for neural network weight initialization.
function normalSample(rng: () => number, mean: number, std: number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * std;
}

// Numerically stable Sigmoid activation for the output neuron (maps score to 0..1 probability).
function sigmoid(x: number): number {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

// ReLU activation used in both hidden layers (32 and 16 neurons).
function relu(x: number): number {
  return x > 0 ? x : 0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDefaultDatasetPath(): string {
  const relativeToModule = path.resolve(
    __dirname,
    '../../public/assets/aistudio/cardio_train_21a705d2.csv'
  );
  if (fs.existsSync(relativeToModule)) {
    return relativeToModule;
  }
  return path.resolve(process.cwd(), 'public/assets/aistudio/cardio_train_21a705d2.csv');
}

const DEFAULT_DATASET_PATH = resolveDefaultDatasetPath();

const REQUIRED_COLUMNS = [
  'id',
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
  'cardio',
] as const;

export interface CleaningBreakdown {
  rawRows: number;
  cleanedRows: number;
  removedRows: number;
  reasons: {
    malformedOrNonNumeric: number;
    invalidCategoryOrTarget: number;
    invalidAge: number;
    invalidHeightOrWeight: number;
    invalidBloodPressure: number;
  };
}

/**
 * Reads the semicolon-delimited Kaggle CSV, validates column schema and clinical ranges,
 * converts age from days to years, and removes noisy/impossible records.
 */
function loadAndCleanCardioDataset(csvPath = DEFAULT_DATASET_PATH): {
  rows: DatasetRow[];
  stats: CleaningBreakdown;
} {
  if (!fs.existsSync(csvPath)) {
    throw new Error(`Cardiovascular dataset CSV not found at path: ${csvPath}`);
  }

  let content: string;
  try {
    content = fs.readFileSync(csvPath, 'utf8');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read cardiovascular dataset CSV (${csvPath}): ${message}`);
  }

  const lines = content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    throw new Error(`Cardiovascular dataset CSV (${csvPath}) is empty or missing data rows.`);
  }

  const headers = lines[0].split(';').map((h) => h.trim());
  const colIndex: Record<string, number> = {};
  headers.forEach((header, idx) => {
    colIndex[header] = idx;
  });

  for (const col of REQUIRED_COLUMNS) {
    if (colIndex[col] === undefined) {
      throw new Error(
        `Cardiovascular dataset CSV (${csvPath}) is missing required column "${col}" (expected semicolon-delimited Kaggle schema).`
      );
    }
  }

  const rows: DatasetRow[] = [];
  const reasons = {
    malformedOrNonNumeric: 0,
    invalidCategoryOrTarget: 0,
    invalidAge: 0,
    invalidHeightOrWeight: 0,
    invalidBloodPressure: 0,
  };

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(';');
    if (parts.length !== headers.length) {
      reasons.malformedOrNonNumeric++;
      continue;
    }

    const idVal = Number(parts[colIndex.id]);
    const ageDays = Number(parts[colIndex.age]);
    const gender = Number(parts[colIndex.gender]);
    const height = Number(parts[colIndex.height]);
    const weight = Number(parts[colIndex.weight]);
    const ap_hi = Number(parts[colIndex.ap_hi]);
    const ap_lo = Number(parts[colIndex.ap_lo]);
    const cholesterol = Number(parts[colIndex.cholesterol]);
    const gluc = Number(parts[colIndex.gluc]);
    const smoke = Number(parts[colIndex.smoke]);
    const alco = Number(parts[colIndex.alco]);
    const active = Number(parts[colIndex.active]);
    const cardio = Number(parts[colIndex.cardio]);

    if (
      !Number.isFinite(idVal) ||
      !Number.isFinite(ageDays) ||
      !Number.isFinite(gender) ||
      !Number.isFinite(height) ||
      !Number.isFinite(weight) ||
      !Number.isFinite(ap_hi) ||
      !Number.isFinite(ap_lo) ||
      !Number.isFinite(cholesterol) ||
      !Number.isFinite(gluc) ||
      !Number.isFinite(smoke) ||
      !Number.isFinite(alco) ||
      !Number.isFinite(active) ||
      !Number.isFinite(cardio)
    ) {
      reasons.malformedOrNonNumeric++;
      continue;
    }

    if (
      (gender !== 1 && gender !== 2) ||
      (cholesterol !== 1 && cholesterol !== 2 && cholesterol !== 3) ||
      (gluc !== 1 && gluc !== 2 && gluc !== 3) ||
      (smoke !== 0 && smoke !== 1) ||
      (alco !== 0 && alco !== 1) ||
      (active !== 0 && active !== 1) ||
      (cardio !== 0 && cardio !== 1)
    ) {
      reasons.invalidCategoryOrTarget++;
      continue;
    }

    // Convert age from days to years for preprocessing & display alignment
    const age = Math.round(ageDays / 365.25);
    if (age < 18 || age > 100) {
      reasons.invalidAge++;
      continue;
    }

    if (height < 100 || height > 230 || weight < 30 || weight > 250) {
      reasons.invalidHeightOrWeight++;
      continue;
    }

    if (ap_hi < 70 || ap_hi > 250 || ap_lo < 40 || ap_lo > 150 || ap_hi <= ap_lo) {
      reasons.invalidBloodPressure++;
      continue;
    }

    // Explicitly exclude `id` and use the 11 clinical/lifestyle features in exact dataset order
    rows.push({
      features: [age, gender, height, weight, ap_hi, ap_lo, cholesterol, gluc, smoke, alco, active],
      label: cardio,
    });
  }

  const rawRows = lines.length - 1;
  const cleanedRows = rows.length;
  const removedRows = rawRows - cleanedRows;

  if (cleanedRows < 10) {
    throw new Error(
      `Cardiovascular dataset CSV (${csvPath}) yielded insufficient valid records after cleaning (${cleanedRows} of ${rawRows}).`
    );
  }

  return {
    rows,
    stats: {
      rawRows,
      cleanedRows,
      removedRows,
      reasons,
    },
  };
}

/**
 * Splits rows into 80% training and 20% held-out test sets while keeping the same
 * proportion of Class 0 and Class 1 records in both splits (stratified split).
 */
function stratifiedTrainTestSplit(rows: DatasetRow[], testRatio = 0.2, seed = 42) {
  const rng = createRng(seed);
  const class0 = rows.filter((r) => r.label === 0);
  const class1 = rows.filter((r) => r.label === 1);

  const shuffle = <T,>(arr: T[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const s0 = shuffle(class0);
  const s1 = shuffle(class1);

  const nTest0 = Math.round(s0.length * testRatio);
  const nTest1 = Math.round(s1.length * testRatio);

  const test = shuffle([...s0.slice(0, nTest0), ...s1.slice(0, nTest1)]);
  const train = shuffle([...s0.slice(nTest0), ...s1.slice(nTest1)]);

  return { train, test };
}

/**
 * Z-score feature scaler: transforms each feature to (value - mean) / std.
 * Fitted ONLY on the training split so test data never leaks into scaling statistics.
 */
class StandardScaler {
  private means: number[] = [];
  private stds: number[] = [];

  fit(X: number[][]): void {
    const n = X.length;
    const d = X[0].length;
    this.means = new Array(d).fill(0);
    this.stds = new Array(d).fill(0);

    for (const row of X) {
      for (let j = 0; j < d; j++) {
        this.means[j] += row[j];
      }
    }
    for (let j = 0; j < d; j++) {
      this.means[j] /= n;
    }

    for (const row of X) {
      for (let j = 0; j < d; j++) {
        const diff = row[j] - this.means[j];
        this.stds[j] += diff * diff;
      }
    }
    for (let j = 0; j < d; j++) {
      const s = Math.sqrt(this.stds[j] / n);
      this.stds[j] = s > 1e-8 ? s : 1;
    }
  }

  transform(X: number[][]): number[][] {
    return X.map((row) => row.map((val, j) => (val - this.means[j]) / this.stds[j]));
  }
}

interface DenseLayer {
  inDim: number;
  outDim: number;
  weights: Float64Array; // [inDim * outDim]
  biases: Float64Array;  // [outDim]
  mW: Float64Array;
  vW: Float64Array;
  mB: Float64Array;
  vB: Float64Array;
}

function createDenseLayer(inDim: number, outDim: number, rng: () => number, heScale = true): DenseLayer {
  const weights = new Float64Array(inDim * outDim);
  const scale = heScale ? Math.sqrt(2 / inDim) : Math.sqrt(1 / inDim);
  for (let i = 0; i < weights.length; i++) {
    weights[i] = normalSample(rng, 0, scale);
  }
  return {
    inDim,
    outDim,
    weights,
    biases: new Float64Array(outDim),
    mW: new Float64Array(inDim * outDim),
    vW: new Float64Array(inDim * outDim),
    mB: new Float64Array(outDim),
    vB: new Float64Array(outDim),
  };
}

// 3-layer Artificial Neural Network pipeline:
// StandardScaler -> Dense(11 -> 32, ReLU) -> Dense(32 -> 16, ReLU) -> Dense(16 -> 1, Sigmoid)
class CardioAnnPipeline {
  private scaler = new StandardScaler();
  private l1: DenseLayer;
  private l2: DenseLayer;
  private l3: DenseLayer;

  constructor(seed = 42) {
    const rng = createRng(seed);
    this.l1 = createDenseLayer(11, 32, rng, true);
    this.l2 = createDenseLayer(32, 16, rng, true);
    this.l3 = createDenseLayer(16, 1, rng, false);
  }

  private z1Buf = new Float64Array(32);
  private a1Buf = new Float64Array(32);
  private z2Buf = new Float64Array(16);
  private a2Buf = new Float64Array(16);

  // Computes forward pass for one scaled 11-feature sample and returns intermediate activations.
  private forwardSingle(x: number[]) {
    const z1 = this.z1Buf;
    const a1 = this.a1Buf;
    for (let j = 0; j < 32; j++) {
      let sum = this.l1.biases[j];
      for (let i = 0; i < 11; i++) {
        sum += x[i] * this.l1.weights[i * 32 + j];
      }
      z1[j] = sum;
      a1[j] = relu(sum);
    }

    const z2 = this.z2Buf;
    const a2 = this.a2Buf;
    for (let j = 0; j < 16; j++) {
      let sum = this.l2.biases[j];
      for (let i = 0; i < 32; i++) {
        sum += a1[i] * this.l2.weights[i * 16 + j];
      }
      z2[j] = sum;
      a2[j] = relu(sum);
    }

    let z3 = this.l3.biases[0];
    for (let i = 0; i < 16; i++) {
      z3 += a2[i] * this.l3.weights[i];
    }
    const yHat = sigmoid(z3);

    return { z1, a1, z2, a2, yHat };
  }

  // Trains the ANN using mini-batch Adam optimization (binary cross-entropy + L2 weight decay)
  // and stops early if validation loss stops improving for 10 consecutive epochs.
  fit(rawX: number[][], y: number[], maxIter = 250, seed = 42): void {
    this.scaler.fit(rawX);
    const X = this.scaler.transform(rawX);

    const rng = createRng(seed);
    const valCount = Math.max(1, Math.floor(X.length * 0.1));
    const trainEnd = X.length - valCount;
    const trainIdx = Array.from({ length: trainEnd }, (_, i) => i);

    const lr = 0.004;
    const beta1 = 0.9;
    const beta2 = 0.999;
    const eps = 1e-8;
    const alpha = 0.0005;
    const batchSize = 64;

    const gW1 = new Float64Array(this.l1.weights.length);
    const gB1 = new Float64Array(this.l1.biases.length);
    const gW2 = new Float64Array(this.l2.weights.length);
    const gB2 = new Float64Array(this.l2.biases.length);
    const gW3 = new Float64Array(this.l3.weights.length);
    const gB3 = new Float64Array(this.l3.biases.length);
    const dz2 = new Float64Array(16);
    const dz1 = new Float64Array(32);

    const applyAdam = (
      layer: DenseLayer,
      gW: Float64Array,
      gB: Float64Array,
      bs: number,
      bc1: number,
      bc2: number
    ) => {
      for (let i = 0; i < layer.weights.length; i++) {
        const grad = gW[i] / bs + alpha * layer.weights[i];
        layer.mW[i] = beta1 * layer.mW[i] + (1 - beta1) * grad;
        layer.vW[i] = beta2 * layer.vW[i] + (1 - beta2) * grad * grad;
        const mHat = layer.mW[i] / bc1;
        const vHat = layer.vW[i] / bc2;
        layer.weights[i] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
      }
      for (let i = 0; i < layer.biases.length; i++) {
        const grad = gB[i] / bs;
        layer.mB[i] = beta1 * layer.mB[i] + (1 - beta1) * grad;
        layer.vB[i] = beta2 * layer.vB[i] + (1 - beta2) * grad * grad;
        const mHat = layer.mB[i] / bc1;
        const vHat = layer.vB[i] / bc2;
        layer.biases[i] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
      }
    };

    let step = 0;
    let bestValLoss = Infinity;
    let noImproveCount = 0;

    for (let epoch = 0; epoch < maxIter; epoch++) {
      // Shuffle training indices
      for (let i = trainIdx.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [trainIdx[i], trainIdx[j]] = [trainIdx[j], trainIdx[i]];
      }

      for (let start = 0; start < trainIdx.length; start += batchSize) {
        const end = Math.min(start + batchSize, trainIdx.length);
        const bs = end - start;

        gW1.fill(0);
        gB1.fill(0);
        gW2.fill(0);
        gB2.fill(0);
        gW3.fill(0);
        gB3.fill(0);

        for (let b = start; b < end; b++) {
          const idx = trainIdx[b];
          const x = X[idx];
          const target = y[idx];
          const { z1, a1, z2, a2, yHat } = this.forwardSingle(x);

          // dL/dz3 for binary cross-entropy + sigmoid
          const dz3 = yHat - target;
          gB3[0] += dz3;
          for (let i = 0; i < 16; i++) {
            gW3[i] += a2[i] * dz3;
          }

          // Backprop to layer 2
          for (let i = 0; i < 16; i++) {
            dz2[i] = z2[i] > 0 ? dz3 * this.l3.weights[i] : 0;
            gB2[i] += dz2[i];
          }
          for (let i = 0; i < 32; i++) {
            const a1i = a1[i];
            const base = i * 16;
            for (let j = 0; j < 16; j++) {
              gW2[base + j] += a1i * dz2[j];
            }
          }

          // Backprop to layer 1
          for (let i = 0; i < 32; i++) {
            if (z1[i] > 0) {
              let sum = 0;
              const base = i * 16;
              for (let j = 0; j < 16; j++) {
                sum += dz2[j] * this.l2.weights[base + j];
              }
              dz1[i] = sum;
            } else {
              dz1[i] = 0;
            }
            gB1[i] += dz1[i];
          }
          for (let i = 0; i < 11; i++) {
            const xi = x[i];
            const base = i * 32;
            for (let j = 0; j < 32; j++) {
              gW1[base + j] += xi * dz1[j];
            }
          }
        }

        step += 1;
        const bc1 = 1 - Math.pow(beta1, step);
        const bc2 = 1 - Math.pow(beta2, step);

        applyAdam(this.l1, gW1, gB1, bs, bc1, bc2);
        applyAdam(this.l2, gW2, gB2, bs, bc1, bc2);
        applyAdam(this.l3, gW3, gB3, bs, bc1, bc2);
      }

      // Early stopping check on validation split
      let valLoss = 0;
      for (let i = trainEnd; i < X.length; i++) {
        const p = clamp(this.forwardSingle(X[i]).yHat, 1e-7, 1 - 1e-7);
        const target = y[i];
        valLoss += -(target * Math.log(p) + (1 - target) * Math.log(1 - p));
      }
      valLoss /= valCount;

      if (valLoss < bestValLoss - 1e-4) {
        bestValLoss = valLoss;
        noImproveCount = 0;
      } else {
        noImproveCount += 1;
        if (noImproveCount >= 10) {
          break;
        }
      }
    }
  }

  predictProba(rawX: number[][]): number[] {
    const X = this.scaler.transform(rawX);
    return X.map((row) => this.forwardSingle(row).yHat);
  }
}

// Computes ROC-AUC by sorting predictions descending and integrating TPR vs FPR with the trapezoidal rule.
function computeRocAuc(yTrue: number[], yScores: number[]): number {
  const pairs = yTrue.map((y, idx) => ({ y, score: yScores[idx] })).sort((a, b) => b.score - a.score);
  const positives = yTrue.filter((y) => y === 1).length;
  const negatives = yTrue.length - positives;
  if (positives === 0 || negatives === 0) return 0.5;

  let tp = 0;
  let fp = 0;
  let prevTp = 0;
  let prevFp = 0;
  let auc = 0;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp += 1;
    else fp += 1;

    const isLastOrChanged = i === pairs.length - 1 || pairs[i + 1].score !== pairs[i].score;
    if (isLastOrChanged) {
      const tprPrev = prevTp / positives;
      const fprPrev = prevFp / negatives;
      const tprCurr = tp / positives;
      const fprCurr = fp / negatives;
      auc += ((fprCurr - fprPrev) * (tprCurr + tprPrev)) / 2;
      prevTp = tp;
      prevFp = fp;
    }
  }

  return auc;
}

function computeRocCurve(yTrue: number[], yScores: number[]): RocPoint[] {
  const pairs = yTrue.map((y, idx) => ({ y, score: yScores[idx] })).sort((a, b) => b.score - a.score);
  const positives = yTrue.filter((y) => y === 1).length;
  const negatives = yTrue.length - positives;
  if (positives === 0 || negatives === 0) {
    return [
      { fpr: 0, tpr: 0, threshold: 1 },
      { fpr: 1, tpr: 1, threshold: 0 },
    ];
  }

  const points: RocPoint[] = [{ fpr: 0, tpr: 0, threshold: 1 }];
  let tp = 0;
  let fp = 0;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp += 1;
    else fp += 1;

    const isLastOrChanged = i === pairs.length - 1 || pairs[i + 1].score !== pairs[i].score;
    if (isLastOrChanged) {
      points.push({
        fpr: fp / negatives,
        tpr: tp / positives,
        threshold: pairs[i].score,
      });
    }
  }

  return points;
}

function computePrCurve(yTrue: number[], yScores: number[]): PrPoint[] {
  const pairs = yTrue.map((y, idx) => ({ y, score: yScores[idx] })).sort((a, b) => b.score - a.score);
  const positives = yTrue.filter((y) => y === 1).length;
  if (positives === 0) {
    return [
      { recall: 0, precision: 1, threshold: 1 },
      { recall: 1, precision: 0, threshold: 0 },
    ];
  }

  const points: PrPoint[] = [{ recall: 0, precision: 1, threshold: 1 }];
  let tp = 0;
  let fp = 0;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp += 1;
    else fp += 1;

    const isLastOrChanged = i === pairs.length - 1 || pairs[i + 1].score !== pairs[i].score;
    if (isLastOrChanged) {
      points.push({
        recall: tp / positives,
        precision: tp + fp > 0 ? tp / (tp + fp) : 1,
        threshold: pairs[i].score,
      });
    }
  }

  return points;
}

function downsampleCurve<T>(
  points: T[],
  maxPoints: number,
  getX: (p: T) => number,
  getY: (p: T) => number
): T[] {
  if (points.length <= maxPoints || maxPoints < 2) {
    return points;
  }

  const cumDist = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    const dx = getX(points[i]) - getX(points[i - 1]);
    const dy = getY(points[i]) - getY(points[i - 1]);
    cumDist[i] = cumDist[i - 1] + Math.hypot(dx, dy);
  }

  const totalDist = cumDist[points.length - 1];
  if (totalDist <= 1e-12) {
    const step = (points.length - 1) / (maxPoints - 1);
    const sampled: T[] = [];
    for (let k = 0; k < maxPoints; k++) {
      sampled.push(points[Math.round(k * step)]);
    }
    return sampled;
  }

  const selectedIndices: number[] = [0];
  let cursor = 1;
  const lastIdx = points.length - 1;

  for (let k = 1; k < maxPoints - 1; k++) {
    const targetDist = (k / (maxPoints - 1)) * totalDist;
    while (cursor < lastIdx - 1 && cumDist[cursor] < targetDist) {
      cursor++;
    }
    const prevIdx = selectedIndices[selectedIndices.length - 1];
    if (cursor > prevIdx && cursor < lastIdx) {
      selectedIndices.push(cursor);
    }
  }

  selectedIndices.push(lastIdx);
  return selectedIndices.map((idx) => points[idx]);
}

// Evaluates the trained pipeline on the 20% held-out test split at classification threshold 0.50.
function evaluateModel(pipeline: CardioAnnPipeline, testRows: DatasetRow[], totalRecords: number): ModelMetrics {
  const X_test = testRows.map((r) => r.features);
  const y_test = testRows.map((r) => r.label);
  const probs = pipeline.predictProba(X_test);
  const preds = probs.map((p) => (p >= 0.5 ? 1 : 0));

  let tn = 0;
  let fp = 0;
  let fn = 0;
  let tp = 0;

  for (let i = 0; i < y_test.length; i++) {
    if (y_test[i] === 0 && preds[i] === 0) tn++;
    else if (y_test[i] === 0 && preds[i] === 1) fp++;
    else if (y_test[i] === 1 && preds[i] === 0) fn++;
    else if (y_test[i] === 1 && preds[i] === 1) tp++;
  }

  const accuracy = (tp + tn) / y_test.length;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const roc_auc = computeRocAuc(y_test, probs);
  const roc_curve = downsampleCurve(
    computeRocCurve(y_test, probs),
    250,
    (p) => p.fpr,
    (p) => p.tpr
  );
  const pr_curve = downsampleCurve(
    computePrCurve(y_test, probs),
    250,
    (p) => p.recall,
    (p) => p.precision
  );

  return {
    records_after_cleaning: totalRecords,
    test_records: y_test.length,
    accuracy,
    precision,
    recall,
    f1,
    roc_auc,
    confusion_matrix: [
      [tn, fp],
      [fn, tp],
    ],
    roc_curve,
    pr_curve,
  };
}

let cachedPipeline: CardioAnnPipeline | null = null;
let cachedMetrics: ModelMetrics | null = null;
let cachedCleaningStats: CleaningBreakdown | null = null;
let cachedDatasetRows: DatasetRow[] | null = null;
let cachedTrainCount = 0;
let cachedTestRows: DatasetRow[] | null = null;
let cachedFeatureImportance: FeatureImportanceResponse | null = null;
let cachedDatasetSummary: DatasetSummaryResponse | null = null;
let cachedInitError: Error | null = null;

// Lazily trains and caches the ANN model once per server process so predictions are fast.
function ensureModelReady(): {
  pipeline: CardioAnnPipeline;
  metrics: ModelMetrics;
  stats: CleaningBreakdown;
  dataset: DatasetRow[];
  trainCount: number;
  testRows: DatasetRow[];
} {
  if (cachedInitError) {
    throw cachedInitError;
  }

  if (
    !cachedPipeline ||
    !cachedMetrics ||
    !cachedCleaningStats ||
    !cachedDatasetRows ||
    !cachedTestRows
  ) {
    try {
      const { rows: dataset, stats } = loadAndCleanCardioDataset();
      const { train, test } = stratifiedTrainTestSplit(dataset, 0.2, 42);
      const pipeline = new CardioAnnPipeline(42);
      pipeline.fit(
        train.map((r) => r.features),
        train.map((r) => r.label),
        250,
        42
      );
      const metrics = evaluateModel(pipeline, test, dataset.length);
      cachedPipeline = pipeline;
      cachedMetrics = metrics;
      cachedCleaningStats = stats;
      cachedDatasetRows = dataset;
      cachedTrainCount = train.length;
      cachedTestRows = test;

      console.log(
        `[CardioPredict ANN] Loaded ${stats.rawRows} rows, removed ${stats.removedRows} invalid rows (malformed=${stats.reasons.malformedOrNonNumeric}, invalidCategory=${stats.reasons.invalidCategoryOrTarget}, invalidAge=${stats.reasons.invalidAge}, invalidHeightOrWeight=${stats.reasons.invalidHeightOrWeight}, invalidBP=${stats.reasons.invalidBloodPressure}), kept ${stats.cleanedRows} rows (train=${train.length}, test=${test.length}). Test accuracy=${metrics.accuracy.toFixed(4)}, ROC-AUC=${metrics.roc_auc.toFixed(4)}`
      );
    } catch (err) {
      const error =
        err instanceof Error
          ? err
          : new Error(`Failed to initialize CardioPredict ANN model: ${String(err)}`);
      cachedInitError = error;
      throw error;
    }
  }
  return {
    pipeline: cachedPipeline,
    metrics: cachedMetrics,
    stats: cachedCleaningStats,
    dataset: cachedDatasetRows,
    trainCount: cachedTrainCount,
    testRows: cachedTestRows,
  };
}

export function getModelMetrics(): ModelMetrics {
  return ensureModelReady().metrics;
}

export function predictCardio(input: PatientInput): PredictionResult {
  const { pipeline } = ensureModelReady();
  const sample = [
    [
      input.age,
      input.gender,
      input.height,
      input.weight,
      input.ap_hi,
      input.ap_lo,
      input.cholesterol,
      input.gluc,
      input.smoke,
      input.alco,
      input.active,
    ],
  ];
  const probability = pipeline.predictProba(sample)[0];
  const predicted: 0 | 1 = probability >= 0.5 ? 1 : 0;
  return { probability, predicted };
}

const FEATURE_META: Array<{
  index: number;
  feature: keyof PatientInput;
  label: string;
  type: 'Numerical' | 'Categorical';
}> = [
  { index: 0, feature: 'age', label: 'Age (years)', type: 'Numerical' },
  { index: 1, feature: 'gender', label: 'Gender', type: 'Categorical' },
  { index: 2, feature: 'height', label: 'Height (cm)', type: 'Numerical' },
  { index: 3, feature: 'weight', label: 'Weight (kg)', type: 'Numerical' },
  { index: 4, feature: 'ap_hi', label: 'Systolic BP (mmHg)', type: 'Numerical' },
  { index: 5, feature: 'ap_lo', label: 'Diastolic BP (mmHg)', type: 'Numerical' },
  { index: 6, feature: 'cholesterol', label: 'Cholesterol', type: 'Categorical' },
  { index: 7, feature: 'gluc', label: 'Glucose', type: 'Categorical' },
  { index: 8, feature: 'smoke', label: 'Smoking', type: 'Categorical' },
  { index: 9, feature: 'alco', label: 'Alcohol Intake', type: 'Categorical' },
  { index: 10, feature: 'active', label: 'Physical Activity', type: 'Categorical' },
];

/**
 * Permutation Feature Importance on the 20% held-out test split (never training data).
 * For each of the 11 features, shuffles that column 5 times and measures how much
 * test ROC-AUC and accuracy drop. Cached once computed to avoid repeating work.
 */
export function getFeatureImportance(): FeatureImportanceResponse {
  if (cachedFeatureImportance) {
    return cachedFeatureImportance;
  }

  const { pipeline, metrics, testRows } = ensureModelReady();
  const n = testRows.length;
  const X_test = testRows.map((r) => [...r.features]);
  const y_test = testRows.map((r) => r.label);

  const baselineRocAuc = metrics.roc_auc;
  const baselineAccuracy = metrics.accuracy;
  const repeats = 5;
  const seed = 42;
  const rng = createRng(seed);

  const computeAccuracy = (probs: number[]) => {
    let correct = 0;
    for (let i = 0; i < n; i++) {
      const pred = probs[i] >= 0.5 ? 1 : 0;
      if (pred === y_test[i]) correct++;
    }
    return correct / n;
  };

  const permIdx = Array.from({ length: n }, (_, i) => i);
  const rawItems: Array<{
    feature: keyof PatientInput;
    label: string;
    type: 'Numerical' | 'Categorical';
    rocAucDrop: number;
    rocAucStd: number;
    accuracyDrop: number;
  }> = [];

  for (const meta of FEATURE_META) {
    const col = meta.index;
    const originalCol = X_test.map((row) => row[col]);
    const aucDrops: number[] = [];
    const accDrops: number[] = [];

    for (let rep = 0; rep < repeats; rep++) {
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [permIdx[i], permIdx[j]] = [permIdx[j], permIdx[i]];
      }
      for (let i = 0; i < n; i++) {
        X_test[i][col] = originalCol[permIdx[i]];
      }

      const probs = pipeline.predictProba(X_test);
      const permAuc = computeRocAuc(y_test, probs);
      const permAcc = computeAccuracy(probs);

      aucDrops.push(baselineRocAuc - permAuc);
      accDrops.push(baselineAccuracy - permAcc);
    }

    // Restore original column before testing next feature
    for (let i = 0; i < n; i++) {
      X_test[i][col] = originalCol[i];
    }

    const meanAucDrop = aucDrops.reduce((s, v) => s + v, 0) / repeats;
    const varAucDrop =
      aucDrops.reduce((s, v) => s + (v - meanAucDrop) * (v - meanAucDrop), 0) / repeats;
    const stdAucDrop = Math.sqrt(varAucDrop);
    const meanAccDrop = accDrops.reduce((s, v) => s + v, 0) / repeats;

    rawItems.push({
      feature: meta.feature,
      label: meta.label,
      type: meta.type,
      rocAucDrop: meanAucDrop,
      rocAucStd: stdAucDrop,
      accuracyDrop: meanAccDrop,
    });
  }

  rawItems.sort((a, b) => b.rocAucDrop - a.rocAucDrop);

  const positiveSum = rawItems.reduce((sum, item) => sum + Math.max(0, item.rocAucDrop), 0);
  const features: FeatureImportanceItem[] = rawItems.map((item) => ({
    ...item,
    relativeSharePct:
      positiveSum > 0 ? (Math.max(0, item.rocAucDrop) / positiveSum) * 100 : 0,
  }));

  cachedFeatureImportance = {
    method: 'Permutation Importance (ROC-AUC drop on held-out test split)',
    baseline_roc_auc: baselineRocAuc,
    baseline_accuracy: baselineAccuracy,
    test_records: n,
    repeats,
    seed,
    features,
  };

  return cachedFeatureImportance;
}

function computeNumericStat(
  values: number[],
  feature: string,
  label: string,
  unit: string
): NumericFeatureStat {
  const n = values.length;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  const mean = sum / n;
  let sqDiffSum = 0;
  for (const v of values) {
    const d = v - mean;
    sqDiffSum += d * d;
  }
  const std = Math.sqrt(sqDiffSum / n);

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  return { feature, label, unit, min, max, mean, median, std };
}

function computeCategoricalStat(
  dataset: DatasetRow[],
  colIndex: number,
  feature: string,
  label: string,
  codeLabels: Array<{ code: number; label: string }>
): CategoricalFeatureStat {
  const total = dataset.length;
  const counts = new Map<number, { count: number; pos: number }>();
  for (const c of codeLabels) {
    counts.set(c.code, { count: 0, pos: 0 });
  }
  for (const row of dataset) {
    const code = row.features[colIndex];
    const bucket = counts.get(code);
    if (bucket) {
      bucket.count++;
      if (row.label === 1) bucket.pos++;
    }
  }
  return {
    feature,
    label,
    categories: codeLabels.map((c) => {
      const b = counts.get(c.code) ?? { count: 0, pos: 0 };
      return {
        code: c.code,
        label: c.label,
        count: b.count,
        percentage: total > 0 ? (b.count / total) * 100 : 0,
        cardioPositiveCount: b.pos,
        cardioPositiveRate: b.count > 0 ? (b.pos / b.count) * 100 : 0,
      };
    }),
  };
}

export function getDatasetSummary(): DatasetSummaryResponse {
  if (cachedDatasetSummary) {
    return cachedDatasetSummary;
  }

  const { stats, dataset, trainCount, testRows } = ensureModelReady();
  const total = dataset.length;
  let class0Count = 0;
  let class1Count = 0;

  const ageBuckets: DistributionBucket[] = [
    { label: '29–39 yrs', total: 0, class0: 0, class1: 0 },
    { label: '40–49 yrs', total: 0, class0: 0, class1: 0 },
    { label: '50–59 yrs', total: 0, class0: 0, class1: 0 },
    { label: '60+ yrs', total: 0, class0: 0, class1: 0 },
  ];

  const bpBuckets: DistributionBucket[] = [
    { label: 'Normal (<120/<80)', total: 0, class0: 0, class1: 0 },
    { label: 'Elevated (120–129/<80)', total: 0, class0: 0, class1: 0 },
    { label: 'High Stage 1 (130–139 or 80–89)', total: 0, class0: 0, class1: 0 },
    { label: 'High Stage 2 (≥140 or ≥90)', total: 0, class0: 0, class1: 0 },
  ];

  const cholBuckets: DistributionBucket[] = [
    { label: 'Normal (1)', total: 0, class0: 0, class1: 0 },
    { label: 'Above normal (2)', total: 0, class0: 0, class1: 0 },
    { label: 'Well above normal (3)', total: 0, class0: 0, class1: 0 },
  ];

  const glucBuckets: DistributionBucket[] = [
    { label: 'Normal (1)', total: 0, class0: 0, class1: 0 },
    { label: 'Above normal (2)', total: 0, class0: 0, class1: 0 },
    { label: 'Well above normal (3)', total: 0, class0: 0, class1: 0 },
  ];

  const ages: number[] = [];
  const heights: number[] = [];
  const weights: number[] = [];
  const apHis: number[] = [];
  const apLos: number[] = [];

  for (const row of dataset) {
    const [age, , height, weight, ap_hi, ap_lo, chol, gluc] = row.features;
    const isPos = row.label === 1;
    if (isPos) class1Count++;
    else class0Count++;

    ages.push(age);
    heights.push(height);
    weights.push(weight);
    apHis.push(ap_hi);
    apLos.push(ap_lo);

    const ageIdx = age < 40 ? 0 : age < 50 ? 1 : age < 60 ? 2 : 3;
    ageBuckets[ageIdx].total++;
    if (isPos) ageBuckets[ageIdx].class1++;
    else ageBuckets[ageIdx].class0++;

    let bpIdx = 0;
    if (ap_hi >= 140 || ap_lo >= 90) bpIdx = 3;
    else if (ap_hi >= 130 || ap_lo >= 80) bpIdx = 2;
    else if (ap_hi >= 120 && ap_lo < 80) bpIdx = 1;
    bpBuckets[bpIdx].total++;
    if (isPos) bpBuckets[bpIdx].class1++;
    else bpBuckets[bpIdx].class0++;

    const cholIdx = chol - 1;
    if (cholBuckets[cholIdx]) {
      cholBuckets[cholIdx].total++;
      if (isPos) cholBuckets[cholIdx].class1++;
      else cholBuckets[cholIdx].class0++;
    }

    const glucIdx = gluc - 1;
    if (glucBuckets[glucIdx]) {
      glucBuckets[glucIdx].total++;
      if (isPos) glucBuckets[glucIdx].class1++;
      else glucBuckets[glucIdx].class0++;
    }
  }

  cachedDatasetSummary = {
    datasetFile: 'public/assets/aistudio/cardio_train_21a705d2.csv',
    delimiter: ';',
    rawRows: stats.rawRows,
    cleanedRows: stats.cleanedRows,
    removedRows: stats.removedRows,
    cleaningReasons: stats.reasons,
    split: {
      trainRows: trainCount,
      testRows: testRows.length,
      testRatio: 0.2,
      stratified: true,
      seed: 42,
    },
    targetDistribution: {
      class0Count,
      class1Count,
      class0Pct: total > 0 ? (class0Count / total) * 100 : 0,
      class1Pct: total > 0 ? (class1Count / total) * 100 : 0,
    },
    numericStats: [
      computeNumericStat(ages, 'age', 'Age', 'years'),
      computeNumericStat(heights, 'height', 'Height', 'cm'),
      computeNumericStat(weights, 'weight', 'Weight', 'kg'),
      computeNumericStat(apHis, 'ap_hi', 'Systolic Blood Pressure', 'mmHg'),
      computeNumericStat(apLos, 'ap_lo', 'Diastolic Blood Pressure', 'mmHg'),
    ],
    categoricalStats: [
      computeCategoricalStat(dataset, 1, 'gender', 'Gender', [
        { code: 1, label: 'Female' },
        { code: 2, label: 'Male' },
      ]),
      computeCategoricalStat(dataset, 6, 'cholesterol', 'Cholesterol', [
        { code: 1, label: 'Normal' },
        { code: 2, label: 'Above normal' },
        { code: 3, label: 'Well above normal' },
      ]),
      computeCategoricalStat(dataset, 7, 'gluc', 'Glucose', [
        { code: 1, label: 'Normal' },
        { code: 2, label: 'Above normal' },
        { code: 3, label: 'Well above normal' },
      ]),
      computeCategoricalStat(dataset, 8, 'smoke', 'Smoking', [
        { code: 0, label: 'No' },
        { code: 1, label: 'Yes' },
      ]),
      computeCategoricalStat(dataset, 9, 'alco', 'Alcohol Intake', [
        { code: 0, label: 'No' },
        { code: 1, label: 'Yes' },
      ]),
      computeCategoricalStat(dataset, 10, 'active', 'Physical Activity', [
        { code: 1, label: 'Yes' },
        { code: 0, label: 'No' },
      ]),
    ],
    distributions: {
      ageGroups: ageBuckets,
      bloodPressureCategories: bpBuckets,
      cholesterol: cholBuckets,
      glucose: glucBuckets,
    },
  };

  return cachedDatasetSummary;
}

export interface DatasetPreviewRow {
  rowNumber: number;
  age: number;
  gender: number;
  height: number;
  weight: number;
  ap_hi: number;
  ap_lo: number;
  cholesterol: number;
  gluc: number;
  smoke: number;
  alco: number;
  active: number;
  cardio: 0 | 1;
}

export interface DatasetPreviewResponse {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  rows: DatasetPreviewRow[];
}

// Converts one internal DatasetRow into a named row object for the preview table.
function toPreviewRow(row: DatasetRow, rowNumber: number): DatasetPreviewRow {
  const [age, gender, height, weight, ap_hi, ap_lo, cholesterol, gluc, smoke, alco, active] =
    row.features;

  return {
    rowNumber,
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
    cardio: row.label,
  };
}

// Returns a small paginated slice (default 10 rows) from the actual cleaned dataset.
export function getDatasetPreview(options: {
  page?: number;
  pageSize?: number;
  search?: string;
}): DatasetPreviewResponse {
  const { dataset } = ensureModelReady();

  const rawPageSize = options.pageSize ?? 10;
  const pageSize = Math.min(25, Math.max(1, Math.floor(rawPageSize)));
  const search = (options.search ?? '').trim().toLowerCase();

  let matchedRows: DatasetPreviewRow[] = [];

  if (!search) {
    // Fast path: slice only the requested page when no search filter is active.
    const totalRecords = dataset.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const page = Math.min(totalPages, Math.max(1, Math.floor(options.page ?? 1)));
    const startIndex = (page - 1) * pageSize;
    const endIndex = Math.min(totalRecords, startIndex + pageSize);

    for (let i = startIndex; i < endIndex; i++) {
      matchedRows.push(toPreviewRow(dataset[i], i + 1));
    }

    return {
      page,
      pageSize,
      totalRecords,
      totalPages,
      rows: matchedRows,
    };
  }

  // Filter rows in simple, readable fashion when a search query is entered.
  const allMatches: DatasetPreviewRow[] = [];
  for (let i = 0; i < dataset.length; i++) {
    const preview = toPreviewRow(dataset[i], i + 1);
    const genderText = preview.gender === 1 ? 'female' : 'male';
    const cardioText = preview.cardio === 1 ? 'disease present' : 'no disease';

    const matches =
      String(preview.rowNumber).includes(search) ||
      String(preview.age).includes(search) ||
      String(preview.ap_hi).includes(search) ||
      String(preview.ap_lo).includes(search) ||
      String(preview.weight).includes(search) ||
      String(preview.height).includes(search) ||
      `${preview.ap_hi}/${preview.ap_lo}`.includes(search) ||
      genderText.includes(search) ||
      cardioText.includes(search);

    if (matches) {
      allMatches.push(preview);
    }
  }

  const totalRecords = allMatches.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const page = Math.min(totalPages, Math.max(1, Math.floor(options.page ?? 1)));
  const startIndex = (page - 1) * pageSize;
  matchedRows = allMatches.slice(startIndex, startIndex + pageSize);

  return {
    page,
    pageSize,
    totalRecords,
    totalPages,
    rows: matchedRows,
  };
}


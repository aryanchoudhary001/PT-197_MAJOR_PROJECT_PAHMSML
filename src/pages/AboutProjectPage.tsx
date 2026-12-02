import { useEffect, useState } from 'react';
import type { EvaluationMetricsData } from './EvaluationPage';

interface DatasetOverviewData {
  datasetFile: string;
  rawRows: number;
  cleanedRows: number;
  removedRows: number;
  cleaningReasons: {
    malformedOrNonNumeric: number;
    invalidCategoryOrTarget: number;
    invalidAge: number;
    invalidHeightOrWeight: number;
    invalidBloodPressure: number;
  };
  split: {
    trainRows: number;
    testRows: number;
  };
  numericStats: Array<{ feature: string }>;
  categoricalStats: Array<{ feature: string }>;
}

interface AboutProjectPageProps {
  metrics: EvaluationMetricsData | null;
  metricsLoading: boolean;
  metricsError: string | null;
  onNavigate: (path: string) => void;
}

const PROJECT_OBJECTIVES = [
  'Study important cardiovascular health factors.',
  'Prepare and clean the dataset.',
  'Build and train an ANN model.',
  'Evaluate the model using suitable performance measures.',
  'Develop a web application for prediction.',
  'Display prediction results in an understandable way.',
];

const TECH_STACK = [
  {
    name: 'React & TypeScript',
    role: 'Frontend UI and strongly typed components (React 19 + TypeScript)',
  },
  {
    name: 'HTML & Tailwind CSS',
    role: 'Page structure and responsive styling (Tailwind CSS v4 + Vite 8)',
  },
  {
    name: 'Node.js & Express.js',
    role: 'Backend REST API server and static/Vite middleware hosting (Express 5)',
  },
  {
    name: 'Machine Learning / ANN (TypeScript)',
    role: 'Custom StandardScaler + 3-layer MLP (11 → 32 → 16 → 1) trained with Adam and early stopping',
  },
  {
    name: 'MongoDB & Mongoose',
    role: 'Stores explicitly saved prediction history records and optional personName metadata',
  },
];

const WORKFLOW_STEPS = [
  {
    title: '1. Dataset',
    detail: 'Reads the Kaggle CSV file (cardio_train_21a705d2.csv).',
  },
  {
    title: '2. Data Cleaning',
    detail: 'Removes invalid blood pressure, height, weight, and age rows; converts age to years.',
  },
  {
    title: '3. Data Preparation',
    detail: 'Splits 80% train / 20% test and scales inputs using StandardScaler.',
  },
  {
    title: '4. ANN Model',
    detail: 'Passes 11 scaled inputs through 32 and 16 ReLU hidden neurons to a Sigmoid output.',
  },
  {
    title: '5. Prediction',
    detail: 'Outputs Class 1 probability (threshold 0.50 decides Class 0 or Class 1).',
  },
  {
    title: '6. Result Display',
    detail: 'Shows Prediction Insights and optionally saves records to Prediction History.',
  },
];

const PROJECT_FEATURES = [
  {
    name: 'Cardiovascular Disease Prediction',
    path: '/predict',
    description: 'Predicts Class 0 or Class 1 from 11 clinical and lifestyle parameters with optional Person Name metadata.',
  },
  {
    name: 'Prediction Insights',
    path: '/predict',
    description: 'Explains the predicted dataset label, probability bar, technical details, and exact 11-feature input vector.',
  },
  {
    name: 'Model Evaluation',
    path: '/evaluation',
    description: 'Displays held-out test metrics, confusion matrix, ROC curve, and Precision-Recall curve.',
  },
  {
    name: 'Dataset Explorer',
    path: '/dataset',
    description: 'Inspects dataset counts, feature meanings, cleaning summary, distribution charts, and 10-row preview.',
  },
  {
    name: 'Explainable AI',
    path: '/explainability',
    description: 'Shows Permutation Feature Importance on held-out test records and explains saved predictions.',
  },
  {
    name: 'Prediction History',
    path: '/history',
    description: 'Lists saved records with search by person name, full detail modal, refresh, and delete.',
  },
  {
    name: 'MongoDB-Based Prediction Storage',
    path: '/history',
    description: 'Persists explicitly saved records in MongoDB Atlas via Mongoose (with in-memory fallback when offline).',
  },
];

const PROJECT_LIMITATIONS = [
  'The model depends on the dataset used for training.',
  'Predictions may not always be correct.',
  'Feature importance does not prove medical causation.',
  'The project is created for academic learning and demonstration.',
  'It should not be used as a replacement for professional medical advice.',
];

export function AboutProjectPage({
  metrics,
  metricsLoading,
  metricsError,
  onNavigate,
}: AboutProjectPageProps) {
  const [datasetInfo, setDatasetInfo] = useState<DatasetOverviewData | null>(null);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  // Load real dataset summary counts from /api/dataset (no hardcoded dataset values).
  useEffect(() => {
    let cancelled = false;
    setDatasetLoading(true);
    setDatasetError(null);

    fetch('/api/dataset')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load dataset overview.');
        }
        return (await res.json()) as DatasetOverviewData;
      })
      .then((data) => {
        if (!cancelled) {
          setDatasetInfo(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDatasetError('Unable to load dataset information from backend.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDatasetLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const inputFeatureCount = datasetInfo
    ? datasetInfo.numericStats.length + datasetInfo.categoricalStats.length
    : 11;

  return (
    <div className="space-y-8">
      {/* 1. Project Introduction */}
      <section
        aria-labelledby="project-intro-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
          Major Project · Code PT-197
        </p>
        <h2 id="project-intro-heading" className="mt-1 text-xl font-bold text-[#0F172A]">
          CardioPredict — Predictive Analytic Health Monitoring Using Machine Learning
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          CardioPredict is an academic web application that uses an Artificial Neural Network (ANN) to predict the possibility of cardiovascular disease from 11 health and lifestyle parameters. It helps users and evaluators explore dataset preprocessing, model performance, feature influence, and saved prediction records in one place. It is a machine learning demonstration and does not provide a medical diagnosis.
        </p>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-xs font-medium uppercase text-slate-500">Project Name</dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">CardioPredict</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-xs font-medium uppercase text-slate-500">Project Type &amp; Code</dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">Major Project · PT-197</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-xs font-medium uppercase text-slate-500">University</dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">IILM University, Greater Noida</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
            <dt className="text-xs font-medium uppercase text-slate-500">Project Title</dt>
            <dd className="mt-1 font-medium text-[#0F172A]">
              Predictive Analytic Health Monitoring Using Machine Learning
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-xs font-medium uppercase text-slate-500">Project Domain</dt>
            <dd className="mt-1 font-medium text-[#0F172A]">
              Machine Learning and Health Monitoring
            </dd>
          </div>
        </dl>
      </section>

      {/* 2. Project Objectives & 3. Technology Stack */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="objectives-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 id="objectives-heading" className="text-lg font-semibold text-[#0F172A]">
            Project Objectives
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {PROJECT_OBJECTIVES.map((objective, index) => (
              <li key={objective} className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-50 font-mono text-xs font-semibold text-[#DC2626]">
                  {index + 1}
                </span>
                <span>{objective}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="tech-stack-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 id="tech-stack-heading" className="text-lg font-semibold text-[#0F172A]">
            Technology Stack
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Verified technologies used across the frontend, backend, ML model, and database:
          </p>
          <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            {TECH_STACK.map((tech) => (
              <div key={tech.name} className="py-2.5">
                <dt className="font-semibold text-[#0F172A]">{tech.name}</dt>
                <dd className="mt-0.5 text-xs text-slate-600">{tech.role}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* 4. How the Project Works */}
      <section
        aria-labelledby="how-it-works-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 id="how-it-works-heading" className="text-lg font-semibold text-[#0F172A]">
          How the Project Works
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Dataset → Data Cleaning → Data Preparation → ANN Model → Prediction → Result Display
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {WORKFLOW_STEPS.map((step, idx) => (
            <div
              key={step.title}
              className="relative flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              <div>
                <h3 className="text-xs font-semibold text-[#0F172A]">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.detail}</p>
              </div>
              {idx < WORKFLOW_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="mt-3 hidden font-mono text-xs font-semibold text-[#DC2626] lg:block"
                >
                  Next →
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5. Dataset Information & 6. Model Evaluation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="about-dataset-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="about-dataset-heading" className="text-lg font-semibold text-[#0F172A]">
              Dataset Information
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/dataset')}
              className="cursor-pointer text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Open Dataset Explorer →
            </button>
          </div>

          {datasetLoading && !datasetInfo && (
            <p className="mt-4 text-sm text-slate-500">Loading dataset details...</p>
          )}

          {datasetError && !datasetInfo && (
            <p className="mt-4 text-sm text-red-900">{datasetError}</p>
          )}

          {datasetInfo && (
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Dataset Source</dt>
                <dd className="text-right font-medium text-[#0F172A]">
                  Kaggle Cardiovascular Disease ({datasetInfo.datasetFile.split('/').pop()})
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Number of Records</dt>
                <dd className="text-right font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                  {datasetInfo.rawRows.toLocaleString()} raw ·{' '}
                  {datasetInfo.cleanedRows.toLocaleString()} cleaned
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Train / Test Split</dt>
                <dd className="text-right font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                  {datasetInfo.split.trainRows.toLocaleString()} train /{' '}
                  {datasetInfo.split.testRows.toLocaleString()} test
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Input Features</dt>
                <dd className="text-right font-medium text-[#0F172A]">
                  {inputFeatureCount} clinical &amp; lifestyle parameters (id excluded)
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Target Column</dt>
                <dd className="text-right font-mono text-xs font-semibold text-[#DC2626]">
                  cardio (0 = Absent, 1 = Present)
                </dd>
              </div>
              <div className="pt-1">
                <dt className="text-slate-600">Data Cleaning Summary</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600 tabular-nums">
                  Removed {datasetInfo.removedRows.toLocaleString()} invalid rows (
                  {datasetInfo.cleaningReasons.invalidBloodPressure.toLocaleString()} invalid BP,{' '}
                  {datasetInfo.cleaningReasons.invalidHeightOrWeight.toLocaleString()} invalid height/weight,{' '}
                  {datasetInfo.cleaningReasons.invalidAge.toLocaleString()} invalid age,{' '}
                  {(
                    datasetInfo.cleaningReasons.malformedOrNonNumeric +
                    datasetInfo.cleaningReasons.invalidCategoryOrTarget
                  ).toLocaleString()}{' '}
                  malformed/category) and converted age from days to years.
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section
          aria-labelledby="about-evaluation-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="about-evaluation-heading" className="text-lg font-semibold text-[#0F172A]">
              Model Evaluation
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/evaluation')}
              className="cursor-pointer text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Open Full Evaluation →
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Live metrics measured on the held-out test set from <code className="font-mono">/api/metrics</code>:
          </p>

          {metricsLoading && !metrics && (
            <p className="mt-4 text-sm text-slate-500">Loading model evaluation metrics...</p>
          )}

          {metricsError && !metrics && (
            <p className="mt-4 text-sm text-red-900">{metricsError}</p>
          )}

          {metrics && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase text-slate-500">Accuracy</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#0F172A]">
                  {metrics.accuracy.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase text-slate-500">Precision</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#0F172A]">
                  {metrics.precision.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase text-slate-500">Recall</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#0F172A]">
                  {metrics.recall.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase text-slate-500">F1-Score</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#0F172A]">
                  {metrics.f1.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
                <p className="text-xs font-medium uppercase text-slate-500">ROC-AUC</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#DC2626]">
                  {metrics.roc_auc.toFixed(3)}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 7. Project Features */}
      <section
        aria-labelledby="project-features-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 id="project-features-heading" className="text-lg font-semibold text-[#0F172A]">
          Implemented Project Features
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECT_FEATURES.map((feature) => (
            <button
              key={feature.name}
              type="button"
              onClick={() => onNavigate(feature.path)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-red-200 hover:bg-red-50/30"
            >
              <h3 className="text-sm font-semibold text-[#0F172A]">{feature.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {feature.description}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 8. Project Limitations */}
      <section
        aria-labelledby="limitations-heading"
        className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-950"
      >
        <h2 id="limitations-heading" className="text-base font-semibold">
          Project Limitations
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-amber-900">
          {PROJECT_LIMITATIONS.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/predict')}
          className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
        >
          Go to Prediction
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}

# CardioPredict

**Predictive Analytic Health Monitoring Using Machine Learning**  
IILM University, Greater Noida — Department of Computer Science and Engineering (B.Tech Major Project, PT-197)

CardioPredict is a full-stack TypeScript web application that trains an Artificial Neural Network (ANN) on the Kaggle Cardiovascular Disease dataset (`cardio_train_21a705d2.csv`), predicts cardiovascular disease classification from 11 clinical and lifestyle parameters, visualizes held-out test performance (confusion matrix, ROC curve, and Precision-Recall curve), and stores explicitly saved predictions in MongoDB Atlas (with an in-memory fallback when MongoDB is offline or unconfigured).

> **Academic Disclaimer:** This project is an academic machine learning demonstration based on a Kaggle dataset. Outputs are dataset-based model estimates (`cardio` = `0` or `1`) and are **not** a validated personal clinical risk assessment, diagnosis, or medical advice.

---

## Technologies Used

- **Frontend:** React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Vite 8
- **Backend:** Node.js, Express 5 (`server.ts`), `tsx`
- **Machine Learning (TypeScript):** Custom `CardioAnnPipeline` (`StandardScaler` + 3-layer MLP with ReLU/Sigmoid + Adam optimizer) in `src/server/annModel.ts`
- **Database:** MongoDB Atlas via Mongoose (`src/server/db.ts` and `src/server/models/PredictionHistory.ts`)
- **Dataset:** Kaggle Cardiovascular Disease Dataset (`public/assets/aistudio/cardio_train_21a705d2.csv`)

---

## Project Folder Structure

```text
.
├── .env.example                               # Template for server-side MONGODB_URI
├── index.html                                 # HTML entry point & Google Fonts
├── package.json                               # Scripts (dev, build, start, lint) and dependencies
├── server.ts                                  # Express server, API endpoints, Vite dev / dist prod serving
├── vite.config.ts                             # Vite + React + Tailwind configuration
├── public/
│   └── assets/aistudio/
│       └── cardio_train_21a705d2.csv          # Semicolon-delimited Kaggle cardiovascular dataset
└── src/
    ├── main.tsx                               # React root mount
    ├── index.css                              # Tailwind import, fonts, reveal animation
    ├── routes.ts                              # Route definitions for the 7 pages
    ├── App.tsx                                # Top-level routing, shared state, and API handlers
    ├── components/
    │   ├── AppShell.tsx                       # Desktop sidebar + responsive mobile drawer + page header
    │   ├── PredictionInsights.tsx             # Result card, probability bar, technical details, 11-feature table
    │   ├── PredictionHistory.tsx              # History list, search by person name, details modal, delete
    │   └── EvaluationCharts.tsx               # Interactive SVG ROC and Precision-Recall curves
    ├── pages/
    │   ├── DashboardPage.tsx                  # Overview, live metrics snapshot, module navigation cards
    │   ├── PredictPage.tsx                    # Optional Person Name + 11-feature form + PredictionInsights
    │   ├── EvaluationPage.tsx                 # Metrics cards, confusion matrix, ROC & PR charts
    │   ├── HistoryPage.tsx                    # Saved prediction history wrapper
    │   ├── DatasetExplorerPage.tsx            # Dataset Explorer page structure & live dataset counts
    │   ├── ExplainableAIPage.tsx              # Explainable AI page structure & baseline ROC-AUC
    │   └── AboutProjectPage.tsx               # Academic project overview & model details
    └── server/
        ├── annModel.ts                        # CSV loader, cleaning, split, scaler, ANN training, evaluation
        ├── db.ts                              # MongoDB Atlas URI normalization and Mongoose connection
        └── models/
            └── PredictionHistory.ts           # Mongoose schema & DTO mapper for prediction_histories
```

---

## How the Frontend Works

1. **Multi-Page Navigation (`src/routes.ts`, `src/App.tsx`, `src/components/AppShell.tsx`):**  
   Navigation uses the browser History API (`window.history.pushState` and `popstate`) across 7 routes:
   - `/` — Dashboard (`DashboardPage.tsx`)
   - `/predict` — Predict (`PredictPage.tsx`)
   - `/evaluation` — Model Evaluation (`EvaluationPage.tsx`)
   - `/history` — Prediction History (`HistoryPage.tsx`)
   - `/dataset` — Dataset Explorer (`DatasetExplorerPage.tsx`)
   - `/explainability` — Explainable AI (`ExplainableAIPage.tsx`)
   - `/about` — About Project (`AboutProjectPage.tsx`)
2. **Shared State (`src/App.tsx`):**  
   `App.tsx` fetches `/api/metrics` and `/api/history` on mount and manages form inputs, prediction results, and saved history state so navigating between pages preserves your current form values and results.
3. **Predict & Insights (`src/pages/PredictPage.tsx`, `src/components/PredictionInsights.tsx`):**  
   Submitting the form validates that systolic BP (`ap_hi`) is greater than diastolic BP (`ap_lo`) and sends a `POST /api/predict` request. When a result returns, `PredictionInsights` displays the predicted class, probability bar, expandable technical details, the exact 11-feature table, and an explicit **Save Prediction** button.
4. **Evaluation & History (`src/pages/EvaluationPage.tsx`, `src/components/EvaluationCharts.tsx`, `src/components/PredictionHistory.tsx`):**  
   Evaluation displays the 5 summary metrics, 2x2 confusion matrix, and interactive SVG ROC and Precision-Recall curves. History allows searching saved records by `personName`, viewing full details in a modal, refreshing, and deleting records.

---

## How the Express Backend Works (`server.ts`)

`server.ts` starts a single Express server on port `3000` (host `0.0.0.0`):

- **`GET /api/health`**: Ensures the ANN model initializes cleanly and returns `{ status: "ok" }`.
- **`GET /api/metrics`**: Returns cached test evaluation metrics, confusion matrix, ROC curve points, PR curve points, and dataset record counts (`records_after_cleaning`, `test_records`).
- **`POST /api/predict`**: Validates the 11 numeric clinical/lifestyle fields (`ap_hi > ap_lo`) and runs `predictCardio(input)` to return `{ probability, predicted }`.
- **`POST /api/history`**: Validates the 11 input features, `predicted`, `probability`, optional `predictionTimestamp`, and optional `personName` (trimmed, max 80 chars), then saves a record to MongoDB (or the in-memory fallback store if MongoDB is unavailable).
- **`GET /api/history`**: Lists saved predictions sorted newest-first (`limit` up to 100), with optional case-insensitive `?search=` filtering on `personName`.
- **`GET /api/history/:id` & `DELETE /api/history/:id`**: Fetches or deletes a single saved record by `predictionId`.
- **Frontend Serving**: In development (`NODE_ENV !== 'production'`), Express mounts Vite's SPA middleware (`vite.middlewares`). In production, Express serves built static files from `dist/` with an SPA fallback to `dist/index.html`.

---

## Machine Learning Pipeline (`src/server/annModel.ts`)

### 1. Loading & Cleaning the Kaggle Dataset
`loadAndCleanCardioDataset()` reads `public/assets/aistudio/cardio_train_21a705d2.csv` (semicolon `;` separated) and checks for the 13 required columns (`id`, `age`, `gender`, `height`, `weight`, `ap_hi`, `ap_lo`, `cholesterol`, `gluc`, `smoke`, `alco`, `active`, `cardio`). It performs these cleaning steps:
- Drops malformed or non-numeric rows.
- Validates categorical encodings (`gender` in `{1, 2}`, `cholesterol` and `gluc` in `{1, 2, 3}`, `smoke`/`alco`/`active`/`cardio` in `{0, 1}`).
- Converts `age` from days to years (`Math.round(ageDays / 365.25)`) and keeps ages between `18` and `100`.
- Keeps `height` in `100..230` cm and `weight` in `30..250` kg.
- Keeps `ap_hi` in `70..250` mmHg, `ap_lo` in `40..150` mmHg, and requires `ap_hi > ap_lo`.
- Excludes `id` and keeps the exact 11 features in dataset order: `[age, gender, height, weight, ap_hi, ap_lo, cholesterol, gluc, smoke, alco, active]`.

### 2. Separating Training and Testing Data
`stratifiedTrainTestSplit(dataset, 0.2, 42)` splits the cleaned records into **80% training** and **20% held-out testing** using a deterministic seed (`42`), keeping the same ratio of `cardio = 0` and `cardio = 1` in both splits.

### 3. What `StandardScaler` Does
`StandardScaler` standardizes every feature to zero mean and unit variance:

```text
scaled_value = (value - mean) / std
```

`scaler.fit()` computes means and standard deviations **only on the training split** (`rawX`). Those exact training means and standard deviations are reused via `scaler.transform()` on the held-out test set and on live `/api/predict` inputs so test/user data never leaks into training statistics.

### 4. How the ANN Is Trained
`CardioAnnPipeline` trains a 3-layer Multilayer Perceptron (`11 -> 32 -> 16 -> 1`):
- **Input layer:** 11 standardized features.
- **Hidden layer 1:** 32 neurons with ReLU activation (He initialization).
- **Hidden layer 2:** 16 neurons with ReLU activation (He initialization).
- **Output layer:** 1 neuron with Sigmoid activation outputting Class 1 probability (`0..1`).
- **Optimization:** Mini-batch Adam (`batchSize = 64`, `lr = 0.004`, `beta1 = 0.9`, `beta2 = 0.999`, L2 regularization `alpha = 0.0005`) minimizing binary cross-entropy loss for up to `250` epochs.
- **Early stopping:** Reserves 10% of the training split for validation and stops early if validation loss does not improve by `1e-4` for `10` consecutive epochs.

### 5. How Predictions Are Generated
When `POST /api/predict` runs, `predictCardio(input)` builds the 11-feature vector in exact dataset order, scales it using the fitted `StandardScaler`, runs a forward pass (`forwardSingle`), and returns:
- `probability`: Sigmoid output for Class 1 (`cardio = 1`).
- `predicted`: `1` if `probability >= 0.5`, otherwise `0`.

### 6. How Evaluation Metrics Are Calculated
`evaluateModel()` runs predictions on the 20% held-out test split and computes:
- **Confusion Matrix:** Counts of `TN` (`[0][0]`), `FP` (`[0][1]`), `FN` (`[1][0]`), and `TP` (`[1][1]`) at threshold `0.5`.
- **Accuracy:** `(TP + TN) / total`
- **Precision:** `TP / (TP + FP)`
- **Recall:** `TP / (TP + FN)`
- **F1 Score:** `2 * Precision * Recall / (Precision + Recall)`
- **ROC-AUC & Curves:** Sorts test predictions by descending probability to build the ROC (`FPR` vs `TPR`) and Precision-Recall (`Recall` vs `Precision`) curves, integrates ROC-AUC via the trapezoidal rule, and downsamples curves to 250 points for fast rendering.

---

## MongoDB History & Person Name Metadata

- **Storage (`src/server/models/PredictionHistory.ts`):** Saved predictions are stored in the `prediction_histories` collection with a unique `predictionId` (UUID), optional `personName`, `inputFeatures` (11 fields), `predictedClass`, `classProbabilities` (`class0`, `class1`, `predicted`), `predictionTimestamp`, `modelInfo`, and Mongoose `createdAt`/`updatedAt` timestamps.
- **Explicit Save Only:** Running a prediction does **not** save anything automatically. Records are saved only when the user clicks **Save Prediction** (`POST /api/history`).
- **Person Name as Metadata Only:** The optional **Person Name** input on `/predict` is trimmed and limited to 80 characters. It is **never** sent to `/api/predict` and is **never** used by `CardioAnnPipeline`. Older records without `personName` continue to load and display cleanly.
- **Offline Fallback:** In `src/server/db.ts`, `mongoose.set('bufferCommands', false)` ensures fast failure when MongoDB is unreachable. If `MONGODB_URI` is unset or the database is offline, `server.ts` falls back to an in-memory history array so the UI stays functional.

---

## Configuring `MONGODB_URI` Safely

1. Create a `.env` file in the project root (copied from `.env.example` — `.env` is ignored by git):
   ```env
   MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/<database>?retryWrites=true&w=majority
   ```
2. Replace `<db_username>` and `<db_password>` with your **MongoDB Atlas Database Access** credentials (never your Atlas web console login).
3. Never commit `.env` or hardcode `MONGODB_URI` in source files, and never expose `MONGODB_URI` in frontend `VITE_*` variables (`server.ts` reads it on the server only).
4. Ensure your server IP is allowed in MongoDB Atlas **Network Access**. `src/server/db.ts` automatically URL-encodes special characters in the username/password and catches placeholder text like `<password>`.

---

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure MongoDB Atlas in .env
cp .env.example .env

# 3. Start the full-stack app (Express + Vite on port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

Other useful scripts:

```bash
npm run lint     # Type-check with TypeScript (tsc --noEmit)
npm run build    # Build production frontend bundle into dist/
npm run start    # Run production Express server (serves dist/ on port 3000)
```

---

## Important Project Limitations

- **Academic Demonstration Only:** Predictions reflect statistical patterns in the Kaggle dataset (`cardio_train_21a705d2.csv`) and are not clinically validated for diagnosis or treatment.
- **In-Memory Fallback Volatility:** If `MONGODB_URI` is not configured or MongoDB Atlas is unreachable, saved prediction history is stored in server memory and clears when the server restarts.
- **No User Accounts:** Prediction history is shared per deployment without authentication or per-user isolation.
- **Incremental Module Pages:** Dataset Explorer (`/dataset`) and Explainable AI (`/explainability`) currently provide page structure and real backend summary metrics rather than full interactive charts.

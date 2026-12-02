import assert from 'node:assert/strict';
import type http from 'node:http';
import { after, before, describe, it } from 'node:test';
import {
  getDatasetPreview,
  getDatasetSummary,
  getFeatureImportance,
  getModelMetrics,
  predictCardio,
} from './annModel.js';

process.env.CARDIOPREDICT_TEST_IMPORT = '1';
process.env.CARDIOPREDICT_SKIP_VITE = '1';

const { createExpressApp } = await import('../../server.js');

let server: http.Server;
let baseUrl = '';

async function requestJson(
  path: string,
  options?: RequestInit
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = (await response.json()) as Record<string, unknown>;
  return { status: response.status, body };
}

describe('CardioPredict ANN Model & Express API Audit Tests', () => {
  before(async () => {
    const app = await createExpressApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it('trains/caches ANN model on cleaned Kaggle dataset and returns valid metrics', () => {
    const metrics = getModelMetrics();
    assert.equal(metrics.records_after_cleaning, 68633);
    assert.equal(metrics.test_records, 13727);
    assert.ok(metrics.accuracy > 0.7 && metrics.accuracy < 0.85);
    assert.ok(metrics.roc_auc > 0.75 && metrics.roc_auc < 0.9);
    assert.equal(
      metrics.confusion_matrix[0][0] +
        metrics.confusion_matrix[0][1] +
        metrics.confusion_matrix[1][0] +
        metrics.confusion_matrix[1][1],
      metrics.test_records
    );
  });

  it('produces consistent predictions for 11 features without retraining', () => {
    const lowRisk = predictCardio({
      age: 35,
      gender: 1,
      height: 165,
      weight: 60.5,
      ap_hi: 110,
      ap_lo: 70,
      cholesterol: 1,
      gluc: 1,
      smoke: 0,
      alco: 0,
      active: 1,
    });
    assert.ok(lowRisk.probability >= 0 && lowRisk.probability <= 1);
    assert.ok(lowRisk.predicted === 0 || lowRisk.predicted === 1);

    const highRisk = predictCardio({
      age: 62,
      gender: 2,
      height: 170,
      weight: 95,
      ap_hi: 170,
      ap_lo: 100,
      cholesterol: 3,
      gluc: 3,
      smoke: 1,
      alco: 1,
      active: 0,
    });
    assert.ok(highRisk.probability > lowRisk.probability);
    assert.equal(highRisk.predicted, 1);
  });

  it('computes dataset summary, paginated preview, and feature importance', () => {
    const summary = getDatasetSummary();
    assert.equal(summary.rawRows, 70000);
    assert.equal(summary.cleanedRows, 68633);
    assert.equal(summary.numericStats.length + summary.categoricalStats.length, 11);

    const preview = getDatasetPreview({ page: 1, pageSize: 10 });
    assert.equal(preview.rows.length, 10);

    const importance = getFeatureImportance();
    assert.equal(importance.features.length, 11);
  });

  it('GET /api/health returns ok status', async () => {
    const res = await requestJson('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('GET /api/metrics, /api/dataset, /api/dataset/preview, and /api/explainability succeed', async () => {
    const metricsRes = await requestJson('/api/metrics');
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.body.test_records, 13727);

    const datasetRes = await requestJson('/api/dataset');
    assert.equal(datasetRes.status, 200);
    assert.equal(datasetRes.body.rawRows, 70000);

    const previewRes = await requestJson('/api/dataset/preview?page=1&pageSize=10');
    assert.equal(previewRes.status, 200);
    assert.ok(Array.isArray(previewRes.body.rows));

    const explainRes = await requestJson('/api/explainability');
    assert.equal(explainRes.status, 200);
    assert.ok(Array.isArray(explainRes.body.features));
  });

  it('POST /api/predict accepts valid 11-feature payload including decimal weight', async () => {
    const res = await requestJson('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        age: 48,
        gender: 2,
        height: 174,
        weight: 76.5,
        ap_hi: 128,
        ap_lo: 82,
        cholesterol: 1,
        gluc: 1,
        smoke: 0,
        alco: 0,
        active: 1,
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.probability, 'number');
    assert.ok(res.body.predicted === 0 || res.body.predicted === 1);
  });

  it('POST /api/predict rejects invalid inputs, wrong types, unexpected fields, and malformed JSON', async () => {
    const validBase = {
      age: 45,
      gender: 1,
      height: 170,
      weight: 70,
      ap_hi: 120,
      ap_lo: 80,
      cholesterol: 1,
      gluc: 1,
      smoke: 0,
      alco: 0,
      active: 1,
    };

    const invalidCases: Array<[string, unknown]> = [
      ['missing field', { age: 45 }],
      ['negative age', { ...validBase, age: -5 }],
      ['extreme weight', { ...validBase, weight: 999 }],
      ['ap_hi <= ap_lo', { ...validBase, ap_hi: 80, ap_lo: 90 }],
      ['invalid gender encoding', { ...validBase, gender: 3 }],
      ['invalid cholesterol category', { ...validBase, cholesterol: 4 }],
      ['decimal age', { ...validBase, age: 45.5 }],
      ['unexpected personName field', { ...validBase, personName: 'Test' }],
    ];

    for (const [label, payload] of invalidCases) {
      const res = await requestJson('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `Expected 400 for case: ${label}`);
      assert.equal(typeof res.body.error, 'string');
    }

    const malformedRes = await requestJson('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(malformedRes.status, 400);
    assert.equal(typeof malformedRes.body.error, 'string');
  });

  it('supports prediction history save, fetch, detail, delete, and invalid ID handling', async () => {
    const saveRes = await requestJson('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personName: 'Audit Test Patient',
        input: {
          age: 50,
          gender: 1,
          height: 164,
          weight: 68,
          ap_hi: 135,
          ap_lo: 85,
          cholesterol: 2,
          gluc: 1,
          smoke: 0,
          alco: 0,
          active: 1,
        },
        predicted: 1,
        probability: 0.62,
        predictionTimestamp: new Date().toISOString(),
      }),
    });
    assert.equal(saveRes.status, 201);
    const savedItem = saveRes.body.item as { predictionId: string; personName?: string };
    assert.equal(savedItem.personName, 'Audit Test Patient');

    const listRes = await requestJson('/api/history');
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.items));

    const detailRes = await requestJson(`/api/history/${savedItem.predictionId}`);
    assert.equal(detailRes.status, 200);

    const invalidIdRes = await requestJson('/api/history/bad');
    assert.equal(invalidIdRes.status, 400);

    const missingIdRes = await requestJson('/api/history/nonexistent-id-1234');
    assert.equal(missingIdRes.status, 404);

    const deleteRes = await requestJson(`/api/history/${savedItem.predictionId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.deleted, true);
  });

  it('returns JSON 404 for unknown /api routes and blocks disallowed CORS origins', async () => {
    const notFound = await requestJson('/api/unknown-route');
    assert.equal(notFound.status, 404);
    assert.equal(typeof notFound.body.error, 'string');

    const corsBlocked = await requestJson('/api/health', {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(corsBlocked.status, 403);
  });
});

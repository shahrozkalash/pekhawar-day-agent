import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VERTEX_MODEL,
  generateDecisionNarrative,
  readVertexConfig,
  validateNarrativePayload,
} from './vertexGemini.ts';

const SAMPLE_PAYLOAD = {
  familySize: 5,
  youngChildren: 2,
  grandparentLowWalking: true,
  totalBudgetPkr: 8000,
  startArea: 'Hayatabad',
  startTime: '10:00',
  dayOfWeek: 'Sat',
  recommendedLabel: 'Plan B · Alternate Route',
  otherLabel: 'Plan A · Balanced Day Out',
  winnerPoints: ['Cuts travel by 58 min (40 min vs 98 min).'],
  rejectedTotalCount: 4,
  rejectedSample: ['Qissa Khwani Storyteller Walk (Old City): High walking demand'],
  blockedOfferCounts: { expired: 1, wrongDay: 3, minSpend: 7 },
  hasReplan: true,
  replanDeltaLine: 'Rs 6,467 → Rs 6,457 (saved Rs 10)',
};

test('readVertexConfig reads GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION without any API key', () => {
  const empty = readVertexConfig({});
  assert.equal(empty.configured, false);

  const partial = readVertexConfig({ GOOGLE_CLOUD_PROJECT: 'my-proj' });
  assert.equal(partial.configured, false);

  const ok = readVertexConfig({
    GOOGLE_CLOUD_PROJECT: 'my-proj',
    GOOGLE_CLOUD_LOCATION: 'us-central1',
  });
  assert.equal(ok.configured, true);
  assert.equal(ok.project, 'my-proj');
  assert.equal(ok.location, 'us-central1');
});

test('validateNarrativePayload rejects malformed inputs and sanitizes valid payloads', () => {
  assert.equal(validateNarrativePayload(null), null);
  assert.equal(validateNarrativePayload({ familySize: 999 }), null);
  const valid = validateNarrativePayload(SAMPLE_PAYLOAD);
  assert.ok(valid);
  assert.equal(valid.familySize, 5);
  assert.equal(valid.totalBudgetPkr, 8000);
});

test('generateDecisionNarrative falls back honestly when GOOGLE_CLOUD_PROJECT / LOCATION are missing', async () => {
  const res = await generateDecisionNarrative(SAMPLE_PAYLOAD, { env: {} });
  assert.equal(res.available, false);
  assert.equal(res.source, 'rule-based-fallback');
  assert.equal(res.reasonCode, 'missing-config');
  assert.match(res.message, /GOOGLE_CLOUD_PROJECT/);
});

test('generateDecisionNarrative returns grounded Vertex AI response when interaction succeeds', async () => {
  const res = await generateDecisionNarrative(SAMPLE_PAYLOAD, {
    env: {
      GOOGLE_CLOUD_PROJECT: 'demo-proj',
      GOOGLE_CLOUD_LOCATION: 'us-central1',
    },
    createInteraction: async (params) => {
      assert.equal(params.model, DEFAULT_VERTEX_MODEL);
      assert.equal(params.store, false);
      return {
        output_text: JSON.stringify({
          narrative: 'Plan B won by cutting travel to 40 minutes while staying within Rs 8,000.',
          romanUrduTip: 'Plan B kam safar aur barish se mehfooz hai.',
        }),
      };
    },
  });

  assert.equal(res.available, true);
  assert.equal(res.source, 'vertex-ai');
  assert.equal(res.model, DEFAULT_VERTEX_MODEL);
  assert.match(res.narrative, /Plan B/);
});

test('generateDecisionNarrative handles Vertex AI ADC errors with honest fallback message', async () => {
  const res = await generateDecisionNarrative(SAMPLE_PAYLOAD, {
    env: {
      GOOGLE_CLOUD_PROJECT: 'demo-proj',
      GOOGLE_CLOUD_LOCATION: 'us-central1',
    },
    createInteraction: async () => {
      throw new Error('Could not load the default credentials');
    },
  });

  assert.equal(res.available, false);
  assert.equal(res.source, 'rule-based-fallback');
  assert.equal(res.reasonCode, 'upstream-error');
  assert.match(res.message, /Application Default Credentials/);
});

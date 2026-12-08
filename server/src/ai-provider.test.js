import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestGeminiAnswer } from './ai-provider.js';

const success = () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'A Gemini answer.' }] } }] }) });

test('Gemini request retries a transient server error once and returns the actual provider', async () => {
  let calls = 0;
  const result = await requestGeminiAnswer({ apiKey: 'test-only', model: 'test-model', payload: {}, fetchImpl: async () => {
    calls += 1;
    return calls === 1 ? { ok: false, status: 503 } : success();
  } });
  assert.equal(calls, 2);
  assert.deepEqual(result, { provider: 'gemini', answer: 'A Gemini answer.' });
});

test('Gemini quota failures select the campus knowledge fallback without claiming a Gemini response', async () => {
  let calls = 0;
  const result = await requestGeminiAnswer({ apiKey: 'test-only', model: 'test-model', payload: {}, fetchImpl: async () => {
    calls += 1;
    return { ok: false, status: 429 };
  } });
  assert.equal(calls, 1);
  assert.deepEqual(result, { provider: 'campus-knowledge', fallbackReason: 'quota' });
});

test('Gemini connection errors retry once, then select an explicit fallback', async () => {
  let calls = 0;
  const result = await requestGeminiAnswer({ apiKey: 'test-only', model: 'test-model', payload: {}, fetchImpl: async () => {
    calls += 1;
    throw new TypeError('network unavailable');
  } });
  assert.equal(calls, 2);
  assert.deepEqual(result, { provider: 'campus-knowledge', fallbackReason: 'connection-error' });
});

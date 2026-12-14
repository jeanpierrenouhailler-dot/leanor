/**
 * Phase 0 Smoke E2E Verification Script (Node + HTTP + Playwright CLI when available).
 * Expects the server to be running on http://127.0.0.1:3000.
 */
import assert from 'node:assert/strict';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000';

async function main() {
  const htmlRes = await fetch(BASE_URL);
  assert.equal(htmlRes.status, 200, 'Web root should return 200');
  const html = await htmlRes.text();
  assert.ok(html.includes('Lean Visual Lab'), 'HTML title should reference Lean Visual Lab');

  const healthRes = await fetch(`${BASE_URL}/api/bridge/health`);
  assert.equal(healthRes.status, 200, 'Lean Bridge health endpoint should return 200');
  const health = await healthRes.json();
  assert.equal(health.phase, 2, 'Lean Bridge should report phase 2');

  const bootRes = await fetch(`${BASE_URL}/api/bridge/bootstrap`);
  assert.equal(bootRes.status, 200, 'Bridge bootstrap should issue ephemeral token');
  const { token } = await bootRes.json();
  assert.ok(typeof token === 'string' && token.length >= 32, 'Token should be issued');

  const envRes = await fetch(`${BASE_URL}/api/bridge/environment`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(envRes.status, 200, 'Environment check should succeed with Bearer token');

  const projRes = await fetch(`${BASE_URL}/api/bridge/projects`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(projRes.status, 200, 'Projects list should succeed');
  const { projects } = await projRes.json();
  assert.ok(Array.isArray(projects) && projects.length >= 1, 'Demo project should be listed');
  assert.equal(projects[0].trustStatus, 'trusted-demo', 'Demo project should be trusted-demo');

  const badTimelineRes = await fetch(`${BASE_URL}/api/bridge/proof-timeline`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId: 's0', relativePath: 'Basic.lean', positions: 'invalid' }),
  });
  assert.equal(badTimelineRes.status, 400, 'Malformed /proof-timeline payload should return 400');

  const badSymbolsRes = await fetch(`${BASE_URL}/api/bridge/document-symbols`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId: '', relativePath: 'Basic.lean' }),
  });
  assert.equal(badSymbolsRes.status, 400, 'Malformed /document-symbols payload should return 400');

  const badSubexprRes = await fetch(`${BASE_URL}/api/bridge/subexpr-info`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId: 's0', relativePath: 'Basic.lean', line: -1, character: 0 }),
  });
  assert.equal(badSubexprRes.status, 400, 'Malformed /subexpr-info payload should return 400');

  console.log('E2E smoke check passed against', BASE_URL);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

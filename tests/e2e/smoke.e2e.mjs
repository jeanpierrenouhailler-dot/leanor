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

  console.log('E2E smoke check passed against', BASE_URL);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

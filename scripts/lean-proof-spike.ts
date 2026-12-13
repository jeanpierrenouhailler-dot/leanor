import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { detectLeanEnvironment, LeanLspClient } from '../services/lean-bridge/src/index';

async function runSpike() {
  console.log('=== Lean Visual Lab — Phase 0 Proof State Spike ===');
  const env = await detectLeanEnvironment(5000);
  console.log('Detected environment:', {
    os: `${env.osPlatform} ${env.osRelease}`,
    elan: env.elan,
    lean: env.lean,
    lake: env.lake,
  });

  if (!env.lean.installed) {
    console.log('\n[SKIPPED] Lean 4 binary not installed in this environment.');
    console.log('Install elan/lean4 to execute the live LSP + Lean RPC probe.');
    process.exit(0);
  }

  const demoRoot = path.resolve(process.cwd(), 'lean/examples/phase0-demo');
  const targetFile = path.join(demoRoot, 'Phase0Demo/Basic.lean');
  const content = fs.readFileSync(targetFile, 'utf8');
  const uri = pathToFileURL(targetFile).toString();

  const useLake = env.lake.installed && fs.existsSync(path.join(demoRoot, 'lakefile.toml'));
  const executable = useLake ? (env.lake.path ?? 'lake') : (env.lean.path ?? 'lean');
  const args = useLake ? ['env', 'lean', '--server'] : ['--server'];

  console.log(`\nSpawning: ${executable} ${args.join(' ')}`);
  const client = new LeanLspClient({
    projectRoot: demoRoot,
    executable,
    args,
    requestTimeoutMs: 15000,
  });

  try {
    const init = await client.startAndInitialize();
    console.log('LSP initialized. Server info:', init.serverInfo ?? 'unspecified');

    client.openDocument(uri, content, 1);
    const diagnostics = await client.waitForDiagnostics(uri, 5000);
    console.log('Received diagnostics count:', diagnostics.length);
    for (const diag of diagnostics) {
      console.log(`  - [${diag.severity}] L${diag.range.start.line + 1}: ${diag.message}`);
    }

    // Line 10 (0-indexed) corresponds to `  intro hP` in implication_demo
    const snapshot = await client.getProofSnapshot(uri, 1, 10, 2);
    console.log('\nProofSnapshot at L11:C3:', JSON.stringify(snapshot, null, 2));

    client.closeDocument(uri);
  } finally {
    await client.shutdown();
    console.log('\nLean LSP shutdown complete.');
  }
}

void runSpike();

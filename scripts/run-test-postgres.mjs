// Runs the Media Network suite against the PostgreSQL adapter (PGlite, with the real migrations). Cross-platform env setup.
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', 'lib/media-network/media-network.test.ts', 'lib/media-network/marketplace.test.ts'], { stdio: 'inherit', env: { ...process.env, MN_TEST_STORAGE: 'postgres' } });
process.exit(r.status ?? 1);

// Keep CLI telemetry disabled for development commands.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../node_modules/@capacitor/cli/bin/capacitor', import.meta.url));
const args = process.argv.slice(2);
if (process.platform === 'win32' && args[0] === 'sync' && args.length === 1) {
  args.push('android');
  console.log('Windows: syncing Android. Run npm run sync on a Mac to sync iOS.');
}
const result = spawnSync(process.execPath, [cli, ...args], {
  stdio: 'inherit', env: { ...process.env, CAP_TELEMETRY_DISABLED: '1' }
});
process.exit(result.status ?? 1);

// Shared render environment: prefer an explicitly configured or pre-installed
// headless Chromium (offline-friendly); otherwise Remotion downloads its own.
import fs from 'node:fs';
import path from 'node:path';
export const findBrowser = () => {
  if (process.env.REMOTION_BROWSER) return process.env.REMOTION_BROWSER;
  const root = '/opt/pw-browsers';
  if (!fs.existsSync(root)) return undefined;
  for (const d of fs.readdirSync(root)) {
    const dir = path.join(root, d);
    if (!d.startsWith('chromium_headless_shell') || !fs.statSync(dir).isDirectory()) continue;
    for (const sub of fs.readdirSync(dir)) {
      const p = path.join(dir, sub, 'chrome-headless-shell');
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined;
};

import { readFile, readdir, appendFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const project = 'keisan-rocket';
const names = ['index.html', 'style.css', 'app.js', 'engine.js',
  ...(await readdir('assets')).filter(name => name.endsWith('.svg')).sort().map(name => `assets/${name}`)];
const types = { html: 'text/html;charset=utf-8', css: 'text/css;charset=utf-8',
  js: 'application/javascript;charset=utf-8', svg: 'image/svg+xml' };
const assets = await Promise.all(names.map(async name => {
  const data = await readFile(name);
  return { name, key: createHash('sha256').update(data).digest('hex').slice(0, 32),
    value: data.toString('base64'), metadata: { contentType: types[name.split('.').at(-1)] }, base64: true };
}));
const headers = await readFile('_headers', 'utf8');
const sha = process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (process.argv.includes('--dry-run')) {
  console.log(`Validated ${assets.length} public assets and _headers for ${project} (${sha}).`);
  console.log(names.join('\n'));
  process.exit(0);
}

const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in repository Actions secrets.');
const base = `/accounts/${encodeURIComponent(account)}/pages/projects/${project}`;
async function request(path, { method = 'GET', body, bearer = token } = {}) {
  const form = body instanceof FormData;
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method, headers: { Authorization: `Bearer ${bearer}`, ...(!body || form ? {} : { 'Content-Type': 'application/json' }) },
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json();
  // Report codes only: never echo API bodies, which can contain credentials.
  if (!response.ok || !result.success) throw new Error(`${method} ${path}: HTTP ${response.status}, codes ${(result.errors || []).map(e => e.code).join(',')}`);
  return result.result;
}

const upload = await request(`${base}/upload-token`);
await request('/pages/assets/upload', { method: 'POST', bearer: upload.jwt,
  body: assets.map(({ name, ...asset }) => asset) });
const form = new FormData();
form.append('manifest', JSON.stringify(Object.fromEntries(assets.map(a => [`/${a.name}`, a.key]))));
form.append('branch', 'main');
form.append('commit_hash', sha);
form.append('commit_dirty', 'false');
form.append('_headers', new Blob([headers], { type: 'text/plain' }), '_headers');
let deployment = await request(`${base}/deployments`, { method: 'POST', body: form });
console.log(`Created deployment ${deployment.id} for ${sha}.`);
for (let attempt = 0; attempt < 60; attempt++) {
  const stage = deployment.latest_stage;
  if (stage?.name === 'deploy' && stage.status === 'success') {
    console.log(`Deployed: https://${project}.pages.dev`);
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `Deployed commit \`${sha}\` to [けいさんロケット](https://${project}.pages.dev).\n`);
    process.exit(0);
  }
  if (['failure', 'canceled'].includes(stage?.status)) throw new Error(`Deployment ${deployment.id}: ${stage.name} ${stage.status}`);
  await new Promise(resolve => setTimeout(resolve, 2000));
  deployment = await request(`${base}/deployments/${deployment.id}`);
}
throw new Error(`Timed out waiting for deployment ${deployment.id}. Check the Cloudflare dashboard.`);

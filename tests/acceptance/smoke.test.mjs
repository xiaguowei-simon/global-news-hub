import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

test('Production dist/index.html exists and avoids root-absolute asset 404s', () => {
  const indexPath = path.join(DIST, 'index.html');
  assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist after build');
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.match(html, /Global News Hub/i, 'index.html must contain app title');
  assert.match(html, /manifest\.webmanifest/, 'index.html must reference PWA manifest');
  assert.doesNotMatch(
    html,
    /(src|href)="\/assets\//,
    'Asset URLs must not use root-absolute /assets/ (breaks GitHub Pages subpath)'
  );
});

test('PWA manifest.webmanifest and referenced icons are valid and subpath-safe', () => {
  const manifestPath = path.join(DIST, 'manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath), 'dist/manifest.webmanifest must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('/'), `Icon path ${icon.src} must be relative`);
    const resolved = path.join(DIST, icon.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(resolved), `Referenced icon must exist in dist: ${icon.src}`);
  }
});

test('Service Worker dist/sw.js exists and uses relative paths', () => {
  const swPath = path.join(DIST, 'sw.js');
  assert.ok(fs.existsSync(swPath), 'dist/sw.js must exist');
  const sw = fs.readFileSync(swPath, 'utf8');
  assert.match(sw, /addEventListener\('fetch'/);
  assert.match(sw, /'\.\/index\.html'/);
});

test('Static data snapshots (sources, latest, demo, archives) exist and preserve live vs demo honesty', () => {
  const sources = JSON.parse(fs.readFileSync(path.join(DIST, 'data/sources.json'), 'utf8'));
  assert.equal(sources.sources.length, 36, 'Must include all 36 global media outlets (incl. China)');
  assert.ok(
    sources.sources.some((s) => s.region === 'china' && s.status === 'active'),
    'Must include active China region outlets'
  );

  const latest = JSON.parse(fs.readFileSync(path.join(DIST, 'data/latest.json'), 'utf8'));
  assert.equal(latest.mode, 'live');
  assert.equal(latest.isDemo, false);
  assert.ok(latest.articles.length > 0, 'Live snapshot must include verified real RSS articles');
  assert.ok(
    latest.articles.some((a) => a.region === 'china' || a.category === 'china'),
    'Live snapshot must include China section articles'
  );

  const demo = JSON.parse(fs.readFileSync(path.join(DIST, 'data/demo.json'), 'utf8'));
  assert.equal(demo.mode, 'demo');
  assert.equal(demo.isDemo, true);
  assert.ok(typeof demo.demoNotice === 'string' && demo.demoNotice.length > 10);
  assert.ok(demo.articles.length >= 10);
  assert.ok(demo.clusters.length >= 2);

  const archiveIdx = JSON.parse(
    fs.readFileSync(path.join(DIST, 'data/archives/index.json'), 'utf8')
  );
  assert.ok(Array.isArray(archiveIdx.archives) && archiveIdx.archives.length >= 1);
});

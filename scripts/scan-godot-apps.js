#!/usr/bin/env node
/**
 * Automatically scans ./godot_apps/* for exported Godot web builds
 * and writes ./godot_apps/manifest.json.
 *
 * Runs automatically on Netlify during deploy (see netlify.toml),
 * or run locally via: node scripts/scan-godot-apps.js
 *
 * Optional per-game metadata: drop a `meta.json` inside ./godot_apps/<folder>/
 * e.g. { "title": "My Game", "description": "...", "controls": "WASD", "tags": ["2d"] }
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPS_DIR = path.join(ROOT, 'godot_apps');
const MANIFEST_PATH = path.join(APPS_DIR, 'manifest.json');

if (!fs.existsSync(APPS_DIR)) {
  fs.mkdirSync(APPS_DIR, { recursive: true });
}

function formatTitle(slug) {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractHtmlTitle(htmlPath) {
  try {
    const content = fs.readFileSync(htmlPath, 'utf8').slice(0, 4096);
    const match = content.match(/<title>([^<]+)<\/title>/i);
    if (match && match[1].trim()) return match[1].trim();
  } catch (_) {}
  return null;
}

function scan() {
  const entries = fs.readdirSync(APPS_DIR, { withFileTypes: true });
  const apps = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;

    const slug = entry.name;
    const dirPath = path.join(APPS_DIR, slug);
    const files = fs.readdirSync(dirPath);

    // Find entry HTML (prefer index.html, otherwise first .html file)
    const entryHtml = files.includes('index.html')
      ? 'index.html'
      : files.find((f) => f.toLowerCase().endsWith('.html'));

    if (!entryHtml) continue;

    // Optional meta.json override
    let meta = {};
    const metaPath = path.join(dirPath, 'meta.json');
    if (fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      } catch (err) {
        console.warn(`[scan-godot-apps] Invalid JSON in ${metaPath}: ${err.message}`);
      }
    }

    // Detect optional thumbnail
    const thumbFile =
      meta.thumbnail ||
      files.find((f) => /^(cover|thumb|thumbnail|icon)\.(png|jpg|jpeg|webp|gif)$/i.test(f)) ||
      null;

    const hasWasm = files.some((f) => f.toLowerCase().endsWith('.wasm'));
    const htmlTitle = extractHtmlTitle(path.join(dirPath, entryHtml));

    apps.push({
      id: slug,
      title: meta.title || htmlTitle || formatTitle(slug),
      description:
        meta.description ||
        (hasWasm
          ? 'Exported Godot WebAssembly application.'
          : 'Static HTML5 application.'),
      controls: meta.controls || 'Click inside viewport to focus keyboard / mouse.',
      engine: meta.engine || (hasWasm ? 'GODOT // WASM' : 'HTML5'),
      tags: Array.isArray(meta.tags) ? meta.tags : hasWasm ? ['godot', 'wasm'] : ['web'],
      path: `godot_apps/${slug}/${entryHtml}`,
      thumbnail: thumbFile ? `godot_apps/${slug}/${thumbFile}` : null,
    });
  }

  apps.sort((a, b) => a.title.localeCompare(b.title));

  const payload = {
    generatedAt: new Date().toISOString(),
    count: apps.length,
    apps,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[scan-godot-apps] Detected ${apps.length} app(s) -> godot_apps/manifest.json`);
}

scan();

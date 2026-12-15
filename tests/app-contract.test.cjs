const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'index.js'), 'utf8');

test('the show exposes real, labelled controls and a preset selector', () => {
  for (const id of ['flow-rate', 'vignette-size', 'chaos-level', 'color-bg', 'color-blob', 'preset-select', 'toggle-ui', 'reset-visuals']) {
    assert.match(html, new RegExp(`id=["']${id}["']`), `missing control #${id}`);
  }
  assert.match(html, /<label[^>]*for=["']flow-rate["']/);
  assert.match(html, /<script[^>]+src=["']\.\/index\.js["']/);
  assert.match(html, /<link[^>]+href=["']\.\/index\.css["']/);
});

test('the shader uses coherent flow fields and a bounded pointer stir uniform', () => {
  assert.match(js, /float\s+fbm\s*\(/);
  assert.match(js, /uniform\s+vec2\s+u_pointer/);
  assert.match(js, /uniform\s+float\s+u_stir/);
  assert.match(js, /uniform\s+float\s+u_aspect/);
  assert.match(js, /uniform\s+float\s+u_chaosLevel/);
});

test('background and drops share the same moving liquid-space transform', () => {
  assert.match(js, /vec2\s+flowSpace\s*\(/);
  assert.match(js, /vec2\s+flowPosition\s*=\s*flowSpace\(p,\s*t,\s*u_stir\)/);
  assert.match(js, /float\s+birthFlow\s*=\s*drop\.z\s*\*\s*motion\s*\*\s*u_flowDir/);
  assert.match(js, /vec2\s+center\s*=\s*flowSpace\(dropPosition,\s*birthFlow,\s*0\.0\)/);
  assert.doesNotMatch(js, /function\s+updateDropMotion\s*\(/);
  assert.doesNotMatch(js, /applyDropDrag\(/);
});

test('settings are restored and updated through a single change handler', () => {
  assert.match(js, /localStorage\.getItem\(['"]liqlight-settings['"]\)/);
  assert.match(js, /localStorage\.setItem\(['"]liqlight-settings['"]/);
  assert.match(js, /pointerdown/);
  assert.match(js, /uniforms\.u_stir\.value\s*=\s*1/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { canAddOilLayer, moveOilLayer, removeOilLayer, countLayerDrops, getSelectedLayer } = require('../plate-model.js');

const layers = () => [
  { id: 'oil-1', drops: [{}, {}] },
  { id: 'oil-2', drops: [{}] },
  { id: 'oil-3', drops: [] }
];

test('oil plate count is capped at three', () => {
  assert.equal(canAddOilLayer(layers().slice(0, 2)), true);
  assert.equal(canAddOilLayer(layers()), false);
});

test('stack movement changes the selected plate position only within bounds', () => {
  const stack = layers();
  assert.deepEqual(moveOilLayer(stack, 'oil-2', -1).map((layer) => layer.id), ['oil-2', 'oil-1', 'oil-3']);
  assert.deepEqual(moveOilLayer(stack, 'oil-1', -1).map((layer) => layer.id), ['oil-1', 'oil-2', 'oil-3']);
  assert.deepEqual(stack.map((layer) => layer.id), ['oil-1', 'oil-2', 'oil-3']);
});

test('base layer selection returns the same editable layer model as oil plates', () => {
  const base = { id: 'base', color: '#123456' };
  const oilLayers = layers();
  assert.equal(getSelectedLayer(base, oilLayers, 'base'), base);
  assert.equal(getSelectedLayer(base, oilLayers, 'oil-2'), oilLayers[1]);
  assert.equal(getSelectedLayer(base, oilLayers, 'missing'), base);
});

test('removing a plate removes its drops and preserves the remaining order', () => {
  const remaining = removeOilLayer(layers(), 'oil-2');
  assert.deepEqual(remaining.map((layer) => layer.id), ['oil-1', 'oil-3']);
  assert.equal(countLayerDrops(remaining), 2);
});

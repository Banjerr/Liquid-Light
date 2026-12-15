const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldCreateDrop } = require('../drop-gesture.js');

test('a quick, stationary tap creates a dye drop', () => {
  assert.equal(shouldCreateDrop(120, 3), true);
});

test('a held press continues stirring without creating a drop', () => {
  assert.equal(shouldCreateDrop(420, 0), false);
});

test('a quick drag stirs the stage instead of creating a drop', () => {
  assert.equal(shouldCreateDrop(100, 38), false);
});

test('a released or invalid gesture does not create a drop', () => {
  assert.equal(shouldCreateDrop(-1, 0), false);
  assert.equal(shouldCreateDrop(100, -2), false);
});

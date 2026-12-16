const MAX_OIL_LAYERS = 3;

function canAddOilLayer(layers) {
  return Array.isArray(layers) && layers.length < MAX_OIL_LAYERS;
}

function moveOilLayer(layers, id, offset) {
  const from = layers.findIndex((layer) => layer.id === id);
  const to = from + Math.sign(offset);
  if (from < 0 || to < 0 || to >= layers.length || !offset) return layers.slice();
  const moved = layers.slice();
  [moved[from], moved[to]] = [moved[to], moved[from]];
  return moved;
}

function removeOilLayer(layers, id) {
  return layers.filter((layer) => layer.id !== id);
}

function countLayerDrops(layers) {
  return layers.reduce((total, layer) => total + (Array.isArray(layer.drops) ? layer.drops.length : 0), 0);
}

function getSelectedLayer(baseLayer, oilLayers, activeLayerId) {
  if (activeLayerId === baseLayer.id) return baseLayer;
  return oilLayers.find((layer) => layer.id === activeLayerId) || baseLayer;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MAX_OIL_LAYERS, canAddOilLayer, moveOilLayer, removeOilLayer, countLayerDrops, getSelectedLayer };
}

import { readFile } from 'node:fs/promises';

const rules = JSON.parse(await readFile(new URL('../references/nested-corners.json', import.meta.url), 'utf8'));
const length = n => Number.isFinite(n) && n >= 0;
const filled = s => typeof s === 'string' && !!s.trim();
// Suppress floating-point noise, never round derived values to the base scale.
const equal = (a, b) => Math.abs(a - b) < 1e-6;

export function checkNestedCorner(item, { missing, mismatch, definition }) {
  const { id, outerId, corner, relationship, actual: a = {} } = item;
  const pending = key => missing(id, 'nestedCorners.' + key);
  const fail = (key, actual, expected) => mismatch(id, 'nestedCorners.' + key, actual, expected);
  if (!filled(outerId) || outerId === id) pending('outerId');
  if (!rules.corners.includes(corner)) return pending('corner');
  if (!rules.relationships.includes(relationship)) return pending('relationship');
  if (!length(a?.innerRadius)) return pending('actual.innerRadius');

  function compareRadius(radius) {
    if (!equal(a.innerRadius, radius)) fail('innerRadius', a.innerRadius, radius);
  }
  function checkOwnShape() {
    if (!filled(item.reason)) pending('reason');
    if (relationship === 'capsule') {
      if (!length(a.height) || a.height === 0) return pending('actual.height');
      return compareRadius(a.height * rules.base.capsuleHeightRatio);
    }
    definition(item);
    if (!length(item.expected?.innerRadius)) return pending('expected.innerRadius');
    compareRadius(item.expected.innerRadius);
  }
  if (relationship !== 'continuous') return checkOwnShape();

  if (!rules.bases.includes(a.basis)) return pending('actual.basis');
  for (const key of ['outerRadius', 'strokeWidth', 'gapX', 'gapY']) {
    if (!length(a[key])) return pending('actual.' + key);
  }
  // Distances are measured inwards from the two edges meeting at this corner.
  const stroke = a.basis === 'padding' ? a.strokeWidth : 0;
  const x = a.gapX + stroke, y = a.gapY + stroke, R = a.outerRadius;
  if (Math.min(x, y) >= R) return checkOwnShape();
  const offset = {
    x: (x + a.innerRadius - R) * (corner.endsWith('Right') ? -1 : 1),
    y: (y + a.innerRadius - R) * (corner.startsWith('bottom') ? -1 : 1)
  };
  if (!equal(x, y)) {
    fail('insets', {x, y}, '先核对相邻两边内缩，等距后再计算内圆角');
  } else {
    if (x > R * rules.closeInsetRatio && !filled(item.reason)) pending('reason');
    compareRadius(R - x);
  }
  if (!equal(offset.x, 0) || !equal(offset.y, 0)) {
    fail('centerOffset', offset, {x:0, y:0});
  }
}

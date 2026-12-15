import { readFile } from 'node:fs/promises';

const rules = JSON.parse(await readFile(new URL('../references/component-usage.json', import.meta.url), 'utf8'));
const filled = value => typeof value === 'string' && Boolean(value.trim());
const buttons = new Set(['primary', 'secondary', 'outline']);

// One instance per report. Groups describe a single visible action area in one view/state.
export function createUsageCheck({ missing, mismatch }) {
  const primaries = new Map();
  return function check(item) {
    const { id, platform, module, rule, state, groupId, purpose, actual } = item;
    const pending = key => missing(id, 'componentUsage.' + key);
    if (!filled(purpose)) pending('purpose');
    if (!filled(module)) return pending('module');
    if (!['web', 'app', 'h5'].includes(platform)) return pending('platform');
    if (!filled(rule)) return pending('rule');
    const local = module === 'posting' && ['web','app'].includes(platform) &&
      Object.hasOwn(rules.posting, rule);
    const spec = local ? rules.posting[rule] :
      Object.hasOwn(rules.general, rule) ? rules.general[rule] : null;
    if (!spec || (spec.platform && spec.platform !== platform)) return pending('applicable rule');
    if (!filled(state) || !Object.hasOwn(spec.states, state) ||
        (state === 'hover' && platform !== 'web')) return pending('supported state');

    if (buttons.has(spec.role)) {
      if (!filled(groupId)) pending('groupId');
      else if (spec.role === 'primary' && filled(id)) {
        const key = JSON.stringify([module, platform, groupId]);
        const first = primaries.get(key);
        if (first && first !== id) mismatch(id, 'componentUsage.primaryGroup',
          { groupId, nodes: [first, id] }, '同一可见操作组最多一个主操作');
        else primaries.set(key, id);
      }
    }
    for (const [property, hex] of Object.entries(rules.styles[spec.states[state]])) {
      const value = actual?.[property];
      if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
        pending('actual.' + property);
        continue;
      }
      // A 10% blend over white can differ by a channel step after rasterization.
      const equal = spec.states[state] === 'toolTag' && ['fill','border'].includes(property)
        ? [1,3,5].every(i => Math.abs(parseInt(value.slice(i,i+2),16) - parseInt(hex.slice(i,i+2),16)) <= 1)
        : value.toUpperCase() === hex;
      if (!equal) mismatch(id, 'componentUsage.' + property, value, hex);
    }
  };
}

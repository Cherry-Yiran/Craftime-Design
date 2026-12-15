import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { checkNestedCorner } from './check-nested-corners.mjs';
import { createUsageCheck } from './check-component-usage.mjs';
import { checkTypographyRecords } from './check-typography.mjs';

const { geometry: iconGeometry } = JSON.parse(await readFile(new URL('../references/icon-rules.json', import.meta.url), 'utf8'));
const present = value => typeof value === 'string' && !!value.trim();
const equal = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
const categories = ['texts', 'icons', 'instances', 'protectedRegions', 'controlForegrounds', 'componentUsage', 'nestedCorners'];
const protectedIds = {navigation: '1336:145424', header: '1336:144845'};
const snapshotFields = ['structure', 'layout', 'style', 'text', 'bindings', 'reactions', 'ancestorEffects'];

export function checkDesignReadback(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Expected a readback object');
  const issues = [], pending = [], excluded = [];
  let checkedRecords = 0;
  const missing = (id, property) => pending.push({id: id ?? null, property});
  const mismatch = (id, property, actual, expected) => issues.push({id, property, actual, expected});
  const compare = (id, property, actual, expected) => {
    if (actual === undefined || expected === undefined || actual === null || expected === null) missing(id, property);
    else if (!equal(actual, expected)) mismatch(id, property, actual, expected);
  };
  const evidence = (item, screenshot = true) => {
    const id = item?.id;
    if (!present(id)) missing(id, 'id');
    for (const key of ['fileKey', 'nodeId', 'readAt']) if (!present(item?.evidence?.[key])) missing(id, `evidence.${key}`);
    if (item?.evidence?.nodeId && item.evidence.nodeId !== id) mismatch(id, 'evidence.nodeId', item.evidence.nodeId, id);
    if (screenshot && (!present(item?.screenshot?.reference) || item.screenshot.reviewed !== true)) missing(id, 'reviewed screenshot');
  };
  const definition = item => {
    for (const key of ['fileKey', 'nodeId', 'readAt']) if (!present(item.expected?.source?.[key])) missing(item.id, `expected.source.${key}`);
  };
  for (const key of ['targetFileKey', 'targetNodeId', 'readAt']) if (!present(input.scope?.[key])) missing(null, `scope.${key}`);
  if (input.scope?.fullPage === true) {
    for (const region of Object.keys(protectedIds)) {
      if (input.scope?.categories?.protectedRegions?.inScope !== true || !input.protectedRegions?.some(item => item?.region === region)) missing(null, `fullPage.${region}`);
    }
  }
  const checkUsage = createUsageCheck({ missing, mismatch });
  for (const category of categories) {
    const applicability = input.scope?.categories?.[category];
    // Older reports predate this evidence category and keep their original scope.
    if (['controlForegrounds', 'componentUsage', 'nestedCorners'].includes(category) && applicability === undefined && input[category] === undefined) continue;
    if (applicability?.inScope === false && present(applicability.reason)) {
      if (Array.isArray(input[category]) && input[category].length) mismatch(null, `${category}.scope`, 'records supplied for excluded category', 'no records');
      excluded.push({category, reason: applicability.reason}); continue;
    }
    if (applicability?.inScope !== true) missing(null, `${category}.applicability`);
    const records = input[category];
    if (!Array.isArray(records) || !records.length) { missing(null, `${category}.records`); continue; }
    for (const item of records) {
      checkedRecords++;
      if (!item || typeof item !== 'object') { missing(null, `${category}.record`); continue; }
      const id = item.id;
      evidence(item);
      const actual = item.actual ?? {}, expected = item.expected ?? {};
      if (category === 'componentUsage') checkUsage(item);
      if (category === 'nestedCorners') checkNestedCorner(item, {missing, mismatch, definition});
      if (category === 'controlForegrounds') {
        if (!present(item.state)) missing(id, 'controlForegrounds.state');
        const label = actual.label;
        const paints = actual.iconPaints;
        const validHex = paint => typeof paint?.hex === 'string' && /^#[0-9a-f]{6}$/i.test(paint.hex);
        const validOpacity = paint => Number.isFinite(paint?.opacity) && paint.opacity > 0 && paint.opacity <= 1;
        const checkPaint = (paint, name) => {
          if (!present(paint?.nodeId)) missing(id, name + '.nodeId');
          if (!validHex(paint)) missing(id, name + '.hex');
          if (!validOpacity(paint)) missing(id, name + '.opacity');
        };
        checkPaint(label, 'controlForegrounds.label');
        if (!Array.isArray(paints) || !paints.length) missing(id, 'controlForegrounds.iconPaints');
        else for (const [index, paint] of paints.entries()) {
          const name = 'controlForegrounds.iconPaints[' + index + ']';
          checkPaint(paint, name);
          if (validHex(label) && validHex(paint)) compare(id, name + '.hex', paint.hex.toUpperCase(), label.hex.toUpperCase());
          if (validOpacity(label) && validOpacity(paint) && Math.abs(label.opacity - paint.opacity) > 0.001) {
            mismatch(id, name + '.opacity', paint.opacity, label.opacity);
          }
        }
      }
      if (category === 'texts') {
        const semantic = checkTypographyRecords([item]);
        issues.push(...semantic.issues);
        pending.push(...semantic.pending);
        definition(item);
        compare(id, 'type', actual.type, 'TEXT');
        if (!present(expected.role)) missing(id, 'expected.role');
        if (!present(expected.styleId)) missing(id, 'expected.styleId');
        else compare(id, 'styleId', actual.styleId, expected.styleId);
        for (const property of ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing']) compare(id, property, actual[property], expected[property]);
        if (item.platform === 'web' && item.language === 'latin' && item.migration === 'current') compare(id, 'webLatinFont', actual.fontFamily, 'Open Sans');
        if (!present(item.platform) || !present(item.language) || !present(item.migration)) missing(id, 'platform/language/migration');
        if (item.migration === 'historical' && !present(item.historicalSource)) missing(id, 'historicalSource');
        // Mixed text must be expanded into individual segment records, never a guessed uniform style.
        if (actual.mixed === true) missing(id, 'separate styled segment records');
      }
      if (category === 'icons') {
        let official = false;
        try { const url = new URL(item.officialSource); official = url.protocol === 'https:' && ['www.mingcute.com', 'mingcute.com'].includes(url.hostname); } catch {}
        if (!present(item.officialSource)) missing(id, 'officialSource');
        else if (!official) mismatch(id, 'officialSource', item.officialSource, 'https://www.mingcute.com/');
        if (!present(item.iconName) || !present(item.assetRevision)) missing(id, 'iconName/assetRevision');
        if (!Number.isFinite(actual.finalWidth) || !Number.isFinite(actual.finalHeight)) missing(id, 'final size');
        else if (actual.finalWidth <= 0 || actual.finalHeight <= 0) mismatch(id, 'final size', [actual.finalWidth, actual.finalHeight], 'positive px dimensions');
        const { defaultPx, compactMessageActionPx } = iconGeometry.strokeWidthPolicy;
        const roleWidth = item.usage?.kind === 'compactMessageAction' ? compactMessageActionPx : defaultPx;
        const strokeWidth = Object.hasOwn(expected, 'strokeWidthPx') ? expected.strokeWidthPx : roleWidth;
        const validWidth = Number.isFinite(strokeWidth) && strokeWidth > 0;
        const contextual = validWidth && Math.abs(strokeWidth - defaultPx) > 0.001;
        if (!validWidth) mismatch(id, 'expected.strokeWidthPx', strokeWidth, 'positive px width');
        const variableName = Object.hasOwn(expected, 'strokeVariableName')
          ? expected.strokeVariableName
          : contextual ? undefined : 'icon/stroke-width';
        if (variableName !== null && !present(variableName)) missing(id, 'expected.strokeVariableName or explicit null');
        if ((contextual || variableName === null) && !present(expected.strokeWidthReason)) missing(id, 'expected.strokeWidthReason');
        if (!Array.isArray(actual.paths) || !actual.paths.length) missing(id, 'actual native paths');
        else for (const path of actual.paths) {
          compare(id, 'path.type', path.type, 'VECTOR');
          compare(id, 'path.editable', path.editable, true);
          if (!Number.isInteger(path.vectorPathsCount)) missing(id, 'vectorPathsCount');
          else if (path.vectorPathsCount < 1) mismatch(id, 'vectorPathsCount', path.vectorPathsCount, 'at least one path');
          if (!Array.isArray(path.strokes)) missing(id, 'path.strokes');
          else if (!path.strokes.some(paint => paint.type === 'SOLID' && paint.visible !== false && (paint.opacity ?? 1) > 0)) mismatch(id, 'visible real Stroke', path.strokes, 'visible SOLID stroke');
          if (!Array.isArray(path.openEndpointCaps)) missing(id, 'openEndpointCaps');
          else for (const [index, cap] of path.openEndpointCaps.entries()) {
            const property = 'openEndpointCaps[' + index + ']';
            if (!present(cap)) missing(id, property);
            else compare(id, property, cap, iconGeometry.openEndpointCap);
          }
          if (!Number.isFinite(path.effectiveStrokeWeightPx)) missing(id, 'effectiveStrokeWeightPx');
          else if (validWidth && Math.abs(path.effectiveStrokeWeightPx - strokeWidth) > 0.001) mismatch(id, 'effectiveStrokeWeightPx', path.effectiveStrokeWeightPx, strokeWidth);
          if (variableName === null) {
            for (const key of ['strokeVariableName', 'strokeVariableId']) {
              if (path[key] === undefined) missing(id, key);
              else if (path[key] !== null) mismatch(id, key, path[key], null);
            }
          } else if (present(variableName)) {
            compare(id, 'strokeVariableName', path.strokeVariableName, variableName);
            if (!present(path.strokeVariableId)) missing(id, 'strokeVariableId');
          }
        }
      }
      if (category === 'instances') {
        definition(item);
        compare(id, 'type', actual.type, 'INSTANCE');
        for (const property of ['mainComponentKey', 'sourceFileKey', 'platform', 'state']) {
          if (!present(expected[property])) missing(id, `expected.${property}`);
          else compare(id, property, actual[property], expected[property]);
        }
        if (!present(actual.mainComponentId)) missing(id, 'mainComponentId');
      }
      if (category === 'protectedRegions') {
        if (!Object.hasOwn(protectedIds, item.region)) { missing(id, 'known region (navigation/header)'); continue; }
        compare(id, 'sourceFileKey', item.sourceFileKey, 'RFpf6Kksqu6SFsnjxjIn5l');
        compare(id, 'sourceNodeId', item.sourceNodeId, protectedIds[item.region]);
        for (const field of snapshotFields) compare(id, `snapshot.${field}`, item.after?.[field], item.before?.[field]);
        if (!present(item.beforeScreenshot?.reference) || item.beforeScreenshot.reviewed !== true) missing(id, 'reviewed before screenshot');
      }
    }
  }
  // No whole-page claim: coverage is declared by the caller and independently reviewed.
  return {status: issues.length ? '有偏差' : pending.length || !checkedRecords ? '待验证' : '通过', checkedRecords, issues, pending, excluded,
    scope: 'Provided records only. No live Figma read, completeness audit, screenshot rendering, prototype test or whole-page approval is performed by this tool.'};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { process.stderr.write('Usage: node check-design-readback.mjs /absolute/path/to/readback.json\n'); process.exitCode = 2; }
  else { const result = checkDesignReadback(JSON.parse(await readFile(process.argv[2], 'utf8'))); process.stdout.write(JSON.stringify(result, null, 2) + '\n'); process.exitCode = result.status === '通过' ? 0 : 1; }
}

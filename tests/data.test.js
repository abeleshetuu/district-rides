import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseCSV,
  stats,
  filterRows,
  monthly,
  weatherSummary,
  sortRows,
  exportCSV,
} from '../src/data.js';
const csv = fs.readFileSync(new URL('../public/bikeshare.csv', import.meta.url), 'utf8');
const { rows, columns } = parseCSV(csv);
test('dimensions and headline KPIs', () => {
  assert.equal(rows.length, 731);
  assert.equal(columns, 16);
  const x = stats(rows);
  assert.equal(x.total, 3292679);
  assert.equal(x.registered, 2672662);
  assert.equal(x.casual, 620017);
  assert.equal(x.peak, 8714);
  assert.ok(Math.abs(x.average - 4504.3488) < 0.01);
});
test('weather and day type filter reconciliation', () => {
  for (const [weather, n, total] of [
    ['1', 463, 2257952],
    ['2', 247, 996858],
    ['3', 21, 37869],
  ]) {
    const r = filterRows(rows, { weather });
    assert.equal(r.length, n);
    assert.equal(stats(r).total, total);
  }
  for (const [work, n, total] of [
    ['1', 500, 2292410],
    ['0', 231, 1000269],
  ]) {
    const r = filterRows(rows, { work });
    assert.equal(r.length, n);
    assert.equal(stats(r).total, total);
  }
});
test('date bounds inclusive, reset equivalent, empty results', () => {
  assert.equal(filterRows(rows, { start: '2011-01-01', end: '2011-01-01' }).length, 1);
  assert.equal(filterRows(rows, {}).length, 731);
  assert.equal(filterRows(rows, { start: '2020-01-01' }).length, 0);
});
test('aggregations and sorting', () => {
  assert.equal(
    monthly(rows).reduce((s, x) => s + x.rentals, 0),
    3292679,
  );
  assert.equal(
    weatherSummary(rows).reduce((s, x) => s + x.total, 0),
    3292679,
  );
  assert.equal(sortRows(rows, 'cnt', 'desc')[0].cnt, 8714);
  assert.equal(sortRows(rows, 'cnt', 'asc')[0].cnt, 22);
});
test('export preserves 16 columns and 731 records', () => {
  const exported = exportCSV(rows);
  assert.equal(exported.trim().split('\r\n').length, 732);
  assert.equal(parseCSV(exported).rows.length, 731);
});
test('friendly invalid CSV validation', () => {
  assert.throws(() => parseCSV('a,b\n1,2'), /Missing required columns/);
  assert.throws(
    () => parseCSV(csv.replace('331,654,985', '331,654,999')),
    /Rental counts do not add up/,
  );
});

import { compareWeather } from '../src/data.js';
test('combined filters match an independent count and survive a CSV round trip', () => {
  const matches = filterRows(rows, { weather: '3', work: '1' });
  assert.equal(matches.length, 16);
  assert.equal(stats(matches).total, 28792);
  assert.deepEqual(parseCSV(exportCSV(matches)).rows, matches);
});
test('weather comparison includes the sample size and does not divide by zero', () => {
  const { change, wet, clear } = compareWeather(weatherSummary(rows));
  assert.equal(Math.round(change), -63);
  assert.equal(wet.days, 21);
  assert.equal(clear.days, 463);
  assert.equal(compareWeather([wet]), null);
  assert.equal(compareWeather([wet, { ...clear, average: 0 }]), null);
});
test('duplicate and impossible dates cannot inflate totals', () => {
  assert.throws(() => parseCSV(csv.replace('2011-01-01', '2011-02-30')), /Invalid date/);
  assert.throws(() => parseCSV(csv.replace('2011-01-02', '2011-01-01')), /Duplicate/);
});
test('negative rentals are rejected even if the sum is valid', () => {
  assert.throws(() => parseCSV(csv.replace('331,654,985', '-1,986,985')), /Invalid rental count/);
});

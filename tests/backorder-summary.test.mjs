import test from 'node:test';
import assert from 'node:assert/strict';
import { getBackorderLineData, getBackorderSummary } from '../lib/data/backorderSummary.mjs';

const rows = [
  { line: 'pipa', category: 'POWER', velocity: 'Fast', boTon: 10 },
  { line: 'pipa', category: 'QUAD', velocity: 'Slow', boTon: 5 },
  { line: 'fitting', category: 'POWER', velocity: 'Fast', boTon: 3 },
  { line: 'selang', category: 'SELANG', velocity: 'Slow', boTon: 2 },
];

test('all product lines include every row while individual selections remain filtered', () => {
  assert.deepEqual(getBackorderLineData(rows, 'all').map((row) => row.boTon), [10, 5, 3, 2]);
  assert.deepEqual(getBackorderLineData(rows, 'fitting'), [rows[2]]);
  assert.deepEqual(getBackorderLineData(rows, 'selang'), [rows[3]]);
  assert.deepEqual(getBackorderLineData([], 'all'), []);
});

test('summarizes backorder volume by product line, not category', () => {
  const summary = getBackorderSummary(rows);
  assert.equal(summary.total, 20);
  assert.deepEqual(summary.cards.map(({ title, value }) => [title, value]), [
    ['Pipa', 15], ['Fitting', 3], ['Selang', 2],
  ]);
});

test('applies the SKU filter across lines and retains zero-value cards', () => {
  const summary = getBackorderSummary(rows, 'Fast');
  assert.equal(summary.total, 13);
  assert.deepEqual(summary.cards.map(({ value }) => value), [10, 3, 0]);
  assert.deepEqual(getBackorderSummary([], 'Fast').cards.map(({ value }) => value), [0, 0, 0]);
});

test('includes other product lines in the overall total', () => {
  const summary = getBackorderSummary([{ line: 'unknown', velocity: 'Fast', boTon: 4 }]);
  assert.equal(summary.total, 4);
  assert.deepEqual(summary.cards.map(({ value }) => value), [0, 0, 0]);
});

test('summarizes a single product line by product family', () => {
  const summary = getBackorderSummary([
    ...rows,
    { line: 'pipa', category: 'QUAD', velocity: 'Fast', boTon: 7 },
    { line: 'pipa', velocity: 'Fast', boTon: 1 },
  ], 'all', 'pipa');
  assert.equal(summary.total, 23);
  assert.deepEqual(summary.cards.map(({ title, value, icon }) => [title, value, icon]), [
    ['QUAD', 12, 'view_in_ar'], ['POWER', 10, 'power'], ['UNCATEGORIZED', 1, 'category'],
  ]);
});

test('applies the SKU filter within a single product line', () => {
  const summary = getBackorderSummary(rows, 'Slow', 'pipa');
  assert.equal(summary.total, 5);
  assert.deepEqual(summary.cards.map(({ title, value }) => [title, value]), [['QUAD', 5]]);
  assert.deepEqual(getBackorderSummary(rows, 'all', 'selang').cards.map(({ title }) => title), ['SELANG']);
});

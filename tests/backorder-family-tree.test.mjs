import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackorderFamilyTree, familyNodeIds, visibleFamilyNodes } from '../lib/data/backorderFamilyTree.mjs';

const rows = [
  { id: 'a', plant: 'IPW', line: 'pipa', category: 'QUAD', skuType: 'D', velocity: 'Slow', desc: 'Quad D', boTon: 2 },
  { id: 'b', plant: 'IPW', line: 'pipa', category: 'POWER MAX', skuType: 'C', velocity: 'Fast', desc: 'Pow Max C', boTon: 15.5 },
  { id: 'c', plant: 'IPC', line: 'pipa', category: 'POWER MAX', skuType: 'AW', velocity: 'Fast', desc: 'Pow Max AW', boTon: 4 },
  { id: 'd', plant: 'IPC', line: 'pipa', category: 'POWER MAX', skuType: 'C', velocity: '02_Moderate', desc: 'Pow Max C2', boTon: 1 },
  { id: 'e', plant: 'IPC', line: 'selang', category: 'SELANG', skuType: '', velocity: 'Fast', desc: 'Selang', boTon: 3 },
  { id: 'f', plant: 'IPW', line: 'fitting', category: 'POWER', skuType: 'Gutter', velocity: 'Fast', desc: 'Gutter', boTon: 1 },
];

test('groups by line, family, SKU type and SKU status with plant totals', () => {
  const tree = buildBackorderFamilyTree(rows);
  assert.deepEqual(tree.map((n) => [n.label, n.total]), [['Pipa', 22.5], ['Fitting', 1], ['Selang', 3]]);

  const pipa = tree[0];
  assert.deepEqual(pipa.byPlant, { IPW: 17.5, IPC: 5 });
  assert.deepEqual(pipa.children.map((n) => n.label), ['Power Max', 'Quad']);

  const powerMax = pipa.children[0];
  assert.deepEqual(powerMax.children.map((n) => [n.label, n.total]), [['AW', 4], ['C', 16.5]]);
  assert.deepEqual(powerMax.children[1].children.map((n) => n.label), ['Fast', 'Moderate']);
  assert.equal(powerMax.children[1].children[0].children[0].label, 'Pow Max C');

  assert.equal(tree[1].children[0].children[0].label, 'Gutter');
  assert.equal(tree[2].children[0].children[0].label, 'Tanpa Tipe');
});

test('only lists nodes under expanded parents', () => {
  const tree = buildBackorderFamilyTree(rows);
  assert.equal(visibleFamilyNodes(tree, new Set()).length, 3);
  const opened = visibleFamilyNodes(tree, new Set(familyNodeIds(tree, 1)));
  assert.deepEqual(opened.slice(0, 5).map((n) => n.level), [0, 1, 2, 2, 1]);
  assert.equal(visibleFamilyNodes(tree, new Set(familyNodeIds(tree))).length, 3 + 4 + 5 + 6 + 6);
});

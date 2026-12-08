import test from 'node:test';
import assert from 'node:assert/strict';
import { withUnavailableSelang } from '../lib/data/productionCategories.mjs';

test('IPW gets an unavailable Selang card without changing the original categories', () => {
  const categories = [{ key: 'pipa' }, { key: 'fitting' }];
  const placeholder = { key: 'selang', unavailable: true };
  const result = withUnavailableSelang('wotan', categories, (item) => item.key === 'selang', placeholder);

  assert.deepEqual(result, [...categories, placeholder]);
  assert.equal(categories.length, 2);
});

test('existing Selang data and other factories are unchanged', () => {
  const hasSelang = [{ key: 'pipa' }, { key: 'selang', actual: 10 }];
  const noSelang = [{ key: 'pipa' }];
  const isSelang = (item) => item.key === 'selang';
  const placeholder = { key: 'selang', unavailable: true };

  assert.strictEqual(withUnavailableSelang('wotan', hasSelang, isSelang, placeholder), hasSelang);
  assert.strictEqual(withUnavailableSelang('cirebon', noSelang, isSelang, placeholder), noSelang);
  assert.strictEqual(withUnavailableSelang('all', noSelang, isSelang, placeholder), noSelang);
});
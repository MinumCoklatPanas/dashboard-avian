const PRODUCT_LINES = [
  { line: 'pipa', title: 'Pipa', icon: 'precision_manufacturing' },
  { line: 'fitting', title: 'Fitting', icon: 'grid_view' },
  { line: 'selang', title: 'Selang', icon: 'water' },
];

export function getBackorderLineData(rows, line) {
  return rows
    .filter((row) => line === 'all' || row.line === line)
    .sort((a, b) => b.boTon - a.boTon);
}

export function iconByCategory(category) {
  const normalized = String(category || '').trim().toUpperCase();
  if (normalized === 'POWER') return 'power';
  if (normalized === 'POWER MAX') return 'bolt';
  if (normalized === 'QUAD') return 'view_in_ar';
  if (normalized === 'SELANG') return 'water';
  return 'category';
}

function summarizeByLine(rows) {
  const cards = PRODUCT_LINES.map((line) => ({ ...line, key: line.line, value: 0 }));
  const cardsByLine = new Map(cards.map((card) => [card.line, card]));

  for (const row of rows) {
    const card = cardsByLine.get(row.line);
    if (card) card.value += row.boTon;
  }

  return cards;
}

function summarizeByFamily(rows) {
  const cardsByFamily = new Map();

  for (const row of rows) {
    const family = row.category || 'UNCATEGORIZED';
    const card = cardsByFamily.get(family) || { key: family, title: family, icon: iconByCategory(family), value: 0 };
    card.value += row.boTon;
    cardsByFamily.set(family, card);
  }

  return Array.from(cardsByFamily.values()).sort((a, b) => b.value - a.value || a.title.localeCompare(b.title));
}

// With line 'all', one card per product line; with a single line, one card per product family (Family Produk) in it.
export function getBackorderSummary(rows, velocity = 'all', line = 'all') {
  const selectedRows = rows.filter((row) => (
    (velocity === 'all' || row.velocity === velocity)
    && (line === 'all' || row.line === line)
  ));
  const total = selectedRows.reduce((sum, row) => sum + row.boTon, 0);
  const cards = line === 'all' ? summarizeByLine(selectedRows) : summarizeByFamily(selectedRows);

  return { total, cards };
}

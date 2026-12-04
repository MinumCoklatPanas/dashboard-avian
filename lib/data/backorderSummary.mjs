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

export function getBackorderSummary(rows, velocity = 'all') {
  const cards = PRODUCT_LINES.map((line) => ({ ...line, value: 0 }));
  const cardsByLine = new Map(cards.map((card) => [card.line, card]));
  let total = 0;

  for (const row of rows) {
    if (velocity !== 'all' && row.velocity !== velocity) continue;
    total += row.boTon;
    const card = cardsByLine.get(row.line);
    if (card) card.value += row.boTon;
  }

  return { total, cards };
}
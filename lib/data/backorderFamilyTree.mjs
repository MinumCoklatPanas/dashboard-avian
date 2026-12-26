// Builds the "BO Family & Tipe SKU" tree: Lini Produk > Family > Tipe SKU > status SKU > item.
// Each node carries its total back order and the split per plant (Branch code, e.g. IPW / IPC).

const LINE_ORDER = ['pipa', 'fitting', 'selang'];
const FAMILY_ORDER = ['POWER', 'POWER MAX', 'QUAD', 'SELANG'];
const VELOCITY_ORDER = ['fast', 'moderate', 'mod', 'slow'];
const SKU_TYPE_ORDER = ['AW', 'D', 'C', 'GUTTER', 'SUPERFLEX', 'DOFF'];
export const NO_SKU_TYPE_LABEL = 'Tanpa Tipe';

function titleCase(value) {
  return String(value)
    .toLowerCase()
    .replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
}

function velocityKey(value) {
  // The API sends "Fast"; older data used "01_Fast" / "02_Moderate".
  return String(value || '').trim().replace(/^\d+_/, '').toLowerCase();
}

function rankBy(order) {
  return (key) => {
    const index = order.indexOf(key);
    return index === -1 ? order.length : index;
  };
}

const lineRank = rankBy(LINE_ORDER);
const familyRank = rankBy(FAMILY_ORDER);
const velocityRank = rankBy(VELOCITY_ORDER);
const skuTypeRank = rankBy(SKU_TYPE_ORDER);

function byRankThenLabel(rank) {
  return (a, b) => rank(a.sortKey) - rank(b.sortKey) || a.label.localeCompare(b.label);
}

function byTotalDesc(a, b) {
  return b.total - a.total || a.label.localeCompare(b.label);
}

function groupRows(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

function makeNode(id, label, level, rows, children = []) {
  const byPlant = {};
  let total = 0;
  for (const row of rows) {
    const ton = Number(row.boTon) || 0;
    total += ton;
    byPlant[row.plant] = (byPlant[row.plant] || 0) + ton;
  }
  return { id, label, level, total, byPlant, children };
}

function velocityLabel(value) {
  const key = velocityKey(value);
  if (!key) return '-';
  if (key === 'mod') return 'Moderate';
  return titleCase(key);
}

export function buildBackorderFamilyTree(rows) {
  const lines = groupRows(rows, (row) => row.line || 'unknown');

  const tree = [...lines].map(([line, lineRows]) => {
    const lineId = line;
    const families = [...groupRows(lineRows, (row) => row.category || 'UNCATEGORIZED')].map(([family, familyRows]) => {
      const familyId = `${lineId}/${family}`;
      const types = [...groupRows(familyRows, (row) => String(row.skuType || '').trim().toUpperCase())].map(([type, typeRows]) => {
        const typeId = `${familyId}/${type}`;
        const label = type ? (type.length <= 2 ? type : titleCase(type)) : NO_SKU_TYPE_LABEL;
        const statuses = [...groupRows(typeRows, (row) => velocityKey(row.velocity))].map(([status, statusRows]) => {
          const statusId = `${typeId}/${status}`;
          const items = statusRows
            .map((row, index) => makeNode(`${statusId}/${row.id ?? index}`, row.desc || row.itemNo || '-', 4, [row]))
            .sort(byTotalDesc);
          return { ...makeNode(statusId, velocityLabel(status), 3, statusRows, items), sortKey: status };
        }).sort(byRankThenLabel(velocityRank));
        return { ...makeNode(typeId, label, 2, typeRows, statuses), sortKey: type };
      }).sort(byRankThenLabel(skuTypeRank));
      return { ...makeNode(familyId, titleCase(family), 1, familyRows, types), sortKey: family };
    }).sort(byRankThenLabel(familyRank));
    return { ...makeNode(lineId, titleCase(line), 0, lineRows, families), sortKey: line };
  }).sort(byRankThenLabel(lineRank));

  return stripSortKeys(tree);
}

function stripSortKeys(nodes) {
  return nodes.map(({ sortKey, children, ...node }) => ({ ...node, children: stripSortKeys(children) }));
}

// Depth-first list of the nodes whose ancestors are all expanded.
export function visibleFamilyNodes(tree, expanded) {
  const result = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      result.push(node);
      if (node.children.length && expanded.has(node.id)) walk(node.children);
    }
  };
  walk(tree);
  return result;
}

export function familyNodeIds(tree, maxLevel = Infinity) {
  const ids = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.children.length && node.level <= maxLevel) ids.push(node.id);
      walk(node.children);
    }
  };
  walk(tree);
  return ids;
}

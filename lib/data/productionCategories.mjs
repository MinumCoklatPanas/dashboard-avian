// IPW does not currently have Selang data, but its dashboard should retain the card.
export function withUnavailableSelang(factory, items, isSelang, placeholder) {
  return factory === 'wotan' && !items.some(isSelang) ? [...items, placeholder] : items;
}
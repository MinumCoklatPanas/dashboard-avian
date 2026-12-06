export function jakartaBackorderToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function backorderDateForPeriod(period, today = jakartaBackorderToday()) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || period.slice(0, 4) === '0000' || period > today.slice(0, 7)) {
    throw new RangeError('Invalid or future backorder period');
  }
  if (period === today.slice(0, 7)) return today;
  const [year, month] = period.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month, 0);
  return `${period}-${String(date.getUTCDate()).padStart(2, '0')}`;
}
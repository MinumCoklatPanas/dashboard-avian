const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

export function jakartaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function dateAtUtc(value) {
  return new Date(`${value}T00:00:00Z`);
}

function dateString(date) {
  return date.toISOString().slice(0, 10);
}

export function formatProductionDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]} ${year}`;
}

export function previousDay(value) {
  const date = dateAtUtc(value);
  date.setUTCDate(date.getUTCDate() - 1);
  return dateString(date);
}

export function productionWeeks(today) {
  const cursor = dateAtUtc(today);
  cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  return Array.from({ length: 53 }, () => {
    const start = dateString(cursor);
    const endDate = new Date(cursor);
    endDate.setUTCDate(endDate.getUTCDate() + 6);
    const end = dateString(endDate) > today ? today : dateString(endDate);
    const isoDate = new Date(cursor);
    isoDate.setUTCDate(isoDate.getUTCDate() + 3);
    const yearStart = new Date(Date.UTC(isoDate.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((isoDate - yearStart) / 86400000) + 1) / 7);
    cursor.setUTCDate(cursor.getUTCDate() - 7);
    return { value: start, label: `W${week} : ${formatProductionDate(start)} - ${formatProductionDate(end)}` };
  }).filter((week) => week.value >= '2023-01-01');
}

export function productionMonths(year, today) {
  const lastMonth = Number(year) === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12;
  return MONTHS.slice(0, lastMonth).map((label, index) => ({ value: String(index + 1).padStart(2, '0'), label }));
}

export function productionYears(today) {
  const currentYear = Number(today.slice(0, 4));
  return Array.from({ length: Math.max(0, currentYear - 2023 + 1) }, (_, index) => String(currentYear - index));
}

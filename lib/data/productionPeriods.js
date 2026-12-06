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

function firstDayOfMonth(value) {
  return `${value.slice(0, 8)}01`;
}

function isoWeekNumber(value) {
  const date = dateAtUtc(value);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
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
  const minDate = '2023-01-01';
  const options = [];

  let end = today;
  while (end >= minDate) {
    const endDate = dateAtUtc(end);
    const monday = new Date(endDate);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const mondayIso = dateString(monday);

    const monthStart = firstDayOfMonth(end);
    const start = mondayIso > monthStart ? mondayIso : monthStart;
    const week = isoWeekNumber(end);

    options.push({
      value: start,
      label: `W${week} : ${formatProductionDate(start)} - ${formatProductionDate(end)}`,
    });

    end = previousDay(start);
  }

  return options;
}

export function productionMonths(year, today) {
  const lastMonth = Number(year) === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12;
  return MONTHS.slice(0, lastMonth).map((label, index) => ({ value: String(index + 1).padStart(2, '0'), label }));
}

export function productionYears(today) {
  const currentYear = Number(today.slice(0, 4));
  return Array.from({ length: Math.max(0, currentYear - 2023 + 1) }, (_, index) => String(currentYear - index));
}

export const COLUMNS = [
  'instant',
  'dteday',
  'season',
  'yr',
  'mnth',
  'holiday',
  'weekday',
  'workingday',
  'weathersit',
  'temp',
  'atemp',
  'hum',
  'windspeed',
  'casual',
  'registered',
  'cnt',
];
export const WEATHER = {
  1: 'Clear / partly cloudy',
  2: 'Misty / cloudy',
  3: 'Light rain / snow',
  4: 'Severe weather',
};
export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export function parseCSV(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  if (lines.length < 2)
    throw Error('This CSV has no data rows. Upload the Capital Bikeshare daily CSV.');
  function split(line) {
    const out = [];
    let v = '',
      q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (q && line[i + 1] === '"') {
          v += '"';
          i++;
        } else q = !q;
      } else if (c === ',' && !q) {
        out.push(v);
        v = '';
      } else v += c;
    }
    if (q) throw Error('The CSV contains an unclosed quotation mark.');
    out.push(v);
    return out;
  }
  const headers = split(lines[0]).map((s) => s.trim());
  const missing = COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length) throw Error(`Missing required columns: ${missing.join(', ')}.`);
  if (headers.length !== 16)
    throw Error(
      `Expected 16 columns, but found ${headers.length}. Please upload the original daily dataset.`,
    );
  const dates = new Set();
  const rows = lines
    .slice(1)
    .filter((x) => x.trim())
    .map((line, i) => {
      const values = split(line);
      if (values.length !== headers.length)
        throw Error(`Row ${i + 2} has ${values.length} columns instead of ${headers.length}.`);
      const raw = Object.fromEntries(headers.map((h, j) => [h, values[j].trim()]));
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(raw.dteday) ||
        Number.isNaN(Date.parse(raw.dteday + 'T00:00:00Z')) ||
        new Date(raw.dteday + 'T00:00:00Z').toISOString().slice(0, 10) !== raw.dteday
      )
        throw Error(`Invalid date on row ${i + 2}.`);
      if (dates.has(raw.dteday)) throw Error(`Duplicate date on row ${i + 2}.`);
      dates.add(raw.dteday);
      const o = { ...raw };
      for (const k of COLUMNS.filter((x) => x !== 'dteday')) {
        if (raw[k] === '' || !Number.isFinite(Number(raw[k])))
          throw Error(`Invalid number in ${k}, row ${i + 2}.`);
        o[k] = Number(raw[k]);
      }
      if (![o.registered, o.casual, o.cnt].every((n) => Number.isSafeInteger(n) && n >= 0))
        throw Error(`Invalid rental count on row ${i + 2}.`);
      if (!Number.isInteger(o.weekday) || o.weekday < 0 || o.weekday > 6)
        throw Error(`Invalid weekday on row ${i + 2}.`);
      if (o.cnt !== o.casual + o.registered)
        throw Error(`Rental counts do not add up on row ${i + 2}.`);
      if (![1, 2, 3, 4].includes(o.weathersit) || ![0, 1].includes(o.workingday))
        throw Error(`Invalid weather or working-day code on row ${i + 2}.`);
      return o;
    });
  if (!rows.length) throw Error('No valid data rows found.');
  return { rows, columns: headers.length };
}
export function filterRows(rows, { start = '', end = '', weather = 'all', work = 'all' } = {}) {
  return rows.filter(
    (r) =>
      (!start || r.dteday >= start) &&
      (!end || r.dteday <= end) &&
      (weather === 'all' || String(r.weathersit) === weather) &&
      (work === 'all' || String(r.workingday) === work),
  );
}
export function stats(rows) {
  const total = rows.reduce((s, r) => s + r.cnt, 0),
    registered = rows.reduce((s, r) => s + r.registered, 0),
    casual = rows.reduce((s, r) => s + r.casual, 0);
  return {
    days: rows.length,
    total,
    registered,
    casual,
    average: rows.length ? total / rows.length : 0,
    peak: rows.length ? rows.reduce((peak, row) => Math.max(peak, row.cnt), 0) : 0,
    registeredPct: total ? (100 * registered) / total : 0,
  };
}
export function monthly(rows) {
  const map = new Map();
  for (const r of rows) {
    const key = r.dteday.slice(0, 7),
      v = map.get(key) || { month: key, rentals: 0, registered: 0, casual: 0, days: 0 };
    v.rentals += r.cnt;
    v.registered += r.registered;
    v.casual += r.casual;
    v.days++;
    map.set(key, v);
  }
  return [...map.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((x) => ({ ...x, average: x.rentals / x.days }));
}
export function weatherSummary(rows) {
  const m = new Map();
  for (const r of rows) {
    const v = m.get(r.weathersit) || {
      name: WEATHER[r.weathersit],
      code: r.weathersit,
      total: 0,
      days: 0,
    };
    v.total += r.cnt;
    v.days++;
    m.set(r.weathersit, v);
  }
  return [...m.values()]
    .sort((a, b) => a.code - b.code)
    .map((x) => ({ ...x, average: x.total / x.days }));
}
export function sortRows(rows, key, dir) {
  return [...rows].sort((a, b) => {
    const x = a[key],
      y = b[key];
    return (
      (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) *
      (dir === 'asc' ? 1 : -1)
    );
  });
}
export function exportCSV(rows) {
  return (
    [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((k) => r[k]).join(','))].join('\r\n') +
    '\r\n'
  );
}

// The comparison uses the selected sample; 0 clear rentals leaves the ratio undefined.
export function compareWeather(groups) {
  const clear = groups.find((g) => g.code === 1);
  const wet = groups.find((g) => g.code === 3);
  if (!clear || !wet || clear.average === 0) return null;
  return { clear, wet, change: 100 * (wet.average / clear.average - 1) };
}

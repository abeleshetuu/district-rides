import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Bike,
  Upload,
  Download,
  RotateCcw,
  Search,
  CloudSun,
  CalendarDays,
  Users,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  parseCSV,
  compareWeather,
  filterRows,
  stats,
  monthly,
  weatherSummary,
  sortRows,
  exportCSV,
  WEATHER,
  COLUMNS,
  WEEKDAYS,
} from './data';
import './style.css';
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pct = (n) => n.toFixed(1) + '%';
const COLORS = ['#14776f', '#a8d7cf'];
const tip = {
  contentStyle: { borderRadius: 12, border: '1px solid #dae9e6', fontSize: 13 },
  formatter: (v) =>
    typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) : v,
};
function App() {
  const [data, setData] = useState([]),
    [loaded, setLoaded] = useState(false),
    [uploadInfo, setUploadInfo] = useState(''),
    [error, setError] = useState(''),
    [start, setStart] = useState(''),
    [end, setEnd] = useState(''),
    [weather, setWeather] = useState('all'),
    [work, setWork] = useState('all'),
    [search, setSearch] = useState(''),
    [sort, setSort] = useState({ key: 'dteday', dir: 'asc' }),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const fileRef = useRef(null);
  const loadId = useRef(0);
  const load = useCallback((text, name) => {
    try {
      const result = parseCSV(text);
      setSort({ key: 'dteday', dir: 'asc' });
      setData(result.rows);
      setLoaded(true);
      setError('');
      setStart('');
      setEnd('');
      setWeather('all');
      setWork('all');
      setSearch('');
      setPage(1);
      setUploadInfo(
        name === 'Capital Bikeshare dataset'
          ? ''
          : `${name}: ${result.rows.length.toLocaleString()} rows and ${result.columns} columns loaded successfully.`,
      );
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    const id = ++loadId.current;
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}bikeshare.csv`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok)
          throw Error('The bundled CSV could not be loaded. Please upload the file manually.');
        return r.text();
      })
      .then((t) => {
        if (id === loadId.current) load(t, 'Capital Bikeshare dataset');
      })
      .catch((e) => {
        if (id === loadId.current && e.name !== 'AbortError') setError(e.message);
      });
    return () => controller.abort();
  }, [load]);
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please choose a .csv file. Your existing dashboard data has been kept.');
      e.target.value = '';
      return;
    }
    if (file.size > 15_000_000) {
      setError('This file is too large (15 MB maximum). Your existing data has been kept.');
      e.target.value = '';
      return;
    }
    const id = ++loadId.current;
    try {
      const content = await file.text();
      if (id === loadId.current) load(content, file.name);
    } catch {
      if (id === loadId.current) setError('Could not read this file. Please try a different CSV.');
    }
    e.target.value = '';
  };
  const invalidRange = !!(start && end && start > end);
  const filtered = useMemo(
    () => (invalidRange ? [] : filterRows(data, { start, end, weather, work })),
    [data, start, end, weather, work, invalidRange],
  );
  const summary = useMemo(() => stats(filtered), [filtered]);
  const trend = useMemo(() => monthly(filtered), [filtered]);
  const byWeather = useMemo(() => weatherSummary(filtered), [filtered]);
  const rider = useMemo(
    () => [
      { name: 'Registered', value: summary.registered },
      { name: 'Casual', value: summary.casual },
    ],
    [summary],
  );
  const searched = useMemo(
    () =>
      filtered.filter((r) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          COLUMNS.some((k) => String(r[k]).toLowerCase().includes(q)) ||
          WEATHER[r.weathersit].toLowerCase().includes(q) ||
          WEEKDAYS[r.weekday].toLowerCase().includes(q)
        );
      }),
    [filtered, search],
  );
  const sorted = useMemo(() => sortRows(searched, sort.key, sort.dir), [searched, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = useMemo(
    () => sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sorted, currentPage, pageSize],
  );
  const reset = useCallback(() => {
    setStart('');
    setEnd('');
    setWeather('all');
    setWork('all');
    setSearch('');
    setSort({ key: 'dteday', dir: 'asc' });
    setPage(1);
  }, []);
  const update = (setter) => (v) => {
    setter(v);
    setPage(1);
  };
  const doSort = (k) => {
    setSort((s) => ({ key: k, dir: s.key === k && s.dir === 'asc' ? 'desc' : 'asc' }));
    setPage(1);
  };
  const download = () => {
    const csv = exportCSV(sorted);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'district-rides-filtered.csv';
    a.click();
    URL.revokeObjectURL(url);
  };
  const insights = useMemo(() => {
    if (!filtered.length) return [];
    const comparison = compareWeather(byWeather);
    const out = [
      `Across ${fmt(summary.days)} matching days, riders made ${fmt(summary.total)} trips—an average of ${fmt(summary.average)} rentals per day.`,
      `Registered riders account for ${pct(summary.registeredPct)} of rentals in the current selection (${fmt(summary.registered)} trips).`,
    ];
    if (comparison) {
      const { change, clear, wet } = comparison;
      const delta =
        change === 0
          ? 'the same as'
          : pct(Math.abs(change)) + (change < 0 ? ' lower than' : ' higher than');
      out.push(
        `Light rain or snow averaged ${fmt(wet.average)} rentals per day, ${delta} clear or partly cloudy conditions. This comparison covers ${wet.days} wet and ${clear.days} clear or partly cloudy days.`,
      );
    }
    if (trend.length) {
      const top = [...trend].sort((a, b) => b.average - a.average)[0];
      out.push(
        `The busiest month in the selected period is ${top.month}, averaging ${fmt(top.average)} daily rentals.`,
      );
    }
    return out;
  }, [filtered, summary, byWeather, trend]);
  return (
    <div className="app">
      <header className="hero">
        <div className="hero-title">
          <div className="logo">
            <Bike size={27} />
          </div>
          <div>
            <h1>District Rides</h1>
            <p>Capital Bikeshare · Washington, DC</p>
          </div>
        </div>
        <div className="hero-bottom">
          <button className="upload" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Upload CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={handleFile} />
        </div>
      </header>
      <main>
        {uploadInfo && (
          <div className="notice success" role="status">
            <CheckCircle2 size={18} />
            {uploadInfo}
          </div>
        )}
        {error && (
          <div className="notice failure" role="alert">
            <AlertCircle size={18} />
            {error}
            <button onClick={() => setError('')} aria-label="Dismiss error">
              ×
            </button>
          </div>
        )}
        <section className="filters" aria-label="Dashboard filters">
          <div className="section-heading">
            <div>
              <h2>Trip explorer</h2>
              <p>Compare daily demand by date, weather and work schedule.</p>
            </div>
            <button className="secondary" onClick={reset}>
              <RotateCcw size={15} /> Reset filters
            </button>
          </div>
          <div className="filter-grid">
            <label>
              Start date
              <input type="date" value={start} onChange={(e) => update(setStart)(e.target.value)} />
            </label>
            <label>
              End date
              <input type="date" value={end} onChange={(e) => update(setEnd)(e.target.value)} />
            </label>
            <label>
              Weather
              <select value={weather} onChange={(e) => update(setWeather)(e.target.value)}>
                <option value="all">All weather</option>
                {Object.entries(WEATHER).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Day type
              <select value={work} onChange={(e) => update(setWork)(e.target.value)}>
                <option value="all">All days</option>
                <option value="1">Working days</option>
                <option value="0">Nonworking days</option>
              </select>
            </label>
          </div>
        </section>
        {invalidRange ? (
          <div className="empty" role="alert">
            <AlertCircle /> The start date must be on or before the end date. Adjust your dates or
            reset filters.
          </div>
        ) : !loaded ? (
          <div className="empty">Loading the Capital Bikeshare CSV…</div>
        ) : !filtered.length ? (
          <div className="empty">
            <CloudSun size={30} />
            <h2>No rides match these filters</h2>
            <p>
              Try a wider date range or different weather condition. Your dataset is still loaded.
            </p>
            <button className="primary" onClick={reset}>
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <section className="kpis">
              <Kpi
                icon={<Bike />}
                label="Total rentals"
                value={fmt(summary.total)}
                detail={`${fmt(summary.days)} days selected`}
              />
              <Kpi
                icon={<CalendarDays />}
                label="Average daily rentals"
                value={fmt(summary.average)}
                detail="Rentals per day"
              />
              <Kpi
                icon={<TrendingUp />}
                label="Peak daily rentals"
                value={fmt(summary.peak)}
                detail="Highest selected day"
              />
              <Kpi
                icon={<Users />}
                label="Registered trip share"
                value={pct(summary.registeredPct)}
                detail={`${fmt(summary.registered)} registered trips`}
              />
            </section>
            <section className="charts">
              <article className="panel wide">
                <h2>Monthly ridership</h2>
                <p>Average rentals per day, based on the selected dates</p>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend} margin={{ top: 12, right: 15, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 4" stroke="#e5efed" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} minTickGap={15} />
                      <YAxis tick={{ fontSize: 11 }} width={55} />
                      <Tooltip {...tip} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="average"
                        name="Average daily rentals"
                        stroke="#14776f"
                        isAnimationActive={false}
                        strokeWidth={3}
                        dot={{ r: 3 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </article>
              <article className="panel">
                <h2>Rentals by weather</h2>
                <p>Average daily rentals by weather condition</p>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byWeather} margin={{ top: 12, right: 10, bottom: 30, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 4" stroke="#e5efed" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10 }}
                        interval={0}
                        angle={-12}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis tick={{ fontSize: 11 }} width={48} />
                      <Tooltip {...tip} />
                      <Legend />
                      <Bar
                        dataKey="average"
                        name="Average daily rentals"
                        isAnimationActive={false}
                        fill="#14776f"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>
              <article className="panel">
                <h2>Rider mix</h2>
                <p>Share of total rentals by customer type</p>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={rider}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="53%"
                        outerRadius="77%"
                        paddingAngle={2}
                      >
                        {rider.map((x, i) => (
                          <Cell key={x.name} fill={COLORS[i]} />
                        ))}
                      </Pie>
                      <Tooltip {...tip} />
                      <Legend verticalAlign="bottom" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </article>
            </section>
            <section className="panel insights">
              <h2>What the data tells us</h2>
              <p>Insights automatically reflect the current filters.</p>
              <div className="insight-grid">
                {insights.map((x, i) => (
                  <div className="insight" key={i}>
                    <span className="insight-number">0{i + 1}</span>
                    <span>{x}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel table-panel">
              <div className="section-heading">
                <div>
                  <h2>Daily rental records</h2>
                  <p>
                    {fmt(sorted.length)} matching records {search ? 'after search' : ''} • Click a
                    column heading to sort
                  </p>
                </div>
                <button className="primary" onClick={download} disabled={!sorted.length}>
                  <Download size={16} /> Export filtered CSV
                </button>
              </div>
              <div className="table-tools">
                <label className="search">
                  <Search size={16} />
                  <input
                    aria-label="Search records"
                    value={search}
                    onChange={(e) => update(setSearch)(e.target.value)}
                    placeholder="Search dates, counts, weather…"
                  />
                </label>
                <label className="page-size">
                  Rows per page{' '}
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    <option>10</option>
                    <option>25</option>
                    <option>50</option>
                  </select>
                </label>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        ['dteday', 'Date'],
                        ['weekday', 'Weekday'],
                        ['weathersit', 'Weather'],
                        ['workingday', 'Working day'],
                        ['casual', 'Casual'],
                        ['registered', 'Registered'],
                        ['cnt', 'Total rentals'],
                      ].map(([k, label]) => (
                        <th key={k}>
                          <button onClick={() => doSort(k)}>
                            {label}{' '}
                            <span>{sort.key === k ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.dteday}>
                        <td>{r.dteday}</td>
                        <td>{WEEKDAYS[r.weekday]}</td>
                        <td>{WEATHER[r.weathersit]}</td>
                        <td>{r.workingday ? 'Yes' : 'No'}</td>
                        <td>{fmt(r.casual)}</td>
                        <td>{fmt(r.registered)}</td>
                        <td>
                          <strong>{fmt(r.cnt)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!visible.length && (
                  <div className="empty small">
                    No table rows match your search. Try a different keyword.
                  </div>
                )}
              </div>
              <div className="pagination">
                <span>
                  Page {currentPage} of {pages}
                </span>
                <div>
                  <button
                    className="secondary"
                    disabled={currentPage === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="secondary"
                    disabled={currentPage >= pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
        <footer>
          District Rides • Historical daily data (2011–2012) • Rental counts are trips, not unique
          people. Weather associations do not establish causation.
        </footer>
      </main>
    </div>
  );
}
function Kpi({ icon, label, value, detail }) {
  return (
    <article className="kpi">
      <div className="kpi-icon">{icon}</div>
      <span className="kpi-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
createRoot(document.getElementById('root')).render(<App />);

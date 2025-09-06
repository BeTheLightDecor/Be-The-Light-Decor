import React, { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, Tooltip as ReTooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend, BarChart, Bar } from "recharts";
import { TrendingUp, DollarSign, Users, Sparkles, Gauge, RefreshCw, Target, Percent, Factory, Wrench, ArrowUpRight, ArrowDownRight } from "lucide-react";

// -------------------------------
//  DATA (from your 4-year history)
// -------------------------------
const HISTORY = [
  {
    year: 2021,
    totalCustomers: 129,
    totalRevenue: 366_318.44,
    avgJob: 2839.68,
    renewals: null, // unknown
    residential: { customers: 122, revenue: 331_120.65, avgJob: 2714.10 },
    commercial: { customers: 7, revenue: 35_197.79, avgJob: 5028.26 },
  },
  {
    year: 2022,
    totalCustomers: 219,
    totalRevenue: 654_950.37,
    avgJob: 2990.64,
    renewals: 72, // 55.81% of previous-year customers
    residential: { customers: 199, revenue: 522_872.19, avgJob: 2627.50 },
    commercial: { customers: 20, revenue: 132_078.18, avgJob: 6603.91 },
  },
  {
    year: 2023,
    totalCustomers: 231,
    totalRevenue: 771_842.87,
    avgJob: 3341.31,
    renewals: 125, // 57.08% of previous-year customers
    residential: { customers: 205, revenue: 536_234.94, avgJob: 2615.78 },
    commercial: { customers: 26, revenue: 235_607.93, avgJob: 9061.84 },
  },
  {
    year: 2024,
    totalCustomers: 237,
    totalRevenue: 957_676.69,
    avgJob: 4040.83,
    renewals: 144, // 62.34% of previous-year customers
    residential: { customers: 214, revenue: 610_340.55, avgJob: 2852.06 },
    commercial: { customers: 23, revenue: 347_336.14, avgJob: 15101.57 },
    avgRenewalJob: 4434.94,
  },
];

const LAST_YEAR = HISTORY[HISTORY.length - 1];

// Palette for charts (no specific colors mandated by canvas, keep simple)
const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7f7f", "#8dd1e1", "#a4de6c"]; 

// -------------------------------
//  UTILITIES
// -------------------------------
const currency = (n) => n?.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const currency2 = (n) => n?.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const pct = (n) => `${(n * 100).toFixed(1)}%`;

function safeNumber(val, fallback = 0) {
  const x = Number(val);
  return Number.isFinite(x) ? x : fallback;
}

function avg(arr) {
  const a = arr.filter((x) => Number.isFinite(x));
  if (!a.length) return 0;
  return a.reduce((s, v) => s + v, 0) / a.length;
}

function yoy(prev, curr) {
  if (!prev) return 0;
  return (curr - prev) / prev;
}

// 2-year average growth helper (recent weighting)
function twoYearAvgGrowth(values) {
  if (values.length < 3) return 0;
  const g1 = yoy(values[values.length - 3], values[values.length - 2]);
  const g2 = yoy(values[values.length - 2], values[values.length - 1]);
  return (g1 + g2) / 2;
}

// -------------------------------
//  DEFAULTS FROM HISTORY
// -------------------------------
const DEFAULTS = (() => {
  const custs = HISTORY.map((h) => h.totalCustomers);
  const custGrowth2yr = twoYearAvgGrowth(custs);
  const suggestedCustomers = Math.round(LAST_YEAR.totalCustomers * (1 + custGrowth2yr));

  const resMix2024 = LAST_YEAR.residential.customers / LAST_YEAR.totalCustomers; // ~90.3%
  const renewalRates = [
    72 / 129, // 2022 vs 2021
    125 / 219, // 2023 vs 2022
    144 / 231, // 2024 vs 2023
  ];
  const suggestedRenewalRate = avg(renewalRates); // ~58.4%

  return {
    projectionYear: LAST_YEAR.year + 1,
    totalCustomers: suggestedCustomers,
    renewalRatePrevYear: suggestedRenewalRate,
    resMix: resMix2024,
    avgResJob: LAST_YEAR.residential.avgJob,
    avgComJob: LAST_YEAR.commercial.avgJob,
    avgRenewalJob: LAST_YEAR.avgRenewalJob ?? 4200,
    useSegmentTickets: true,
    // Costs & spend
    cogsPct: 0.578, // editable
    overheadPct: 0.139, // editable
    marketingMode: "percent", // or "cac"
    marketingPct: 0.212,
    baselineMarketingPct: 0.175,
    cacNew: 300, // editable
    cacRenewal: 0, // editable
    baselineYear: 2024,
    targetRevenue: Math.round(LAST_YEAR.totalRevenue * 1.2),
  };
})();

// -------------------------------
//  MAIN COMPONENT
// -------------------------------
export default function App() {
  const [state, setState] = useState(() => ({ ...DEFAULTS }));

  // Persist between reloads
  useEffect(() => {
    try {
      const saved = localStorage.getItem("btl-projection-state");
      if (saved) setState(JSON.parse(saved));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("btl-projection-state", JSON.stringify(state));
    } catch {}
  }, [state]);

  // Previous-year customers for renewal math
  const prevYear = useMemo(() => HISTORY.find((h) => h.year === state.projectionYear - 1) || LAST_YEAR, [state.projectionYear]);

  // Derived projections
  const calc = useMemo(() => {
    const totalCustomers = Math.max(0, Math.round(safeNumber(state.totalCustomers)));

    // Mix
    const resMix = Math.min(1, Math.max(0, safeNumber(state.resMix)));
    const resCustomers = Math.min(totalCustomers, Math.round(totalCustomers * resMix));
    const comCustomers = Math.max(0, totalCustomers - resCustomers);

    // Renewals are a % of previous-year customers
    const renewalRatePrevYear = Math.min(1, Math.max(0, safeNumber(state.renewalRatePrevYear)));
    const prevYearCustomers = prevYear.totalCustomers;
    let renewalCustomers = Math.round(prevYearCustomers * renewalRatePrevYear);
    // Cap to total
    renewalCustomers = Math.min(renewalCustomers, totalCustomers);
    const newClients = Math.max(0, totalCustomers - renewalCustomers);

    // Ticket assumptions
    const avgResJob = Math.max(0, safeNumber(state.avgResJob));
    const avgComJob = Math.max(0, safeNumber(state.avgComJob));
    const avgRenewalJob = Math.max(0, safeNumber(state.avgRenewalJob));

    // Base revenue from segment mix
    const baseRevenue = state.useSegmentTickets
      ? resCustomers * avgResJob + comCustomers * avgComJob
      : totalCustomers * Math.max(0, safeNumber(state.avgJobGlobal ?? LAST_YEAR.avgJob));

    // Renewal revenue based on renewal average; cap at baseRevenue to avoid over-count
    const renewalRevenue = Math.min(baseRevenue, renewalCustomers * avgRenewalJob);
    const newRevenue = Math.max(0, baseRevenue - renewalRevenue);
    const totalRevenue = renewalRevenue + newRevenue;

    // Costs
    const cogs = Math.max(0, totalRevenue * Math.min(1, Math.max(0, safeNumber(state.cogsPct))))
    const overhead = Math.max(0, totalRevenue * Math.min(1, Math.max(0, safeNumber(state.overheadPct))))

    // Marketing
    let marketing = 0;
    if (state.marketingMode === "percent") {
      const mPct = Math.min(1, Math.max(0, safeNumber(state.marketingPct)));
      marketing = totalRevenue * mPct;
    } else {
      const cacNew = Math.max(0, safeNumber(state.cacNew));
      const cacRenewal = Math.max(0, safeNumber(state.cacRenewal));
      marketing = newClients * cacNew + renewalCustomers * cacRenewal;
    }

    const grossMargin = totalRevenue - cogs;
    const operatingProfit = grossMargin - marketing - overhead;

    // Baseline marketing (for delta)
    const baselineYearData = HISTORY.find((h) => h.year === state.baselineYear) || LAST_YEAR;
    let baselineMarketingSpend = 0;
    if (state.marketingMode === "percent") {
      const bp = Math.min(1, Math.max(0, safeNumber(state.baselineMarketingPct)));
      baselineMarketingSpend = baselineYearData.totalRevenue * bp;
    } else {
      const baselineNew = Math.max(0, baselineYearData.totalCustomers - (baselineYearData.renewals ?? 0));
      baselineMarketingSpend = baselineNew * Math.max(0, safeNumber(state.cacNew));
    }

    const marketingDelta = marketing - baselineMarketingSpend;
    const marketingPctOfRev = totalRevenue ? marketing / totalRevenue : 0;

    return {
      totalCustomers,
      resCustomers,
      comCustomers,
      renewalCustomers,
      newClients,
      baseRevenue,
      totalRevenue,
      renewalRevenue,
      newRevenue,
      cogs,
      overhead,
      marketing,
      grossMargin,
      operatingProfit,
      marketingDelta,
      marketingPctOfRev,
      prevYearCustomers,
    };
  }, [state, prevYear]);

  // Charts / tables
  const revenueSeries = useMemo(() => {
    const hist = HISTORY.map((h) => ({ year: h.year, Revenue: Math.round(h.totalRevenue), Customers: h.totalCustomers }));
    return [
      ...hist,
      { year: state.projectionYear, Revenue: Math.round(calc.totalRevenue), Customers: calc.totalCustomers },
    ];
  }, [calc, state.projectionYear]);

  const mixSeries = useMemo(() => [
    { name: "Residential", value: calc.resCustomers },
    { name: "Commercial", value: calc.comCustomers },
  ], [calc.resCustomers, calc.comCustomers]);

  const renewalSeries = useMemo(() => [
    { name: "Renewal $", value: Math.round(calc.renewalRevenue) },
    { name: "New $", value: Math.round(calc.newRevenue) },
  ], [calc.renewalRevenue, calc.newRevenue]);

  const kpiCards = [
    {
      title: "Projected Revenue",
      value: currency(calc.totalRevenue),
      icon: DollarSign,
      sub: `vs ${state.baselineYear}: ${currency((HISTORY.find(h=>h.year===state.baselineYear)||LAST_YEAR).totalRevenue)}`,
    },
    {
      title: "Customers",
      value: calc.totalCustomers.toLocaleString(),
      icon: Users,
      sub: `Renewals: ${calc.renewalCustomers.toLocaleString()} • New: ${calc.newClients.toLocaleString()}`,
    },
    {
      title: "Gross Margin",
      value: currency(calc.grossMargin),
      icon: Factory,
      sub: `COGS ${pct(Math.min(1, Math.max(0, state.cogsPct)))}`,
    },
    {
      title: "Operating Profit",
      value: currency(calc.operatingProfit),
      icon: Wrench,
      sub: `Overhead ${pct(Math.min(1, Math.max(0, state.overheadPct)))}`,
    },
    {
      title: "Marketing Spend",
      value: currency(calc.marketing),
      icon: Target,
      sub: `${state.marketingMode === 'percent' ? `≈ ${pct(calc.marketingPctOfRev)} of Rev` : `CAC mode`}`,
    },
    {
      title: "Marketing Δ vs Baseline",
      value: currency(calc.marketingDelta),
      icon: state.marketingDelta >= 0 ? ArrowUpRight : ArrowDownRight,
      sub: state.marketingMode === 'percent'
        ? `Baseline ${pct(Math.min(1, Math.max(0, state.baselineMarketingPct)))}`
        : `Baseline: ${(HISTORY.find(h=>h.year===state.baselineYear)||LAST_YEAR).year}`,
    },
  ];

  // Helpers to set state
  const set = (patch) => setState((s) => ({ ...s, ...patch }));

  const autofillFromTrend = () => {
    const custs = HISTORY.map((h) => h.totalCustomers);
    const g = twoYearAvgGrowth(custs);
    const nextCustomers = Math.round(LAST_YEAR.totalCustomers * (1 + g));
    set({
      projectionYear: LAST_YEAR.year + 1,
      totalCustomers: nextCustomers,
      renewalRatePrevYear: DEFAULTS.renewalRatePrevYear,
      resMix: DEFAULTS.resMix,
      avgResJob: DEFAULTS.avgResJob,
      avgComJob: DEFAULTS.avgComJob,
      avgRenewalJob: DEFAULTS.avgRenewalJob,
    });
  };

  const targetRevenueGap = useMemo(() => safeNumber(state.targetRevenue) - calc.totalRevenue, [state.targetRevenue, calc.totalRevenue]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">MAP Projection Dashboard</h1>
            <p className="text-sm text-slate-600">Interactive assumptions built from 2021–2024 actuals</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={autofillFromTrend} className="inline-flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow ring-1 ring-slate-200 hover:bg-slate-50">
              <RefreshCw className="h-4 w-4" /> Auto‑fill from trend
            </button>
            <button onClick={() => set({ ...DEFAULTS })} className="inline-flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow ring-1 ring-slate-200 hover:bg-slate-50">
              <Sparkles className="h-4 w-4" /> Reset
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {kpiCards.map((k, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-slate-600">{k.title}</h3>
                <k.icon className="h-5 w-5 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold">{k.value}</div>
              <div className="mt-1 text-xs text-slate-500">{k.sub}</div>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Controls */}
          <section className="xl:col-span-1 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <h2 className="mb-3 text-base font-semibold">Assumptions</h2>

            <div className="space-y-5">
              {/* Projection Year / Target */}
              <div className="grid grid-cols-2 gap-3">
                <LabeledInput label="Projection Year" value={state.projectionYear} type="number" onChange={(v)=>set({ projectionYear: Number(v) })} />
                <LabeledInput label="Target Revenue" value={state.targetRevenue} type="number" prefix="$" onChange={(v)=>set({ targetRevenue: Number(v) })} />
              </div>

              {/* Customers & Mix */}
              <div className="grid grid-cols-2 gap-3">
                <LabeledInput label="Total Customers" value={state.totalCustomers} type="number" onChange={(v)=>set({ totalCustomers: Number(v) })} />
                <LabeledInput label="Renewal Rate vs Prev Yr" value={(state.renewalRatePrevYear*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ renewalRatePrevYear: Number(v)/100 })} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <LabeledInput label="Residential Mix" value={(state.resMix*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ resMix: Number(v)/100 })} />
                <ReadOnly label="Commercial Mix" value={`${(100 - state.resMix*100).toFixed(1)}%`} />
              </div>

              {/* Ticket Controls */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Use segment tickets</span>
                <Switch checked={state.useSegmentTickets} onChange={(checked)=>set({ useSegmentTickets: checked })} />
              </div>

              {state.useSegmentTickets ? (
                <div className="grid grid-cols-2 gap-3">
                  <LabeledInput label="Avg Res. Job" prefix="$" value={state.avgResJob} type="number" onChange={(v)=>set({ avgResJob: Number(v) })} />
                  <LabeledInput label="Avg Com. Job" prefix="$" value={state.avgComJob} type="number" onChange={(v)=>set({ avgComJob: Number(v) })} />
                  <LabeledInput label="Avg Renewal Job" prefix="$" value={state.avgRenewalJob} type="number" onChange={(v)=>set({ avgRenewalJob: Number(v) })} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <LabeledInput label="Avg Job (Global)" prefix="$" value={state.avgJobGlobal ?? LAST_YEAR.avgJob} type="number" onChange={(v)=>set({ avgJobGlobal: Number(v) })} />
                  <LabeledInput label="Avg Renewal Job" prefix="$" value={state.avgRenewalJob} type="number" onChange={(v)=>set({ avgRenewalJob: Number(v) })} />
                </div>
              )}

              {/* Costs */}
              <div className="grid grid-cols-3 gap-3">
                <LabeledInput label="COGS % of Rev" value={(state.cogsPct*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ cogsPct: Number(v)/100 })} />
                <LabeledInput label="Overhead % of Rev" value={(state.overheadPct*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ overheadPct: Number(v)/100 })} />
                <ReadOnly label="Gross Margin %" value={calc.totalRevenue ? `${((calc.grossMargin/calc.totalRevenue)*100).toFixed(1)}%` : "-"} />
              </div>

              {/* Marketing */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span>Marketing Model</span>
                  <span className="ml-auto text-xs rounded-full bg-slate-100 px-2 py-0.5">{state.marketingMode === 'percent' ? 'Percent of Revenue' : 'CAC-based'}</span>
                </div>
                <div className="flex gap-2">
                  <button className={`flex-1 rounded-xl px-3 py-2 text-sm ring-1 ${state.marketingMode==='percent' ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white ring-slate-200'}`} onClick={()=>set({ marketingMode: 'percent' })}>% of Revenue</button>
                  <button className={`flex-1 rounded-xl px-3 py-2 text-sm ring-1 ${state.marketingMode==='cac' ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white ring-slate-200'}`} onClick={()=>set({ marketingMode: 'cac' })}>CAC</button>
                </div>

                {state.marketingMode === 'percent' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <LabeledInput label="Marketing % of Rev" value={(state.marketingPct*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ marketingPct: Number(v)/100 })} />
                    <LabeledInput label={`Baseline ${state.baselineYear} %`} value={(state.baselineMarketingPct*100).toFixed(1)} type="number" suffix="%" onChange={(v)=>set({ baselineMarketingPct: Number(v)/100 })} />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <LabeledInput label="CAC New" prefix="$" value={state.cacNew} type="number" onChange={(v)=>set({ cacNew: Number(v) })} />
                    <LabeledInput label="CAC Renewal" prefix="$" value={state.cacRenewal} type="number" onChange={(v)=>set({ cacRenewal: Number(v) })} />
                    <LabeledInput label="Baseline Year" value={state.baselineYear} type="number" onChange={(v)=>set({ baselineYear: Number(v) })} />
                  </div>
                )}
              </div>

              {/* Target helper */}
              <div className="rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
                <div className="flex items-center justify-between">
                  <div className="font-medium">Gap to Target</div>
                  <Gauge className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-1 text-lg font-semibold">{currency(targetRevenueGap)}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <button onClick={()=> {
                    const delta = Math.max(0, state.targetRevenue - calc.totalRevenue);
                    if (delta <= 0) return;
                    // adjust avgResJob to close 50% of the gap as a quick helper
                    const base = state.useSegmentTickets ? state.avgResJob : (state.avgJobGlobal || LAST_YEAR.avgJob);
                    const liftPerCustomer = 0.5 * delta / Math.max(1, calc.totalCustomers);
                    if (state.useSegmentTickets) set({ avgResJob: Math.round(base + liftPerCustomer) });
                    else set({ avgJobGlobal: Math.round(base + liftPerCustomer) });
                  }} className="rounded-lg bg-white px-2 py-1 ring-1 ring-slate-200">Nudge Avg Ticket</button>
                  <button onClick={()=> {
                    const delta = Math.max(0, state.targetRevenue - calc.totalRevenue);
                    if (delta <= 0) return;
                    const liftCustomers = Math.ceil((0.5 * delta) / Math.max(1, (state.useSegmentTickets ? (state.avgResJob*state.resMix + state.avgComJob*(1-state.resMix)) : (state.avgJobGlobal||LAST_YEAR.avgJob))));
                    set({ totalCustomers: state.totalCustomers + liftCustomers });
                  }} className="rounded-lg bg-white px-2 py-1 ring-1 ring-slate-200">Nudge Customers</button>
                </div>
              </div>
            </div>
          </section>

          {/* Charts */}
          <section className="xl:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium text-slate-600">Revenue & Customers (Actual + Projection)</h3>
                <TrendingUp className="h-4 w-4 text-slate-400" />
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedRevChart data={revenueSeries} />
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium text-slate-600">Job Mix (Projected Customers)</h3>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={mixSeries} dataKey="value" nameKey="name" outerRadius={90} label>
                      {mixSeries.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <ReTooltip formatter={(v, n) => [v.toLocaleString(), n]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium text-slate-600">Renewal vs New Revenue (Projected)</h3>
                <Percent className="h-4 w-4 text-slate-400" />
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={renewalSeries.map((d) => ({ name: d.name, Value: d.value }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v)=>`$${(v/1000).toFixed(0)}k`} />
                    <ReTooltip formatter={(v)=>currency2(v)} />
                    <Legend />
                    <Bar dataKey="Value" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 text-xs text-slate-600">Renewal share: {calc.totalRevenue ? pct(calc.renewalRevenue / calc.totalRevenue) : "-"}</div>
            </div>
          </section>
        </div>

        {/* Detail table */}
        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-3 text-base font-semibold">Projection Detail</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="p-2">Metric</th>
                  <th className="p-2">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <Row label="Projection Year" value={state.projectionYear} />
                <Row label="Total Customers" value={calc.totalCustomers.toLocaleString()} />
                <Row label="Residential Customers" value={calc.resCustomers.toLocaleString()} />
                <Row label="Commercial Customers" value={calc.comCustomers.toLocaleString()} />
                <Row label="Renewal Customers (from prev yr)" value={`${calc.renewalCustomers.toLocaleString()} of ${calc.prevYearCustomers.toLocaleString()} (${pct(state.renewalRatePrevYear)})`} />
                <Row label="New Clients" value={calc.newClients.toLocaleString()} />
                <Row label="Total Revenue" value={currency2(calc.totalRevenue)} />
                <Row label="Renewal Revenue" value={currency2(calc.renewalRevenue)} />
                <Row label="New Revenue" value={currency2(calc.newRevenue)} />
                <Row label="COGS" value={currency2(calc.cogs)} />
                <Row label="Gross Margin" value={currency2(calc.grossMargin)} />
                <Row label="Marketing Spend" value={currency2(calc.marketing)} />
                <Row label="Overhead" value={currency2(calc.overhead)} />
                <Row label="Operating Profit" value={currency2(calc.operatingProfit)} />
                <Row label="Profit Margin %" value={calc.totalRevenue ? ((calc.operatingProfit / calc.totalRevenue) * 100).toFixed(1) + "%" : "-"} />
              </tbody>
            </table>
          </div>
        </section>

        {/* History at bottom */}
        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-3 text-base font-semibold">Historical Snapshot</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="p-2">Year</th>
                  <th className="p-2">Customers</th>
                  <th className="p-2">Revenue</th>
                  <th className="p-2">Avg Job</th>
                  <th className="p-2">Renewals</th>
                  <th className="p-2">Res $</th>
                  <th className="p-2">Com $</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {HISTORY.map((h) => (
                  <tr key={h.year}>
                    <td className="p-2">{h.year}</td>
                    <td className="p-2">{h.totalCustomers.toLocaleString()}</td>
                    <td className="p-2">{currency2(h.totalRevenue)}</td>
                    <td className="p-2">{currency2(h.avgJob)}</td>
                    <td className="p-2">{h.renewals?.toLocaleString?.() ?? "-"}</td>
                    <td className="p-2">{currency2(h.residential.revenue)}</td>
                    <td className="p-2">{currency2(h.commercial.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="py-6 text-center text-xs text-slate-500">Built for fast what‑if planning. Edit any input and watch the KPIs and charts update.</footer>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <tr>
      <td className="p-2 font-medium text-slate-700">{label}</td>
      <td className="p-2">{value}</td>
    </tr>
  );
}

function LabeledInput({ label, value, onChange, type = "text", prefix, suffix }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs font-medium text-slate-600">{label}</div>
      <div className="flex items-center rounded-xl ring-1 ring-slate-200 bg-white focus-within:ring-slate-400">
        {prefix ? <span className="pl-3 text-slate-400">{prefix}</span> : null}
        <input
          className="w-full bg-transparent px-3 py-2 text-sm outline-none"
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix ? <span className="pr-3 text-slate-400">{suffix}</span> : null}
      </div>
    </label>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div className="block">
      <div className="mb-1 text-xs font-medium text-slate-600">{label}</div>
      <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200">{value}</div>
    </div>
  );
}

function Switch({ checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`h-6 w-11 rounded-full transition ${checked ? 'bg-slate-900' : 'bg-slate-300'} relative`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-6' : 'left-0.5'}`} />
    </button>
  );
}

function ComposedRevChart({ data }) {
  return (
    <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="year" />
      <YAxis yAxisId="left" tickFormatter={(v)=>`$${(v/1000).toFixed(0)}k`} />
      <YAxis yAxisId="right" orientation="right" />
      <ReTooltip formatter={(v, n) => n === 'Revenue' ? currency2(v) : v.toLocaleString()} />
      <Legend />
      <Line yAxisId="left" type="monotone" dataKey="Revenue" stroke="#8884d8" dot={false} />
      <Line yAxisId="right" type="monotone" dataKey="Customers" stroke="#82ca9d" dot={false} />
    </LineChart>
  );
}

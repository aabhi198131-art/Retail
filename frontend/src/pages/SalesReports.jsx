import { useState, useEffect } from 'react';
import api from '../services/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Calendar,
  Download,
} from 'lucide-react';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f97316'];

const PERIODS = [
  { value: '7days', label: 'Last 7 Days' },
  { value: '30days', label: 'Last 30 Days' },
  { value: '90days', label: 'Last 90 Days' },
];

const formatCurrency = (value) => `₹${Number(value || 0).toFixed(2)}`;

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime())
    ? String(dateStr)
    : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function SalesReports() {
  const [period, setPeriod] = useState('7days');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = async (selectedPeriod) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getAnalytics(selectedPeriod);
      setAnalytics(data);
    } catch (err) {
      setError(err.message || 'Failed to load sales analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(period);
  }, [period]);

  const handleExportCSV = () => {
    if (!analytics) return;
    const rows = [
      ['Date', 'Revenue', 'Transactions', 'Discount', 'Tax'],
      ...(analytics.chartData || []).map((item) => [
        item.date,
        Number(item.revenue || 0).toFixed(2),
        item.transactions || 0,
        Number(item.discount || 0).toFixed(2),
        Number(item.tax || 0).toFixed(2),
      ]),
    ];
    const csvContent = rows.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `sales-report-${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const summary = analytics?.summary || {
    totalRevenue: 0,
    totalTransactions: 0,
    averageOrderValue: 0,
    totalDiscount: 0,
  };

  const chartData = (analytics?.chartData || []).map((item) => ({
    ...item,
    label: formatShortDate(item.date),
    revenue: Number(item.revenue || 0),
    transactions: Number(item.transactions || 0),
  }));

  const topProducts = (analytics?.topProducts || []).slice(0, 10).map((item) => ({
    ...item,
    shortName:
      item.name && item.name.length > 18
        ? `${item.name.slice(0, 18)}...`
        : item.name || 'Unknown',
    quantitySold: Number(item.quantitySold || 0),
    revenue: Number(item.revenue || 0),
  }));

  const categoryPerformance = (analytics?.categoryPerformance || []).map((item) => ({
    ...item,
    name: item.category || 'Uncategorized',
    revenue: Number(item.revenue || 0),
    quantitySold: Number(item.quantitySold || 0),
  }));

  const paymentBreakdown = (analytics?.paymentBreakdown || []).map((item) => ({
    ...item,
    method: item.method || 'OTHER',
    total: Number(item.total || 0),
    count: Number(item.count || 0),
  }));

  const summaryCards = [
    {
      title: 'Total Revenue',
      value: formatCurrency(summary.totalRevenue),
      icon: DollarSign,
      iconBg: 'bg-indigo-50 text-indigo-600',
      subtitle: 'Gross sales in selected period',
    },
    {
      title: 'Total Transactions',
      value: Number(summary.totalTransactions || 0).toLocaleString('en-IN'),
      icon: ShoppingBag,
      iconBg: 'bg-emerald-50 text-emerald-600',
      subtitle: 'Completed orders',
    },
    {
      title: 'Average Order Value',
      value: formatCurrency(summary.averageOrderValue),
      icon: TrendingUp,
      iconBg: 'bg-amber-50 text-amber-600',
      subtitle: 'Revenue per transaction',
    },
    {
      title: 'Total Discounts Given',
      value: formatCurrency(summary.totalDiscount),
      icon: BarChart3,
      iconBg: 'bg-pink-50 text-pink-600',
      subtitle: 'Customer discounts applied',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Sales Reports</h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor store revenue, transaction volume, top products, and payment trends
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-xl bg-white p-1 border border-slate-200 shadow-sm">
            <Calendar className="w-4 h-4 text-slate-400 ml-2 mr-1 hidden sm:block" />
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  period === p.value
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={loading || !analytics}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => fetchAnalytics(period)}
            className="text-xs font-semibold text-red-700 underline hover:text-red-800"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-pulse"
              >
                <div className="h-4 w-28 bg-slate-200 rounded mb-3" />
                <div className="h-7 w-36 bg-slate-200 rounded mb-2" />
                <div className="h-3 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm h-80 animate-pulse flex items-center justify-center"
              >
                <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {summaryCards.map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{card.title}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1.5">{card.value}</p>
                    <p className="text-xs text-slate-400 mt-1">{card.subtitle}</p>
                  </div>
                  <div className={`p-2.5 rounded-xl ${card.iconBg}`}>
                    <card.icon className="w-5 h-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Primary Charts Grid: Sales Trend & Daily Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales Trend Chart (AreaChart) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Sales Trend</h2>
                  <p className="text-xs text-slate-500">Daily revenue over the selected period</p>
                </div>
                <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                  Revenue (₹)
                </span>
              </div>
              <div className="h-72">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => `₹${val}`}
                      />
                      <Tooltip
                        formatter={(value) => [formatCurrency(value), 'Revenue']}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#revenueGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No sales data available for this period.
                  </div>
                )}
              </div>
            </div>

            {/* Daily Transactions Chart (BarChart) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Daily Transactions</h2>
                  <p className="text-xs text-slate-500">Order volume per day</p>
                </div>
                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Orders
                </span>
              </div>
              <div className="h-72">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value) => [value, 'Transactions']}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                      />
                      <Bar
                        dataKey="transactions"
                        fill="#22c55e"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={42}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No transaction data available for this period.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Secondary Charts Grid: Top Selling Products, Category Performance, Payment Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Selling Products (Horizontal BarChart) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm lg:col-span-1">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">Top Selling Products</h2>
                <p className="text-xs text-slate-500">Top 10 products by units sold</p>
              </div>
              <div className="h-80">
                {topProducts.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topProducts}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={110}
                        tick={{ fill: '#334155', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value, _name, props) => [
                          `${value} units (${formatCurrency(props?.payload?.revenue)})`,
                          props?.payload?.name || 'Sold',
                        ]}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                      />
                      <Bar dataKey="quantitySold" radius={[0, 6, 6, 0]} maxBarSize={22}>
                        {topProducts.map((entry, index) => (
                          <Cell key={`product-${entry.sku || index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No product sales recorded.
                  </div>
                )}
              </div>
            </div>

            {/* Category Performance (PieChart with labels and legend) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">Category Performance</h2>
                <p className="text-xs text-slate-500">Revenue contribution by category</p>
              </div>
              <div className="h-80">
                {categoryPerformance.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryPerformance}
                        dataKey="revenue"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        outerRadius={82}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {categoryPerformance.map((entry, index) => (
                          <Cell key={`cat-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [formatCurrency(value), 'Revenue']}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No category data available.
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method Breakdown (PieChart + Summary) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">Payment Method Breakdown</h2>
                <p className="text-xs text-slate-500">CASH / UPI / CARD split by revenue</p>
              </div>
              <div className="h-56">
                {paymentBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentBreakdown}
                        dataKey="total"
                        nameKey="method"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                        label={({ method, percent }) => `${method} ${(percent * 100).toFixed(0)}%`}
                      >
                        {paymentBreakdown.map((entry, index) => (
                          <Cell key={`pay-${entry.method}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name, props) => [
                          `${formatCurrency(value)} (${props?.payload?.count || 0} orders)`,
                          name,
                        ]}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                      />
                      <Legend verticalAlign="bottom" height={28} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No payment data available.
                  </div>
                )}
              </div>
              {paymentBreakdown.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                  {paymentBreakdown.map((item, idx) => (
                    <div key={item.method} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                        />
                        <span className="font-medium text-slate-700">{item.method}</span>
                        <span className="text-slate-400">({item.count} txns)</span>
                      </div>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Daily Average Order Value Trend (LineChart) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Daily Discount &amp; Tax Overview</h2>
                <p className="text-xs text-slate-500">Daily discounts and taxes collected across the period</p>
              </div>
            </div>
            <div className="h-64">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(val) => `₹${val}`}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name]}
                      contentStyle={{
                        borderRadius: '0.75rem',
                        borderColor: '#e2e8f0',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                    />
                    <Legend iconType="circle" />
                    <Line
                      type="monotone"
                      dataKey="tax"
                      name="Tax"
                      stroke="#6366f1"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="discount"
                      name="Discount"
                      stroke="#ec4899"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No discount or tax data available.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
} from 'recharts';
import {
  Package,
  DollarSign,
  ShoppingCart,
  Users,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f97316'];

const formatCurrency = (value) => {
  const num = Number(value) || 0;
  return `₹${num.toFixed(2)}`;
};

const formatChartDate = (dateStr) => {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const truncateId = (id, maxLen = 12) => {
  if (!id) return '-';
  return id.length > maxLen ? `${id.slice(0, maxLen)}...` : id;
};

const getPaymentBadgeClass = (method) => {
  const normalized = (method || '').toUpperCase();
  if (normalized === 'CASH') return 'bg-green-100 text-green-700';
  if (normalized === 'CARD') return 'bg-blue-100 text-blue-700';
  if (normalized === 'UPI' || normalized === 'DIGITAL') return 'bg-purple-100 text-purple-700';
  return 'bg-slate-100 text-slate-700';
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [period, setPeriod] = useState('7days');
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      setLoading(true);
      setError('');
      try {
        const [dashboardData, analyticsData] = await Promise.all([
          api.getDashboard(),
          api.getAnalytics('7days'),
        ]);
        if (!isMounted) return;
        setDashboard(dashboardData);
        setAnalytics(analyticsData);
      } catch (err) {
        if (!isMounted) return;
        setError(err.message || 'Failed to load dashboard data');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handlePeriodChange = async (e) => {
    const newPeriod = e.target.value;
    setPeriod(newPeriod);
    setAnalyticsLoading(true);
    try {
      const analyticsData = await api.getAnalytics(newPeriod);
      setAnalytics(analyticsData);
    } catch (err) {
      setError(err.message || 'Failed to fetch analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-indigo-600" />
        <p className="text-sm text-slate-500 font-medium">Loading dashboard...</p>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-center">
        <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
        <h2 className="text-base font-semibold text-red-800">Unable to load dashboard</h2>
        <p className="text-sm text-red-600 mt-1">{error}</p>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Products',
      value: dashboard?.totalProducts ?? 0,
      icon: Package,
      circleClass: 'bg-blue-100 text-blue-600',
    },
    {
      label: 'Inventory Value',
      value: formatCurrency(dashboard?.totalInventoryValue ?? 0),
      icon: DollarSign,
      circleClass: 'bg-green-100 text-green-600',
    },
    {
      label: "Today's Sales",
      value: formatCurrency(dashboard?.todayTotalSales ?? 0),
      icon: TrendingUp,
      circleClass: 'bg-purple-100 text-purple-600',
    },
    {
      label: 'Total Transactions',
      value: dashboard?.totalTransactions ?? 0,
      icon: ShoppingCart,
      circleClass: 'bg-orange-100 text-orange-600',
    },
    {
      label: 'Low Stock Products',
      value: dashboard?.lowStockCount ?? 0,
      icon: AlertTriangle,
      circleClass: 'bg-amber-100 text-amber-600',
      clickable: true,
      onClick: () => navigate('/inventory'),
      trendIcon: ArrowUpRight,
    },
    {
      label: 'Out of Stock',
      value: dashboard?.outOfStockCount ?? 0,
      icon: ArrowDownRight,
      circleClass: 'bg-red-100 text-red-600',
    },
    {
      label: 'Registered Cashiers',
      value: dashboard?.cashierCount ?? 0,
      icon: Users,
      circleClass: 'bg-cyan-100 text-cyan-600',
    },
    {
      label: "Today's Transactions",
      value: dashboard?.todaySalesCount ?? 0,
      icon: ArrowUpRight,
      circleClass: 'bg-indigo-100 text-indigo-600',
    },
  ];

  const chartData = analytics?.chartData || [];
  const topProducts = (analytics?.topProducts || []).slice(0, 10);
  const categoryPerformance = analytics?.categoryPerformance || [];
  const recentTransactions = (dashboard?.recentTransactions || []).slice(0, 10);
  const summary = analytics?.summary;

  return (
    <div className="space-y-6">
      {/* Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time overview of SmartRetail POS sales, inventory, and store performance
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="period-select" className="text-sm font-medium text-slate-600">
            Period:
          </label>
          <select
            id="period-select"
            value={period}
            onChange={handlePeriodChange}
            disabled={analyticsLoading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
          >
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="90days">Last 90 Days</option>
          </select>
        </div>
      </div>

      {/* 8 Stat Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const IconComponent = card.icon;
          const TrendIcon = card.trendIcon;
          return (
            <div
              key={card.label}
              onClick={card.clickable ? card.onClick : undefined}
              role={card.clickable ? 'button' : undefined}
              tabIndex={card.clickable ? 0 : undefined}
              onKeyDown={
                card.clickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        card.onClick();
                      }
                    }
                  : undefined
              }
              className={`rounded-xl bg-white shadow-sm border border-slate-200 p-5 flex items-start justify-between gap-3 ${
                card.clickable
                  ? 'cursor-pointer hover:border-amber-300 hover:shadow-md transition-all'
                  : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm text-slate-500 truncate">{card.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 truncate">{card.value}</p>
                {card.clickable && (
                  <p className="text-xs text-amber-600 font-medium mt-1.5 inline-flex items-center gap-1">
                    View stock <TrendIcon className="w-3.5 h-3.5" />
                  </p>
                )}
              </div>
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${card.circleClass}`}
              >
                <IconComponent className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Sales Revenue LineChart */}
      <div className="rounded-xl bg-white shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Revenue Overview</h2>
            <p className="text-sm text-slate-500">
              Daily sales revenue for the selected period
            </p>
          </div>
          {summary && (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg font-medium">
                Period Revenue: {formatCurrency(summary.totalRevenue)}
              </div>
              <div className="bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg font-medium">
                Avg Order: {formatCurrency(summary.averageOrderValue)}
              </div>
            </div>
          )}
        </div>

        <div className="h-80 w-full">
          {analyticsLoading ? (
            <div className="h-full flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-indigo-600" />
            </div>
          ) : chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              No sales data available for this period.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatChartDate}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  stroke="#cbd5e1"
                />
                <YAxis
                  tickFormatter={(val) => `₹${val}`}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  stroke="#cbd5e1"
                  width={70}
                />
                <Tooltip
                  labelFormatter={(label) => formatChartDate(label)}
                  formatter={(value) => [formatCurrency(value), 'Revenue']}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#e2e8f0',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#6366f1"
                  fill="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#6366f1' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Top Products & Category Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products Horizontal BarChart */}
        <div className="rounded-xl bg-white shadow-sm border border-slate-200 p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Top Selling Products</h2>
            <p className="text-sm text-slate-500">Top products ranked by quantity sold</p>
          </div>

          <div className="h-80 w-full">
            {analyticsLoading ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-indigo-600" />
              </div>
            ) : topProducts.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No product sales recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProducts}
                  layout="vertical"
                  margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    stroke="#cbd5e1"
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 12, fill: '#334155' }}
                    stroke="#cbd5e1"
                    tickFormatter={(val) => (val && val.length > 18 ? `${val.slice(0, 18)}...` : val)}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      name === 'revenue' ? formatCurrency(value) : value,
                      name === 'revenue' ? 'Revenue' : 'Quantity Sold',
                    ]}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      borderColor: '#e2e8f0',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="quantitySold"
                    name="Quantity Sold"
                    fill="#6366f1"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Performance PieChart */}
        <div className="rounded-xl bg-white shadow-sm border border-slate-200 p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Category Performance</h2>
            <p className="text-sm text-slate-500">Revenue distribution across product categories</p>
          </div>

          <div className="h-80 w-full">
            {analyticsLoading ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-indigo-600" />
              </div>
            ) : categoryPerformance.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No category performance data available for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryPerformance}
                    dataKey="revenue"
                    nameKey="category"
                    cx="50%"
                    cy="48%"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {categoryPerformance.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.category || index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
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
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="rounded-xl bg-white shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recent Transactions</h2>
            <p className="text-sm text-slate-500">Last 10 completed checkout transactions</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            View all <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Transaction ID</th>
                <th className="py-3 px-5">Cashier</th>
                <th className="py-3 px-5">Items</th>
                <th className="py-3 px-5">Total</th>
                <th className="py-3 px-5">Payment Method</th>
                <th className="py-3 px-5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No recent transactions found.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => {
                  const displayId = tx.transactionId || tx.id;
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => navigate(`/receipt/${tx.id}`)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td
                        className="py-3.5 px-5 font-mono text-xs font-medium text-indigo-600"
                        title={displayId}
                      >
                        {truncateId(displayId, 12)}
                      </td>
                      <td className="py-3.5 px-5 font-medium text-slate-800">
                        {tx.cashier || 'Unknown'}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600">
                        {tx.itemCount} {tx.itemCount === 1 ? 'item' : 'items'}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-slate-900">
                        {formatCurrency(tx.total)}
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPaymentBadgeClass(
                            tx.paymentMethod
                          )}`}
                        >
                          {tx.paymentMethod || 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

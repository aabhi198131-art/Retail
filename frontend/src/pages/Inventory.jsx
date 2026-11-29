import { useState, useEffect } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Warehouse,
  AlertTriangle,
  PackageX,
  TrendingDown,
  TrendingUp,
  ArrowDownUp,
  Package,
  RefreshCw,
} from 'lucide-react';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Warehouse },
  { id: 'alerts', label: 'Low Stock Alerts', icon: AlertTriangle },
  { id: 'movements', label: 'Movement History', icon: ArrowDownUp },
];

const MOVEMENT_BADGES = {
  PURCHASE: 'bg-green-100 text-green-700 border border-green-200',
  SALE: 'bg-blue-100 text-blue-700 border border-blue-200',
  ADJUSTMENT: 'bg-amber-100 text-amber-700 border border-amber-200',
  RETURN: 'bg-purple-100 text-purple-700 border border-purple-200',
};

const formatCurrency = (value) => {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function Inventory() {
  const [activeTab, setActiveTab] = useState('overview');

  // Summary & Alerts state
  const [summary, setSummary] = useState({
    totalProducts: 0,
    totalValue: 0,
    totalCost: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    lowStockProducts: [],
    outOfStockProducts: [],
  });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // Quick restock form state
  const [restockProductId, setRestockProductId] = useState(null);
  const [restockQty, setRestockQty] = useState('');
  const [restockSubmitting, setRestockSubmitting] = useState(false);

  // Movement history state
  const [movements, setMovements] = useState([]);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [movementsError, setMovementsError] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalMovements, setTotalMovements] = useState(0);

  const fetchSummary = async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const data = await api.getInventorySummary();
      setSummary({
        totalProducts: data.totalProducts ?? 0,
        totalValue: data.totalValue ?? 0,
        totalCost: data.totalCost ?? 0,
        lowStockCount: data.lowStockCount ?? 0,
        outOfStockCount: data.outOfStockCount ?? 0,
        lowStockProducts: data.lowStockProducts || [],
        outOfStockProducts: data.outOfStockProducts || [],
      });
    } catch (err) {
      const msg = err.message || 'Failed to load inventory summary';
      setSummaryError(msg);
      toast.error(msg);
    } finally {
      setSummaryLoading(false);
    }
  };

  const fetchMovements = async (targetPage = page) => {
    setMovementsLoading(true);
    setMovementsError('');
    try {
      const params = { page: targetPage };
      if (typeFilter) params.type = typeFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const data = await api.getInventoryMovements(params);
      setMovements(data.movements || []);
      setTotalPages(data.totalPages || 1);
      setTotalMovements(data.total ?? 0);
    } catch (err) {
      const msg = err.message || 'Failed to load movement history';
      setMovementsError(msg);
      toast.error(msg);
    } finally {
      setMovementsLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    if (activeTab === 'movements') {
      fetchMovements(page);
    }
  }, [activeTab, typeFilter, startDate, endDate, page]);

  const handleOpenRestock = (product) => {
    setRestockProductId(product.id);
    const suggested = Math.max(1, (product.minStock || 5) * 2 - product.stock);
    setRestockQty(String(suggested));
  };

  const handleCancelRestock = () => {
    setRestockProductId(null);
    setRestockQty('');
  };

  const handleRestockSubmit = async (e, product) => {
    e.preventDefault();
    const quantity = parseInt(restockQty, 10);
    if (!quantity || quantity <= 0) {
      toast.error('Please enter a valid positive quantity');
      return;
    }

    setRestockSubmitting(true);
    try {
      await api.updateStock(product.id, {
        quantity,
        type: 'add',
        reason: 'Restock',
      });
      toast.success(`Restocked ${product.name} (+${quantity})`);
      setRestockProductId(null);
      setRestockQty('');
      await fetchSummary();
      if (activeTab === 'movements') {
        await fetchMovements(page);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update stock');
    } finally {
      setRestockSubmitting(false);
    }
  };

  const handleFilterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setTypeFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const handleRefresh = () => {
    fetchSummary();
    if (activeTab === 'movements') {
      fetchMovements(page);
    }
  };

  const alertTotal = summary.lowStockCount + summary.outOfStockCount;
  const potentialProfit = summary.totalValue - summary.totalCost;
  const healthyStockCount = Math.max(
    0,
    summary.totalProducts - summary.lowStockCount - summary.outOfStockCount
  );

  const summaryCards = [
    {
      label: 'Total Products',
      value: summary.totalProducts.toLocaleString('en-IN'),
      icon: Package,
      iconBg: 'bg-primary-50 text-primary-600',
      subtext: `${healthyStockCount} healthy stock`,
    },
    {
      label: 'Total Inventory Value (₹)',
      value: formatCurrency(summary.totalValue),
      icon: TrendingUp,
      iconBg: 'bg-emerald-50 text-emerald-600',
      subtext: 'Retail selling value',
    },
    {
      label: 'Total Cost Value (₹)',
      value: formatCurrency(summary.totalCost),
      icon: TrendingDown,
      iconBg: 'bg-sky-50 text-sky-600',
      subtext: `Est. margin ${formatCurrency(potentialProfit)}`,
    },
    {
      label: 'Low Stock Count',
      value: summary.lowStockCount.toLocaleString('en-IN'),
      icon: AlertTriangle,
      iconBg: 'bg-amber-50 text-amber-600',
      subtext: 'At or below min threshold',
      onClick: () => setActiveTab('alerts'),
    },
    {
      label: 'Out of Stock Count',
      value: summary.outOfStockCount.toLocaleString('en-IN'),
      icon: PackageX,
      iconBg: 'bg-red-50 text-red-600',
      subtext: 'Requires immediate restock',
      onClick: () => setActiveTab('alerts'),
    },
  ];

  const renderProductAlertCard = (product, variant) => {
    const isOut = variant === 'out';
    const isEditing = restockProductId === product.id;

    return (
      <div
        key={product.id}
        className={`bg-white rounded-xl border p-4 shadow-sm transition-shadow hover:shadow-md ${
          isOut ? 'border-red-200' : 'border-amber-200'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="font-semibold text-slate-900 truncate" title={product.name}>
              {product.name}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              SKU: <span className="font-mono text-slate-700">{product.sku}</span>
            </p>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${
              isOut
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {product.category?.name || 'Uncategorized'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 bg-slate-50 rounded-lg p-3 text-sm">
          <div>
            <p className="text-xs text-slate-500">Current Stock</p>
            <p
              className={`font-bold text-base ${
                isOut ? 'text-red-600' : 'text-amber-600'
              }`}
            >
              {product.stock} {product.unit || 'pcs'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Min Threshold</p>
            <p className="font-semibold text-base text-slate-700">
              {product.minStock} {product.unit || 'pcs'}
            </p>
          </div>
        </div>

        {isEditing ? (
          <form
            onSubmit={(e) => handleRestockSubmit(e, product)}
            className="mt-4 flex items-center gap-2"
          >
            <input
              type="number"
              min="1"
              step="1"
              required
              autoFocus
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              placeholder="Qty"
              className="w-24 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <button
              type="submit"
              disabled={restockSubmitting}
              className="flex-1 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {restockSubmitting ? 'Saving...' : 'Submit'}
            </button>
            <button
              type="button"
              onClick={handleCancelRestock}
              disabled={restockSubmitting}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => handleOpenRestock(product)}
            className={`mt-4 w-full py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              isOut
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-amber-500 hover:bg-amber-600 text-white'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            Restock
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-sm">
            <Warehouse className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Inventory Management</h1>
            <p className="text-sm text-slate-500">
              Monitor stock levels, restock alerts, and inventory movements
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={summaryLoading || movementsLoading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg shadow-sm transition-colors self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-4 h-4 ${
              summaryLoading || movementsLoading ? 'animate-spin' : ''
            }`}
          />
          Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 bg-white rounded-t-xl px-2 sm:px-4 shadow-sm">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Inventory tabs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'alerts' && alertTotal > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-700">
                    {alertTotal}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {summaryError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
              <span>{summaryError}</span>
              <button
                type="button"
                onClick={fetchSummary}
                className="font-medium underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {summaryLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {[...Array(5)].map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse"
                >
                  <div className="h-4 w-24 bg-slate-200 rounded mb-3" />
                  <div className="h-7 w-32 bg-slate-200 rounded mb-2" />
                  <div className="h-3 w-20 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {summaryCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      onClick={card.onClick}
                      className={`bg-white rounded-xl border border-slate-200 p-5 shadow-sm transition-all ${
                        card.onClick
                          ? 'cursor-pointer hover:shadow-md hover:border-slate-300'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                          {card.label}
                        </p>
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 mt-3 truncate">
                        {card.value}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{card.subtext}</p>
                    </div>
                  );
                })}
              </div>

              {/* Quick Stock Health Panel */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Stock Health Summary
                    </h2>
                    <p className="text-sm text-slate-500">
                      Overview of active SKUs across healthy, low-stock, and depleted states
                    </p>
                  </div>
                  {alertTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('alerts')}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-sm font-medium transition-colors self-start sm:self-auto"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Manage {alertTotal} Stock Alert{alertTotal !== 1 ? 's' : ''}
                    </button>
                  )}
                </div>

                {summary.totalProducts > 0 ? (
                  <div className="space-y-3">
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full transition-all"
                        style={{
                          width: `${(healthyStockCount / summary.totalProducts) * 100}%`,
                        }}
                        title={`Healthy: ${healthyStockCount}`}
                      />
                      <div
                        className="bg-amber-500 h-full transition-all"
                        style={{
                          width: `${(summary.lowStockCount / summary.totalProducts) * 100}%`,
                        }}
                        title={`Low Stock: ${summary.lowStockCount}`}
                      />
                      <div
                        className="bg-red-500 h-full transition-all"
                        style={{
                          width: `${(summary.outOfStockCount / summary.totalProducts) * 100}%`,
                        }}
                        title={`Out of Stock: ${summary.outOfStockCount}`}
                      />
                    </div>
                    <div className="flex flex-wrap gap-6 text-sm text-slate-600">
                      <span className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-emerald-500" />
                        Healthy: <strong className="text-slate-900">{healthyStockCount}</strong>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-amber-500" />
                        Low Stock: <strong className="text-slate-900">{summary.lowStockCount}</strong>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-red-500" />
                        Out of Stock: <strong className="text-slate-900">{summary.outOfStockCount}</strong>
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No active products found in inventory.</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* LOW STOCK ALERTS TAB */}
      {activeTab === 'alerts' && (
        <div className="space-y-8">
          {summaryLoading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
              Loading stock alerts...
            </div>
          ) : (
            <>
              {/* Out of Stock Products (Red Alert) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                      <PackageX className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-red-900">
                        Out of Stock Products
                      </h2>
                      <p className="text-xs text-red-700">
                        Products with 0 units remaining in inventory
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold">
                    {summary.outOfStockProducts.length}
                  </span>
                </div>

                {summary.outOfStockProducts.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    No out-of-stock products. All items are currently available.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {summary.outOfStockProducts.map((product) =>
                      renderProductAlertCard(product, 'out')
                    )}
                  </div>
                )}
              </section>

              {/* Low Stock Products (Amber Warning) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-amber-900">
                        Low Stock Products
                      </h2>
                      <p className="text-xs text-amber-700">
                        Products at or below their minimum stock threshold
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-500 text-white text-xs font-bold">
                    {summary.lowStockProducts.length}
                  </span>
                </div>

                {summary.lowStockProducts.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    No low-stock products right now.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {summary.lowStockProducts.map((product) =>
                      renderProductAlertCard(product, 'low')
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* MOVEMENT HISTORY TAB */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Movement Type
                </label>
                <select
                  value={typeFilter}
                  onChange={handleFilterChange(setTypeFilter)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="">All Movement Types</option>
                  <option value="PURCHASE">PURCHASE</option>
                  <option value="SALE">SALE</option>
                  <option value="ADJUSTMENT">ADJUSTMENT</option>
                  <option value="RETURN">RETURN</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={handleFilterChange(setStartDate)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={handleFilterChange(setEndDate)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  disabled={!typeFilter && !startDate && !endDate}
                  className="w-full px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>

          {movementsError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
              <span>{movementsError}</span>
              <button
                type="button"
                onClick={() => fetchMovements(page)}
                className="font-medium underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Date/Time</th>
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4 text-right">Quantity</th>
                    <th className="py-3.5 px-4 text-right">Previous Stock</th>
                    <th className="py-3.5 px-4 text-right">New Stock</th>
                    <th className="py-3.5 px-4">Reason</th>
                    <th className="py-3.5 px-4">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {movementsLoading ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-slate-500">
                        Loading movement history...
                      </td>
                    </tr>
                  ) : movements.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-slate-500">
                        <div className="flex flex-col items-center gap-2">
                          <ArrowDownUp className="w-8 h-8 text-slate-300" />
                          <p>No inventory movements found for the selected filters.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    movements.map((m) => {
                      const badgeClass =
                        MOVEMENT_BADGES[m.movementType] ||
                        'bg-slate-100 text-slate-700 border border-slate-200';
                      const isPositive = m.quantity > 0;
                      const qtyDisplay = isPositive ? `+${m.quantity}` : `${m.quantity}`;

                      return (
                        <tr key={m.id} className="table-row-hover">
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {formatDateTime(m.createdAt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">
                              {m.product?.name || 'Unknown Product'}
                            </p>
                            <p className="text-xs font-mono text-slate-500">
                              {m.product?.sku || '—'}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeClass}`}
                            >
                              {m.movementType}
                            </span>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-semibold whitespace-nowrap ${
                              isPositive
                                ? 'text-green-600'
                                : m.quantity < 0
                                ? 'text-red-600'
                                : 'text-slate-600'
                            }`}
                          >
                            {qtyDisplay}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-600">
                            {m.previousStock}
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-slate-900">
                            {m.newStock}
                          </td>
                          <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={m.reason || ''}>
                            {m.reason || '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {m.user?.name || 'System'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-slate-50 border-t border-slate-200 text-sm">
              <p className="text-slate-600">
                Showing page <span className="font-semibold text-slate-900">{page}</span> of{' '}
                <span className="font-semibold text-slate-900">{Math.max(1, totalPages)}</span>{' '}
                ({totalMovements} total record{totalMovements !== 1 ? 's' : ''})
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || movementsLoading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || movementsLoading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

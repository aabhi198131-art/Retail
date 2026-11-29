import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  Search,
  Filter,
  Eye,
  Printer,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const PAYMENT_BADGE_STYLES = {
  CASH: 'bg-green-100 text-green-700 border-green-200',
  UPI: 'bg-blue-100 text-blue-700 border-blue-200',
  CARD: 'bg-purple-100 text-purple-700 border-purple-200',
};

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (dateString) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const shortenUuid = (uuid) => {
  if (!uuid) return '-';
  return uuid.length > 12 ? `${uuid.slice(0, 8)}...` : uuid;
};

export default function Transactions() {
  const { isAdmin, isCashier } = useAuth();
  const navigate = useNavigate();

  const [sales, setSales] = useState([]);
  const [cashiers, setCashiers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [cashier, setCashier] = useState('');

  // Pagination & summary
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);

  // Detail modal
  const [selectedSale, setSelectedSale] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch cashiers list for admin filter dropdown
  useEffect(() => {
    if (!isAdmin) return;
    api
      .getUsers()
      .then((data) => {
        setCashiers(data.users || []);
      })
      .catch(() => {
        setCashiers([]);
      });
  }, [isAdmin]);

  // Fetch transactions
  useEffect(() => {
    let cancelled = false;

    const fetchSales = async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page };
        if (search) params.search = search;
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        if (paymentMethod) params.paymentMethod = paymentMethod;
        if (isAdmin && cashier) params.cashier = cashier;

        const data = await api.getSales(params);
        if (cancelled) return;

        setSales(data.sales || []);
        setTotalTransactions(data.total || 0);
        setTotalRevenue(data.totalRevenue || 0);
        setTotalPages(Math.max(1, data.totalPages || 1));
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load transactions.');
          setSales([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSales();
    return () => {
      cancelled = true;
    };
  }, [search, startDate, endDate, paymentMethod, cashier, page, isAdmin]);

  const handleFilterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    searchInput || startDate || endDate || paymentMethod || cashier
  );

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStartDate('');
    setEndDate('');
    setPaymentMethod('');
    setCashier('');
    setPage(1);
  };

  const handleViewDetails = async (id) => {
    setModalOpen(true);
    setDetailLoading(true);
    setSelectedSale(null);
    try {
      const data = await api.getSale(id);
      setSelectedSale(data.sale);
      setStoreSettings(data.storeSettings || null);
    } catch (err) {
      setError(err.message || 'Failed to load transaction details.');
      setModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedSale(null);
  };

  const handlePrintReceipt = (transactionId) => {
    navigate(`/receipt/${transactionId}`);
  };

  const handleExportCsv = () => {
    if (!sales.length) return;
    const headers = [
      'Transaction ID',
      'Date/Time',
      'Cashier',
      'Items Count',
      'Subtotal',
      'Discount',
      'Tax',
      'Total',
      'Payment Method',
    ];
    const rows = sales.map((sale) => {
      const itemsCount = (sale.items || []).reduce(
        (sum, item) => sum + (item.quantity || 0),
        0
      );
      return [
        sale.transactionId,
        formatDateTime(sale.createdAt),
        sale.user?.name || 'Unknown',
        itemsCount,
        Number(sale.subtotal || 0).toFixed(2),
        Number(sale.discount || 0).toFixed(2),
        Number(sale.tax || 0).toFixed(2),
        Number(sale.total || 0).toFixed(2),
        sale.paymentMethod,
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transactions-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getItemsCount = (sale) =>
    (sale.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-sm">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {isCashier ? 'My Transactions' : 'Transactions'}
            </h1>
            <p className="text-sm text-slate-500">
              View, filter, and print receipts for completed sales
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={sales.length === 0 || loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">Total Transactions</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {totalTransactions.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">Total Revenue</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {formatCurrency(totalRevenue)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
            ₹
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter className="w-4 h-4 text-primary-600" />
            <span>Filters</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Clear all
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          } gap-3`}
        >
          {/* Search by Transaction ID */}
          <div className="relative">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Transaction ID
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search transaction ID..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={startDate}
                onChange={handleFilterChange(setStartDate)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>
          </div>

          {/* End Date */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              End Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={endDate}
                onChange={handleFilterChange(setEndDate)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={handleFilterChange(setPaymentMethod)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            >
              <option value="">All Methods</option>
              <option value="CASH">CASH</option>
              <option value="UPI">UPI</option>
              <option value="CARD">CARD</option>
            </select>
          </div>

          {/* Cashier Filter (Admin Only) */}
          {isAdmin && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Cashier
              </label>
              <select
                value={cashier}
                onChange={handleFilterChange(setCashier)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              >
                <option value="">All Cashiers</option>
                {cashiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Transaction ID</th>
                <th className="py-3.5 px-4">Date / Time</th>
                <th className="py-3.5 px-4">Cashier</th>
                <th className="py-3.5 px-4 text-center">Items</th>
                <th className="py-3.5 px-4 text-right">Subtotal</th>
                <th className="py-3.5 px-4 text-right">Discount</th>
                <th className="py-3.5 px-4 text-right">Tax</th>
                <th className="py-3.5 px-4 text-right">Total (₹)</th>
                <th className="py-3.5 px-4 text-center">Payment</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <div className="inline-flex items-center gap-2 text-slate-500">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600" />
                      <span>Loading transactions...</span>
                    </div>
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-400">
                      <Receipt className="w-10 h-10 mb-2 opacity-50" />
                      <p className="text-sm font-medium text-slate-600">
                        No transactions found
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Try adjusting your search or filter criteria
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <span
                        title={sale.transactionId}
                        className="font-mono text-xs font-medium text-slate-700 bg-slate-100 px-2 py-1 rounded"
                      >
                        {shortenUuid(sale.transactionId)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                      {sale.user?.name || 'Unknown'}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-700">
                      <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                        {getItemsCount(sale)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 whitespace-nowrap">
                      {formatCurrency(sale.subtotal)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 whitespace-nowrap">
                      {sale.discount > 0 ? (
                        <span className="text-amber-600">
                          -{formatCurrency(sale.discount)}
                        </span>
                      ) : (
                        formatCurrency(0)
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 whitespace-nowrap">
                      {formatCurrency(sale.tax)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(sale.total)}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          PAYMENT_BADGE_STYLES[sale.paymentMethod] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {sale.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(sale.id)}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintReceipt(sale.transactionId)}
                          title="Print Receipt"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm('Delete this unwanted transaction?')) return;
                              try {
                                await api.deleteSale(sale.id);
                                toast.success('Transaction deleted');
                                fetchSales();
                              } catch (err) {
                                toast.error(err.message || 'Failed to delete transaction');
                              }
                            }}
                            title="Delete Transaction"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalTransactions > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 border-t border-slate-200 bg-slate-50/50 text-sm">
            <p className="text-slate-500">
              Page <span className="font-semibold text-slate-700">{page}</span> of{' '}
              <span className="font-semibold text-slate-700">{totalPages}</span> (
              {totalTransactions} total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transaction Detail Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Transaction Receipt
                  </h2>
                  {storeSettings?.storeName && (
                    <p className="text-xs text-slate-500">
                      {storeSettings.storeName}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 receipt-print">
              {detailLoading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-500">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-3" />
                  <p className="text-sm">Loading receipt details...</p>
                </div>
              ) : selectedSale ? (
                <>
                  {/* Receipt Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Transaction ID</p>
                      <p className="font-mono text-xs font-semibold text-slate-800 mt-0.5 break-all">
                        {selectedSale.transactionId}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Date &amp; Time</p>
                      <p className="font-medium text-slate-800 mt-0.5">
                        {formatDateTime(selectedSale.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Cashier</p>
                      <p className="font-medium text-slate-800 mt-0.5">
                        {selectedSale.user?.name || 'Unknown'}
                      </p>
                    </div>
                  </div>

                  {/* Items Table */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-2">
                      Purchased Items
                    </h3>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                            <th className="py-2.5 px-3">Product</th>
                            <th className="py-2.5 px-3">SKU</th>
                            <th className="py-2.5 px-3 text-center">Qty</th>
                            <th className="py-2.5 px-3 text-right">Price</th>
                            <th className="py-2.5 px-3 text-right">Discount</th>
                            <th className="py-2.5 px-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(selectedSale.items || []).map((item) => (
                            <tr key={item.id}>
                              <td className="py-2.5 px-3 font-medium text-slate-800">
                                {item.product?.name || 'Product'}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                                {item.product?.sku || '-'}
                              </td>
                              <td className="py-2.5 px-3 text-center text-slate-700">
                                {item.quantity}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-600">
                                {formatCurrency(item.price)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-600">
                                {formatCurrency(item.discount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                                {formatCurrency(item.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Summary & Payment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Payment Info */}
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 text-sm">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Payment Details
                      </h3>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Method</span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            PAYMENT_BADGE_STYLES[selectedSale.paymentMethod] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {selectedSale.paymentMethod}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Amount Paid</span>
                        <span className="font-medium text-slate-800">
                          {formatCurrency(selectedSale.amountPaid)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Change</span>
                        <span className="font-medium text-slate-800">
                          {formatCurrency(selectedSale.change)}
                        </span>
                      </div>
                    </div>

                    {/* Bill Summary */}
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-sm">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Bill Summary
                      </h3>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Subtotal</span>
                        <span className="font-medium text-slate-800">
                          {formatCurrency(selectedSale.subtotal)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Discount</span>
                        <span className="font-medium text-amber-600">
                          -{formatCurrency(selectedSale.discount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">
                          Tax{selectedSale.taxRate ? ` (${selectedSale.taxRate}%)` : ''}
                        </span>
                        <span className="font-medium text-slate-800">
                          {formatCurrency(selectedSale.tax)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                        <span className="font-bold text-slate-900">Grand Total</span>
                        <span className="text-lg font-bold text-primary-600">
                          {formatCurrency(selectedSale.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 no-print">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
              {selectedSale && (
                <button
                  type="button"
                  onClick={() => handlePrintReceipt(selectedSale.transactionId)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  Print Receipt
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

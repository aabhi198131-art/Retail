import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Search,
  Plus,
  Minus,
  X,
  ShoppingCart,
  CreditCard,
  Banknote,
  Smartphone,
  Trash2,
  Receipt,
  AlertCircle,
  Check,
} from 'lucide-react';
import api from '../services/api';

export default function POS() {
  const navigate = useNavigate();
  const searchInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [initialProducts, setInitialProducts] = useState([]);
  const [searching, setSearching] = useState(false);

  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountPaid, setAmountPaid] = useState('');
  const [billDiscount, setBillDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState({
    storeName: 'SmartRetail Store',
    taxRate: 0,
    currencySymbol: '₹',
    receiptFooter: 'Thank you for shopping with us!',
  });
  const [stockError, setStockError] = useState('');
  const [receiptData, setReceiptData] = useState(null);

  const fetchInitialData = useCallback(async () => {
    try {
      const [settingsRes, productsRes] = await Promise.all([
        api.getSettings(),
        api.getProducts({ limit: 40 }),
      ]);
      if (settingsRes?.settings) {
        setSettings(settingsRes.settings);
      }
      if (productsRes?.products) {
        setInitialProducts(productsRes.products);
        setSearchResults(productsRes.products);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load POS data');
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
    searchInputRef.current?.focus();
  }, [fetchInitialData]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(initialProducts);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchProducts(trimmed);
        setSearchResults(res.products || []);
      } catch (err) {
        toast.error(err.message || 'Product search failed');
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, initialProducts]);

  const addToCart = useCallback((product) => {
    if (!product || product.stock <= 0) {
      toast.error(`${product?.name || 'Product'} is out of stock`);
      return;
    }

    setStockError('');
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => item.product.id === product.id
      );

      if (existingIndex !== -1) {
        const existingItem = prevCart[existingIndex];
        if (existingItem.quantity + 1 > product.stock) {
          const msg = `Only ${product.stock} unit(s) of ${product.name} available in stock`;
          setStockError(msg);
          toast.error(msg);
          return prevCart;
        }
        const updated = [...prevCart];
        updated[existingIndex] = {
          ...existingItem,
          product,
          quantity: existingItem.quantity + 1,
        };
        return updated;
      }

      return [...prevCart, { product, quantity: 1, discount: 0 }];
    });
  }, []);

  const updateQuantity = useCallback((productId, newQty) => {
    const parsedQty = parseInt(newQty, 10);

    setCart((prevCart) => {
      const target = prevCart.find((item) => item.product.id === productId);
      if (!target) return prevCart;

      if (Number.isNaN(parsedQty) || parsedQty < 1) {
        toast.error('Minimum quantity is 1');
        return prevCart.map((item) =>
          item.product.id === productId ? { ...item, quantity: 1 } : item
        );
      }

      if (parsedQty > target.product.stock) {
        const msg = `Cannot exceed available stock (${target.product.stock}) for ${target.product.name}`;
        setStockError(msg);
        toast.error(msg);
        return prevCart.map((item) =>
          item.product.id === productId
            ? { ...item, quantity: target.product.stock }
            : item
        );
      }

      setStockError('');
      return prevCart.map((item) => {
        if (item.product.id !== productId) return item;
        const maxItemDiscount = item.product.sellingPrice * parsedQty;
        const adjustedDiscount = Math.min(item.discount || 0, maxItemDiscount);
        return {
          ...item,
          quantity: parsedQty,
          discount: adjustedDiscount,
        };
      });
    });
  }, []);

  const removeFromCart = useCallback((productId) => {
    setStockError('');
    setCart((prevCart) =>
      prevCart.filter((item) => item.product.id !== productId)
    );
  }, []);

  const updateItemDiscount = useCallback((productId, discount) => {
    const rawValue = discount === '' ? 0 : parseFloat(discount);

    setCart((prevCart) =>
      prevCart.map((item) => {
        if (item.product.id !== productId) return item;
        const maxDiscount = item.product.sellingPrice * item.quantity;

        if (Number.isNaN(rawValue) || rawValue < 0) {
          return { ...item, discount: 0 };
        }
        if (rawValue > maxDiscount) {
          toast.error(
            `Discount cannot exceed item total (₹${maxDiscount.toFixed(2)})`
          );
          return { ...item, discount: maxDiscount };
        }
        return { ...item, discount: rawValue };
      })
    );
  }, []);

  const calculateTotals = useCallback(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + item.product.sellingPrice * item.quantity,
      0
    );
    const itemDiscounts = cart.reduce(
      (sum, item) => sum + (parseFloat(item.discount) || 0),
      0
    );
    const parsedBillDiscount = Math.max(0, parseFloat(billDiscount) || 0);
    const afterDiscounts = Math.max(
      0,
      subtotal - itemDiscounts - parsedBillDiscount
    );
    const taxRate = parseFloat(settings?.taxRate) || 0;
    const tax = afterDiscounts * (taxRate / 100);
    const total = afterDiscounts + tax;

    return {
      subtotal,
      itemDiscounts,
      billDiscount: parsedBillDiscount,
      tax,
      total,
    };
  }, [cart, billDiscount, settings]);

  const totals = calculateTotals();
  const afterItemDiscounts = Math.max(0, totals.subtotal - totals.itemDiscounts);
  const isBillDiscountInvalid = totals.billDiscount > afterItemDiscounts;
  const parsedAmountPaid = parseFloat(amountPaid);
  const cashReceived = Number.isNaN(parsedAmountPaid) ? 0 : parsedAmountPaid;
  const isCashInsufficient =
    paymentMethod === 'CASH' &&
    Math.round(cashReceived * 100) < Math.round(totals.total * 100);
  const cashChange =
    paymentMethod === 'CASH' ? Math.max(0, cashReceived - totals.total) : 0;

  const isCheckoutDisabled =
    loading ||
    cart.length === 0 ||
    isBillDiscountInvalid ||
    (paymentMethod === 'CASH' && (amountPaid === '' || isCashInsufficient));

  const handleSearchKeyDown = async (e) => {
    if (e.key !== 'Enter') return;
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    try {
      const res = await api.searchProducts(trimmed);
      const products = res.products || [];
      setSearchResults(products);

      const exactMatch = products.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === trimmed.toLowerCase()) ||
          p.sku.toLowerCase() === trimmed.toLowerCase()
      );

      if (exactMatch) {
        addToCart(exactMatch);
        setSearchQuery('');
        setSearchResults(initialProducts);
      }
    } catch (err) {
      toast.error(err.message || 'Search failed');
    }
  };

  const handleClearCart = () => {
    setCart([]);
    setBillDiscount('');
    setAmountPaid('');
    setNotes('');
    setStockError('');
    searchInputRef.current?.focus();
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    if (isBillDiscountInvalid) {
      toast.error('Bill discount cannot exceed subtotal after item discounts');
      return;
    }

    if (paymentMethod === 'CASH' && (amountPaid === '' || isCashInsufficient)) {
      toast.error(
        `Insufficient cash received. Total is ₹${totals.total.toFixed(2)}`
      );
      return;
    }

    setLoading(true);
    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          discount: parseFloat(item.discount) || 0,
        })),
        paymentMethod,
        amountPaid:
          paymentMethod === 'CASH' ? cashReceived : Number(totals.total.toFixed(2)),
        discount: totals.billDiscount,
        notes: notes.trim() || undefined,
      };

      const data = await api.checkout(payload);
      toast.success(data.message || 'Sale completed successfully!');

      setReceiptData({
        sale: data.sale,
        receipt: data.receipt,
      });

      setCart([]);
      setBillDiscount('');
      setAmountPaid('');
      setNotes('');
      setStockError('');

      // Refresh products so updated stock is immediately reflected
      const productsRes = await api.getProducts({ limit: 40 });
      if (productsRes?.products) {
        setInitialProducts(productsRes.products);
        if (!searchQuery.trim()) {
          setSearchResults(productsRes.products);
        } else {
          const refreshedSearch = await api.searchProducts(searchQuery.trim());
          setSearchResults(refreshedSearch.products || []);
        }
      }
    } catch (err) {
      toast.error(err.message || 'Checkout failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleNewSale = () => {
    setReceiptData(null);
    setPaymentMethod('CASH');
    setSearchQuery('');
    setSearchResults(initialProducts);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleViewReceipt = () => {
    const saleId = receiptData?.sale?.id || receiptData?.receipt?.transactionId;
    setReceiptData(null);
    if (saleId) {
      navigate(`/receipt/${saleId}`);
    }
  };

  const totalUnitsInCart = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Point of Sale
          </h1>
          <p className="text-sm text-slate-500">
            Scan barcode or search products to create a bill
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm">
          <span className="font-medium text-slate-800">
            {settings?.storeName || 'SmartRetail Store'}
          </span>
          <span className="text-slate-300">|</span>
          <span>Tax: {settings?.taxRate ?? 0}%</span>
        </div>
      </div>

      {/* Main Two-Column POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT SIDE: Product Search & Results */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          {/* Search Input Bar */}
          <div className="p-4 border-b border-slate-200 bg-slate-50/70">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search by name, SKU, or barcode..."
                className="pos-search w-full pl-11 pr-10 py-3 bg-white border border-slate-300 rounded-xl text-sm sm:text-base text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary-500 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                {searching
                  ? 'Searching products...'
                  : `${searchResults.length} product${
                      searchResults.length === 1 ? '' : 's'
                    } ${searchQuery.trim() ? 'found' : 'available'}`}
              </span>
              <span>Press Enter on barcode/SKU to quick-add</span>
            </div>
          </div>

          {/* Product Results Grid */}
          <div className="p-4 max-h-[calc(100vh-260px)] min-h-[340px] overflow-y-auto">
            {searching ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <div className="w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-sm">Searching catalog...</p>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400">
                <Search className="w-10 h-10 mb-2 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">
                  No products found
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Try searching with a different name, SKU, or barcode
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {searchResults.map((product) => {
                  const isOutOfStock = product.stock <= 0;
                  const isLowStock =
                    product.stock > 0 && product.stock <= product.minStock;
                  const cartItem = cart.find(
                    (item) => item.product.id === product.id
                  );
                  const qtyInCart = cartItem ? cartItem.quantity : 0;

                  return (
                    <div
                      key={product.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between transition ${
                        isOutOfStock
                          ? 'bg-slate-50 border-slate-200 opacity-75'
                          : 'bg-white border-slate-200 hover:border-primary-300 hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 truncate max-w-[140px]">
                            {product.category?.name || 'Uncategorized'}
                          </span>
                          {isOutOfStock ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700">
                              Out of Stock
                            </span>
                          ) : isLowStock ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              <AlertCircle className="w-3 h-3" />
                              Low Stock
                            </span>
                          ) : null}
                        </div>

                        <h3 className="font-semibold text-slate-900 text-sm leading-snug line-clamp-2">
                          {product.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono">
                          SKU: {product.sku}
                        </p>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <div className="flex items-baseline justify-between mb-2.5">
                          <span className="text-base font-bold text-slate-900">
                            ₹{Number(product.sellingPrice).toFixed(2)}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              isOutOfStock
                                ? 'text-red-600'
                                : isLowStock
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            Stock: {product.stock} {product.unit || 'pcs'}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => addToCart(product)}
                          className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition ${
                            isOutOfStock
                              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              : 'bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white shadow-sm'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                          <span>
                            {isOutOfStock
                              ? 'Out of Stock'
                              : qtyInCart > 0
                              ? `Add to Cart (${qtyInCart})`
                              : 'Add to Cart'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDE: Shopping Cart & Checkout */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          {/* Cart Header */}
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base leading-tight">
                  Current Bill
                </h2>
                <p className="text-xs text-slate-500">
                  {cart.length} {cart.length === 1 ? 'item' : 'items'} ({totalUnitsInCart}{' '}
                  {totalUnitsInCart === 1 ? 'unit' : 'units'})
                </p>
              </div>
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleClearCart}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 border border-red-200 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Cart
              </button>
            )}
          </div>

          {/* Stock Validation Banner */}
          {stockError && (
            <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{stockError}</span>
              </div>
              <button
                type="button"
                onClick={() => setStockError('')}
                className="text-red-500 hover:text-red-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Cart Items List */}
          <div className="p-4 space-y-3 max-h-[300px] overflow-y-auto border-b border-slate-200">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <ShoppingCart className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">
                  Your cart is empty
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Add products from the left panel to begin billing
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const lineGross = item.product.sellingPrice * item.quantity;
                const lineTotal = Math.max(
                  0,
                  lineGross - (parseFloat(item.discount) || 0)
                );

                return (
                  <div
                    key={item.product.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          ₹{Number(item.product.sellingPrice).toFixed(2)} each
                          <span className="mx-1.5 text-slate-300">•</span>
                          Avail: {item.product.stock}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        aria-label={`Remove ${item.product.name}`}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {/* Quantity Controls */}
                      <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.product.id, item.quantity - 1)
                          }
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={item.product.stock}
                          value={item.quantity}
                          onChange={(e) =>
                            updateQuantity(item.product.id, e.target.value)
                          }
                          aria-label={`Quantity for ${item.product.name}`}
                          className="w-11 text-center text-xs font-semibold text-slate-900 py-1 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.product.id, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Item Discount Input */}
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`item-discount-${item.product.id}`}
                          className="text-[11px] text-slate-500 font-medium"
                        >
                          Disc (₹):
                        </label>
                        <input
                          id={`item-discount-${item.product.id}`}
                          type="number"
                          min={0}
                          max={lineGross}
                          step="0.01"
                          value={item.discount === 0 ? '' : item.discount}
                          placeholder="0"
                          onChange={(e) =>
                            updateItemDiscount(item.product.id, e.target.value)
                          }
                          className="w-16 px-2 py-1 text-xs text-right border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-primary-500"
                        />
                      </div>

                      {/* Item Total */}
                      <div className="text-right ml-auto">
                        <span className="text-sm font-bold text-slate-900">
                          ₹{lineTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bill Summary Section */}
          <div className="p-4 space-y-2.5 border-b border-slate-200 bg-slate-50/40 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-medium text-slate-900">
                ₹{totals.subtotal.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-600">
              <span>Item Discounts</span>
              <span className="font-medium text-emerald-600">
                -₹{totals.itemDiscounts.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="bill-discount"
                className="text-slate-600 whitespace-nowrap"
              >
                Bill Discount (₹)
              </label>
              <input
                id="bill-discount"
                type="number"
                min={0}
                step="0.01"
                value={billDiscount}
                onChange={(e) => setBillDiscount(e.target.value)}
                placeholder="0.00"
                className={`w-28 px-2.5 py-1.5 text-right text-sm border rounded-lg bg-white focus:outline-none ${
                  isBillDiscountInvalid
                    ? 'border-red-400 focus:border-red-500 text-red-600'
                    : 'border-slate-300 focus:border-primary-500'
                }`}
              />
            </div>

            {isBillDiscountInvalid && (
              <p className="text-xs text-red-600 text-right">
                Bill discount cannot exceed ₹{afterItemDiscounts.toFixed(2)}
              </p>
            )}

            <div className="flex items-center justify-between text-slate-600">
              <span>Tax ({settings?.taxRate ?? 0}%)</span>
              <span className="font-medium text-slate-900">
                ₹{totals.tax.toFixed(2)}
              </span>
            </div>

            <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">
                Grand Total
              </span>
              <span className="text-2xl font-extrabold text-primary-700">
                ₹{totals.total.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Payment Section */}
          <div className="p-4 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Payment Method
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'CASH', label: 'Cash', icon: Banknote },
                  { id: 'UPI', label: 'UPI', icon: Smartphone },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                ].map((method) => {
                  const Icon = method.icon;
                  const active = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                        active
                          ? 'bg-primary-600 border-primary-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{method.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentMethod === 'CASH' && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="amount-received"
                    className="text-sm font-medium text-slate-700"
                  >
                    Amount Received (₹)
                  </label>
                  <input
                    id="amount-received"
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    placeholder={totals.total.toFixed(2)}
                    className="w-36 px-3 py-2 text-right text-sm font-semibold border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-primary-500"
                  />
                </div>

                {cart.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAmountPaid(totals.total.toFixed(2))}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                    >
                      Exact (₹{totals.total.toFixed(2)})
                    </button>
                    {[100, 500, 1000, 2000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmountPaid(String(preset))}
                        className="px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        ₹{preset}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-slate-200 text-sm">
                  <span className="font-medium text-slate-600">Change:</span>
                  {amountPaid !== '' && isCashInsufficient ? (
                    <span className="font-semibold text-red-600">
                      Insufficient (Short ₹
                      {(totals.total - cashReceived).toFixed(2)})
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-700 text-base">
                      Change: ₹{cashChange.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional bill notes..."
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white text-slate-700 placeholder-slate-400 focus:outline-none focus:border-primary-500"
              />
            </div>

            <button
              type="button"
              disabled={isCheckoutDisabled}
              onClick={handleCheckout}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
            >
              {loading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing Sale...</span>
                </>
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  <span>
                    Complete Sale
                    {cart.length > 0 ? ` • ₹${totals.total.toFixed(2)}` : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Receipt Summary Modal */}
      {receiptData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            {/* Modal Banner */}
            <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between no-print">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                  <Check className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-tight">
                    Sale Completed!
                  </h3>
                  <p className="text-xs text-emerald-100">
                    Receipt #{receiptData.receipt?.transactionId || receiptData.sale?.transactionId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNewSale}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Receipt Content */}
            <div className="p-6 receipt-print">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
                <h4 className="font-bold text-base text-slate-900">
                  {settings?.storeName || 'SmartRetail Store'}
                </h4>
                {settings?.address && (
                  <p className="text-xs text-slate-500">{settings.address}</p>
                )}
                {settings?.phone && (
                  <p className="text-xs text-slate-500">Tel: {settings.phone}</p>
                )}
              </div>

              <div className="text-xs text-slate-600 space-y-1 border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="flex justify-between">
                  <span>Txn ID:</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {receiptData.receipt?.transactionId || receiptData.sale?.transactionId}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>
                    {new Date(
                      receiptData.receipt?.date ||
                        receiptData.sale?.createdAt ||
                        Date.now()
                    ).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Cashier:</span>
                  <span>
                    {receiptData.receipt?.cashier ||
                      receiptData.sale?.user?.name ||
                      'Staff'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Payment:</span>
                  <span className="font-semibold">
                    {receiptData.receipt?.paymentMethod ||
                      receiptData.sale?.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Receipt Items */}
              <div className="space-y-1.5 max-h-44 overflow-y-auto border-b border-dashed border-slate-300 pb-3 mb-3 text-xs">
                {(receiptData.receipt?.items || receiptData.sale?.items || []).map(
                  (item, index) => (
                    <div
                      key={item.id || index}
                      className="flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">
                          {item.product?.name || `Item #${item.productId}`}
                        </p>
                        <p className="text-slate-500">
                          {item.quantity} × ₹{Number(item.price).toFixed(2)}
                          {item.discount > 0
                            ? ` (-₹${Number(item.discount).toFixed(2)})`
                            : ''}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900 whitespace-nowrap">
                        ₹{Number(item.total).toFixed(2)}
                      </span>
                    </div>
                  )
                )}
              </div>

              {/* Receipt Totals */}
              <div className="space-y-1 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>
                    ₹
                    {Number(
                      receiptData.receipt?.subtotal ?? receiptData.sale?.subtotal ?? 0
                    ).toFixed(2)}
                  </span>
                </div>
                {(receiptData.receipt?.discount ?? receiptData.sale?.discount ?? 0) >
                  0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Bill Discount:</span>
                    <span>
                      -₹
                      {Number(
                        receiptData.receipt?.discount ??
                          receiptData.sale?.discount ??
                          0
                      ).toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tax:</span>
                  <span>
                    ₹
                    {Number(
                      receiptData.receipt?.tax ?? receiptData.sale?.tax ?? 0
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Total:</span>
                  <span>
                    ₹
                    {Number(
                      receiptData.receipt?.total ?? receiptData.sale?.total ?? 0
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Amount Paid:</span>
                  <span>
                    ₹
                    {Number(
                      receiptData.receipt?.amountPaid ??
                        receiptData.sale?.amountPaid ??
                        0
                    ).toFixed(2)}
                  </span>
                </div>
                {(receiptData.receipt?.change ?? receiptData.sale?.change ?? 0) >
                  0 && (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>Change:</span>
                    <span>
                      ₹
                      {Number(
                        receiptData.receipt?.change ??
                          receiptData.sale?.change ??
                          0
                      ).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              {settings?.receiptFooter && (
                <p className="mt-4 pt-3 border-t border-dashed border-slate-300 text-center text-[11px] text-slate-500">
                  {settings.receiptFooter}
                </p>
              )}
            </div>

            {/* Modal Actions */}
            <div className="px-6 pb-6 pt-2 flex flex-col sm:flex-row gap-2.5 no-print">
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-4 h-4" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={handleViewReceipt}
                className="flex-1 py-2.5 px-3 rounded-xl border border-primary-200 bg-primary-50 hover:bg-primary-100 text-primary-700 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-4 h-4" />
                View Receipt
              </button>
              <button
                type="button"
                onClick={handleNewSale}
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Sale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

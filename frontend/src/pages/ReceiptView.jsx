import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Printer, ArrowLeft, Download, Store } from 'lucide-react';
import api from '../services/api';

export default function ReceiptView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sale, setSale] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const fetchReceipt = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await api.getSale(id);
        if (isMounted) {
          setSale(data.sale);
          setStoreSettings(data.storeSettings || null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load receipt.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    if (id) {
      fetchReceipt();
    } else {
      setError('Invalid receipt ID.');
      setLoading(false);
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  const currency = storeSettings?.currencySymbol || '₹';

  const formatAmount = (value) => {
    const num = Number(value || 0);
    return `${currency}${num.toFixed(2)}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    if (!sale) return;

    const previousTitle = document.title;
    document.title = `Receipt-${sale.transactionId}`;

    const itemsHtml = (sale.items || [])
      .map((item) => {
        const name = item.product?.name || 'Item';
        const discountLine =
          item.discount > 0
            ? `<div style="font-size:11px;color:#555;padding-left:8px;">Discount: -${formatAmount(item.discount)}</div>`
            : '';
        return `
          <div style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <span style="flex:1;">${item.quantity} x ${name}</span>
              <span style="white-space:nowrap;font-weight:600;">${formatAmount(item.total)}</span>
            </div>
            ${discountLine}
          </div>
        `;
      })
      .join('');

    const printableHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Receipt-${sale.transactionId}</title>
          <style>
            @page { size: 80mm auto; margin: 4mm; }
            body {
              font-family: 'Courier New', Courier, monospace;
              width: 80mm;
              margin: 0 auto;
              padding: 12px;
              color: #000;
              font-size: 12px;
              line-height: 1.4;
              box-sizing: border-box;
            }
            .center { text-align: center; }
            .bold { font-weight: 700; }
            .store-name { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
            .muted { font-size: 11px; color: #444; }
            .divider { border-top: 1px dashed #666; margin: 10px 0; }
            .row { display: flex; justify-content: space-between; margin: 3px 0; }
            .total-row { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; margin: 4px 0; }
          </style>
        </head>
        <body>
          <div class="center">
            <div class="store-name">${storeSettings?.storeName || 'SmartRetail Store'}</div>
            ${storeSettings?.address ? `<div class="muted">${storeSettings.address}</div>` : ''}
            ${storeSettings?.phone ? `<div class="muted">Tel: ${storeSettings.phone}</div>` : ''}
            ${storeSettings?.email ? `<div class="muted">${storeSettings.email}</div>` : ''}
          </div>
          <div class="divider"></div>
          <div class="row"><span>Receipt #:</span><span class="bold">${sale.transactionId}</span></div>
          <div class="row"><span>Date:</span><span>${formatDate(sale.createdAt)}</span></div>
          <div class="row"><span>Cashier:</span><span>${sale.user?.name || 'Staff'}</span></div>
          <div class="divider"></div>
          ${itemsHtml}
          <div class="divider"></div>
          <div class="row"><span>Subtotal</span><span>${formatAmount(sale.subtotal)}</span></div>
          ${sale.discount > 0 ? `<div class="row"><span>Discount</span><span>-${formatAmount(sale.discount)}</span></div>` : ''}
          ${sale.tax > 0 ? `<div class="row"><span>Tax (${sale.taxRate || 0}%)</span><span>${formatAmount(sale.tax)}</span></div>` : ''}
          <div class="total-row"><span>TOTAL</span><span>${formatAmount(sale.total)}</span></div>
          <div class="divider"></div>
          <div class="row"><span>Payment Method</span><span class="bold">${sale.paymentMethod}</span></div>
          <div class="row"><span>Amount Paid</span><span>${formatAmount(sale.amountPaid)}</span></div>
          ${sale.paymentMethod === 'CASH' && sale.change > 0 ? `<div class="row"><span>Change</span><span>${formatAmount(sale.change)}</span></div>` : ''}
          <div class="divider"></div>
          <div class="center muted">
            ${storeSettings?.receiptFooter && storeSettings.receiptFooter !== 'Thank you for shopping with us!' ? `<p>${storeSettings.receiptFooter}</p>` : ''}
            <p class="bold">Thank you for shopping with us!</p>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=420,height=700');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(printableHtml);
      printWindow.document.close();
    } else {
      window.print();
    }

    setTimeout(() => {
      document.title = previousTitle;
    }, 500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600 mb-3"></div>
        <p className="text-sm text-slate-500 font-medium">Loading receipt...</p>
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-sm w-full text-center">
          <Store className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-800 mb-1">Receipt Unavailable</h2>
          <p className="text-sm text-slate-500 mb-5">{error || 'Transaction could not be found.'}</p>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 flex flex-col items-center">
      {/* Action Buttons */}
      <div className="no-print w-full max-w-sm mb-5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>

      {/* 80mm Receipt Container */}
      <div className="receipt-print w-full max-w-sm bg-white text-slate-900 shadow-md border border-slate-200 rounded-lg p-6 font-mono text-xs leading-relaxed">
        {/* Store Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <Store className="w-5 h-5 text-slate-800" />
            <h1 className="text-lg font-bold tracking-tight uppercase">
              {storeSettings?.storeName || 'SmartRetail Store'}
            </h1>
          </div>
          {storeSettings?.address && (
            <p className="text-[11px] text-slate-600">{storeSettings.address}</p>
          )}
          {storeSettings?.phone && (
            <p className="text-[11px] text-slate-600">Tel: {storeSettings.phone}</p>
          )}
          {storeSettings?.email && (
            <p className="text-[11px] text-slate-600">{storeSettings.email}</p>
          )}
        </div>

        <div className="border-t border-dashed border-slate-400 my-3" />

        {/* Transaction Metadata */}
        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Receipt #:</span>
            <span className="font-semibold text-right break-all">{sale.transactionId}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Date:</span>
            <span className="text-right">{formatDate(sale.createdAt)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Cashier:</span>
            <span className="text-right">{sale.user?.name || 'Staff'}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-400 my-3" />

        {/* Items Table */}
        <div className="space-y-2">
          <div className="flex justify-between text-[11px] font-semibold uppercase text-slate-600">
            <span>Item</span>
            <span>Amount</span>
          </div>
          {(sale.items || []).map((item) => (
            <div key={item.id || `${item.productId}-${item.quantity}`} className="space-y-0.5">
              <div className="flex justify-between items-start gap-2">
                <span className="flex-1">
                  {item.quantity} x {item.product?.name || 'Item'}
                </span>
                <span className="text-right font-semibold whitespace-nowrap">
                  {formatAmount(item.total)}
                </span>
              </div>
              {item.discount > 0 && (
                <div className="flex justify-between text-[11px] text-slate-600 pl-3">
                  <span>Item Discount</span>
                  <span>-{formatAmount(item.discount)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-slate-400 my-3" />

        {/* Totals */}
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-600">Subtotal</span>
            <span>{formatAmount(sale.subtotal)}</span>
          </div>
          {sale.discount > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Discount</span>
              <span>-{formatAmount(sale.discount)}</span>
            </div>
          )}
          {sale.tax > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Tax ({sale.taxRate || 0}%)</span>
              <span>{formatAmount(sale.tax)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-1 text-base font-bold">
            <span>TOTAL</span>
            <span>{formatAmount(sale.total)}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-400 my-3" />

        {/* Payment Details */}
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-600">Payment Method</span>
            <span className="font-semibold">{sale.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Amount Paid</span>
            <span>{formatAmount(sale.amountPaid)}</span>
          </div>
          {sale.paymentMethod === 'CASH' && sale.change > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Change</span>
              <span>{formatAmount(sale.change)}</span>
            </div>
          )}
        </div>

        <div className="border-t border-dashed border-slate-400 my-3" />

        {/* Footer */}
        <div className="text-center space-y-1 text-[11px] text-slate-600">
          {storeSettings?.receiptFooter &&
            storeSettings.receiptFooter !== 'Thank you for shopping with us!' && (
              <p>{storeSettings.receiptFooter}</p>
            )}
          <p className="font-semibold text-slate-800">Thank you for shopping with us!</p>
        </div>
      </div>
    </div>
  );
}

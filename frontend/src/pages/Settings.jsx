import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Settings as SettingsIcon, Store, Save, Key } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function Settings() {
  const { user } = useAuth();

  const [storeForm, setStoreForm] = useState({
    storeName: '',
    address: '',
    phone: '',
    email: '',
    taxRate: 5,
    currencySymbol: '₹',
    receiptFooter: '',
  });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchSettings = async () => {
      try {
        const data = await api.getSettings();
        const settings = data.settings || data;
        if (isMounted && settings) {
          setStoreForm({
            storeName: settings.storeName ?? '',
            address: settings.address ?? '',
            phone: settings.phone ?? '',
            email: settings.email ?? '',
            taxRate: settings.taxRate ?? 0,
            currencySymbol: settings.currencySymbol ?? '₹',
            receiptFooter: settings.receiptFooter ?? '',
          });
        }
      } catch (error) {
        if (isMounted) {
          toast.error(error.message || 'Failed to load store settings.');
        }
      } finally {
        if (isMounted) {
          setLoadingSettings(false);
        }
      }
    };

    fetchSettings();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleStoreChange = (e) => {
    const { name, value } = e.target;
    setStoreForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();

    if (!storeForm.storeName.trim()) {
      toast.error('Store name is required.');
      return;
    }

    const parsedTaxRate = parseFloat(storeForm.taxRate);
    if (Number.isNaN(parsedTaxRate) || parsedTaxRate < 0 || parsedTaxRate > 100) {
      toast.error('Tax rate must be between 0 and 100.');
      return;
    }

    setSavingSettings(true);
    try {
      const response = await api.updateSettings({
        storeName: storeForm.storeName.trim(),
        address: storeForm.address.trim(),
        phone: storeForm.phone.trim(),
        email: storeForm.email.trim(),
        taxRate: parsedTaxRate,
        currencySymbol: storeForm.currencySymbol.trim() || '₹',
        receiptFooter: storeForm.receiptFooter.trim(),
      });
      toast.success(response.message || 'Store settings saved successfully.');
    } catch (error) {
      toast.error(error.message || 'Failed to update store settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();

    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword) {
      toast.error('Current password is required.');
      return;
    }

    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const response = await api.changePassword(currentPassword, newPassword);
      toast.success(response.message || 'Password updated successfully.');
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (error) {
      toast.error(error.message || 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">
            Manage store configuration, receipt details, and account security
          </p>
        </div>
      </div>

      {/* Store Settings Section */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <Store className="w-5 h-5 text-primary-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Store Settings</h2>
            <p className="text-xs text-slate-500">
              Information displayed on invoices, receipts, and POS billing
            </p>
          </div>
        </div>

        {loadingSettings ? (
          <div className="p-6 flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
          </div>
        ) : (
          <form onSubmit={handleSaveSettings} className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="storeName"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Store Name
                </label>
                <input
                  id="storeName"
                  name="storeName"
                  type="text"
                  required
                  value={storeForm.storeName}
                  onChange={handleStoreChange}
                  placeholder="SmartRetail Store"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={storeForm.email}
                  onChange={handleStoreChange}
                  placeholder="store@smartretail.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Phone
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="text"
                  value={storeForm.phone}
                  onChange={handleStoreChange}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="taxRate"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Tax Rate (%)
                  </label>
                  <input
                    id="taxRate"
                    name="taxRate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={storeForm.taxRate}
                    onChange={handleStoreChange}
                    placeholder="5"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="currencySymbol"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Currency Symbol
                  </label>
                  <input
                    id="currencySymbol"
                    name="currencySymbol"
                    type="text"
                    maxLength={5}
                    value={storeForm.currencySymbol}
                    onChange={handleStoreChange}
                    placeholder="₹"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="address"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Address
              </label>
              <textarea
                id="address"
                name="address"
                rows={3}
                value={storeForm.address}
                onChange={handleStoreChange}
                placeholder="123 Main Street, City"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="receiptFooter"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Receipt Footer
              </label>
              <textarea
                id="receiptFooter"
                name="receiptFooter"
                rows={2}
                value={storeForm.receiptFooter}
                onChange={handleStoreChange}
                placeholder="Thank you for shopping with us!"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Change Password Section */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <Key className="w-5 h-5 text-primary-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>
            <p className="text-xs text-slate-500">
              Update account password{user?.email ? ` for ${user.email}` : ''}
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePassword} className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Current Password
              </label>
              <input
                id="currentPassword"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                placeholder="Enter current password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                New Password
              </label>
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                placeholder="Min. 6 characters"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              <Key className="w-4 h-4" />
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

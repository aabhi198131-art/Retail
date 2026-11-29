import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Store, LogIn, Eye, EyeOff, ShieldCheck, UserCheck, Lock } from 'lucide-react';

const FIXED_ADMIN_EMAIL = 'admin@smartretail.com';

export default function Login() {
  const [loginMode, setLoginMode] = useState('ADMIN'); // 'ADMIN' or 'CASHIER'
  const [email, setEmail] = useState(FIXED_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const switchMode = (mode) => {
    setLoginMode(mode);
    setError('');
    setPassword('');
    if (mode === 'ADMIN') {
      setEmail(FIXED_ADMIN_EMAIL);
    } else {
      setEmail('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const targetEmail = loginMode === 'ADMIN' ? FIXED_ADMIN_EMAIL : email.trim();
    if (!targetEmail || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(targetEmail, password, loginMode);
      if (user?.role === 'ADMIN') {
        navigate('/');
      } else {
        navigate('/pos');
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-900 via-indigo-700 to-purple-800 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-8 pt-8 pb-6 text-center bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm shadow-inner">
            <Store className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">SmartRetail</h1>
          <p className="mt-1 text-sm text-indigo-100">
            Point of Sale &amp; Inventory Management
          </p>
        </div>

        {/* Dual Login Role Switcher */}
        <div className="grid grid-cols-2 border-b border-gray-200 bg-gray-50 p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('ADMIN')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              loginMode === 'ADMIN'
                ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-200'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Admin Login
          </button>
          <button
            type="button"
            onClick={() => switchMode('CASHIER')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              loginMode === 'CASHIER'
                ? 'bg-white text-purple-700 shadow-sm ring-1 ring-purple-200'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Cashier Login
          </button>
        </div>

        <div className="p-8">
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight">
            {loginMode === 'ADMIN' ? 'Administrator Portal' : 'Cashier POS Terminal'}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {loginMode === 'ADMIN'
              ? 'Sign in with the fixed administrator account'
              : 'Enter your cashier credentials to start billing'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                {loginMode === 'ADMIN' ? 'Fixed Admin Email' : 'Cashier Email Address'}
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={loginMode === 'ADMIN' ? FIXED_ADMIN_EMAIL : email}
                  onChange={(e) => setEmail(e.target.value)}
                  readOnly={loginMode === 'ADMIN'}
                  placeholder="cashier@smartretail.com"
                  className={`w-full rounded-lg border px-3.5 py-2.5 text-sm shadow-sm transition focus:outline-none ${
                    loginMode === 'ADMIN'
                      ? 'border-indigo-200 bg-indigo-50/60 text-indigo-900 font-medium cursor-not-allowed pr-10'
                      : 'border-gray-300 text-gray-900 placeholder-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20'
                  }`}
                  disabled={loading}
                />
                {loginMode === 'ADMIN' && (
                  <Lock className="h-4 w-4 text-indigo-500 absolute right-3 top-1/2 -translate-y-1/2" />
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 pr-10 text-sm text-gray-900 placeholder-gray-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 focus:outline-none"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-md transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed ${
                loginMode === 'ADMIN'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 focus:ring-indigo-500'
                  : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 focus:ring-purple-500'
              }`}
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>{loginMode === 'ADMIN' ? 'Sign In as Admin' : 'Sign In as Cashier'}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-gray-200 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              {loginMode === 'ADMIN' ? 'Fixed Admin Credentials' : 'Demo Cashier Credentials'}
            </p>
            <div className="space-y-2 text-xs text-gray-600">
              {loginMode === 'ADMIN' ? (
                <button
                  type="button"
                  onClick={() => fillDemoCredentials(FIXED_ADMIN_EMAIL, 'admin123')}
                  className="w-full flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50"
                >
                  <span className="font-semibold text-indigo-700">Admin:</span>
                  <span className="font-mono text-gray-700">
                    admin@smartretail.com / admin123
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('rahul@smartretail.com', 'cashier123')}
                    className="w-full flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left transition hover:border-purple-300 hover:bg-purple-50/50"
                  >
                    <span className="font-semibold text-purple-700">Cashier 1:</span>
                    <span className="font-mono text-gray-700">
                      rahul@smartretail.com / cashier123
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('priya@smartretail.com', 'cashier123')}
                    className="w-full flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left transition hover:border-purple-300 hover:bg-purple-50/50"
                  >
                    <span className="font-semibold text-purple-700">Cashier 2:</span>
                    <span className="font-mono text-gray-700">
                      priya@smartretail.com / cashier123
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

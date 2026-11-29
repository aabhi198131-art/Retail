const API_BASE = '/api';

class ApiService {
  constructor() {
    this.baseUrl = API_BASE;
  }

  getToken() {
    return localStorage.getItem('smartretail_token');
  }

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      ...options,
    };

    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, config);

    if (response.status === 401) {
      localStorage.removeItem('smartretail_token');
      localStorage.removeItem('smartretail_user');
      window.location.href = '/login';
      throw new Error('Unauthorized');
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong');
    }

    return data;
  }

  // Auth
  login(email, password, loginType) {
    return this.request('/auth/login', { method: 'POST', body: { email, password, loginType } });
  }

  getMe() {
    return this.request('/auth/me');
  }

  changePassword(currentPassword, newPassword) {
    return this.request('/auth/change-password', { method: 'PUT', body: { currentPassword, newPassword } });
  }

  // Products
  getProducts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/products?${query}`);
  }

  searchProducts(q) {
    return this.request(`/products/search?q=${encodeURIComponent(q)}`);
  }

  getProduct(id) {
    return this.request(`/products/${id}`);
  }

  createProduct(data) {
    return this.request('/products', { method: 'POST', body: data });
  }

  updateProduct(id, data) {
    return this.request(`/products/${id}`, { method: 'PUT', body: data });
  }

  updateStock(id, data) {
    return this.request(`/products/${id}/stock`, { method: 'PUT', body: data });
  }

  deleteProduct(id) {
    return this.request(`/products/${id}`, { method: 'DELETE' });
  }

  getLowStockAlerts() {
    return this.request('/products/alerts/low-stock');
  }

  // Categories
  getCategories() {
    return this.request('/categories');
  }

  createCategory(data) {
    return this.request('/categories', { method: 'POST', body: data });
  }

  updateCategory(id, data) {
    return this.request(`/categories/${id}`, { method: 'PUT', body: data });
  }

  deleteCategory(id, force = false) {
    return this.request(`/categories/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' });
  }

  // Sales
  checkout(data) {
    return this.request('/sales/checkout', { method: 'POST', body: data });
  }

  getSales(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/sales?${query}`);
  }

  getSale(id) {
    return this.request(`/sales/${id}`);
  }

  deleteSale(id) {
    return this.request(`/sales/${id}`, { method: 'DELETE' });
  }

  // Inventory
  getInventoryMovements(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/inventory?${query}`);
  }

  getInventorySummary() {
    return this.request('/inventory/summary');
  }

  // Dashboard
  getDashboard() {
    return this.request('/dashboard');
  }

  getAnalytics(period = '7days') {
    return this.request(`/dashboard/analytics?period=${period}`);
  }

  // Users
  getUsers() {
    return this.request('/users');
  }

  createUser(data) {
    return this.request('/users', { method: 'POST', body: data });
  }

  updateUser(id, data) {
    return this.request(`/users/${id}`, { method: 'PUT', body: data });
  }

  deleteUser(id) {
    return this.request(`/users/${id}`, { method: 'DELETE' });
  }

  // Settings
  getSettings() {
    return this.request('/settings');
  }

  updateSettings(data) {
    return this.request('/settings', { method: 'PUT', body: data });
  }
}

const api = new ApiService();
export default api;

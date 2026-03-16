import axios from 'axios';

// В продакшене (Vercel) задайте VITE_API_URL — URL бэкенда (например Railway/Render)
const apiOrigin = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
if (apiOrigin) {
  axios.defaults.baseURL = apiOrigin; // для AuthContext и других прямых вызовов axios
}
const baseURL = apiOrigin ? `${apiOrigin}/api` : '/api';

const api = axios.create({
  baseURL,
  timeout: 5000, // 5 секунд таймаут
  headers: {
    'Content-Type': 'application/json',
  },
});

// Интерсептор для добавления токена
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Интерсептор для обработки ошибок
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      error.message = 'Превышено время ожидания запроса';
    } else if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    } else if (error.response?.status >= 500) {
      error.message = 'Ошибка сервера. Попробуйте позже.';
    }
    return Promise.reject(error);
  }
);

// API методы
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  verify: () => api.get('/auth/verify'),
};

export const usersAPI = {
  getAll: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
};

export const employeesAPI = {
  getAll: () => api.get('/employees'),
  getById: (id) => api.get(`/employees/${id}`),
  create: (data) => api.post('/employees', data),
  update: (id, data) => api.put(`/employees/${id}`, data),
  delete: (id) => api.delete(`/employees/${id}`),
};

export const criteriaAPI = {
  getAll: (params) => api.get('/criteria', { params: params || {} }),
  getById: (id) => api.get(`/criteria/${id}`),
  create: (data) => api.post('/criteria', data),
  update: (id, data) => api.put(`/criteria/${id}`, data),
  delete: (id) => api.delete(`/criteria/${id}`),
};

export const ratingsAPI = {
  getAll: () => api.get('/ratings'),
  getByEmployee: (employeeId) => api.get(`/ratings?employee=${employeeId}`),
  getByEmployeeAndMonth: (employeeId, year, month) =>
    api.get(`/ratings?employee=${employeeId}&year=${year}&month=${month}`),
  getByEmployeeAndRange: (employeeId, periodStart, periodEnd) =>
    api.get('/ratings', { params: { employee: employeeId, periodStart, periodEnd } }),
  create: (data) => api.post('/ratings', data),
  update: (id, data) => api.put(`/ratings/${id}`, data),
  delete: (id) => api.delete(`/ratings/${id}`),
};

export const kpiAPI = {
  getPeriods: () => api.get('/kpi/periods'),
  getLeaderboard: (period) => api.get('/kpi/leaderboard', { params: period ? { period } : {} }),
};

export const seedAPI = {
  seed: () => api.post('/seed'),
};

export default api;

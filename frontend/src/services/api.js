import axios from 'axios';

function normalizeApiBaseUrl(url) {
  const cleaned = url ? url.trim().replace(/\/+$/, '') : '';
  if (!cleaned) return '';
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

const envApiUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
const isLocalBrowser =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const isLocalEnvUrl =
  Boolean(envApiUrl) && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(envApiUrl);

const baseURL =
  (envApiUrl && (!isLocalEnvUrl || isLocalBrowser) ? envApiUrl : '') ||
  (import.meta.env.PROD ? '/api' : 'https://newjaikisan.com/api');

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.url && config.url.startsWith('/')) {
    config.url = config.url.slice(1);
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;
    const requestUrl = String(error.config?.url || '');
    const isAuthEndpoint = requestUrl.includes('auth/login') || requestUrl.includes('auth/logout');
    if (
      status === 401 &&
      !isAuthEndpoint &&
      (message === 'Invalid or expired token' || message === 'Token required')
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

import axios from 'axios';

const API_BASE_URL = 'https://industrial-fire-detection.onrender.com';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Inject Authorization JWT token automatically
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

// Intercept expired tokens / 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user_role');
      localStorage.removeItem('username');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const getAssetUrl = (path: string | null) => {
  if (!path) return null;
  return `${API_BASE_URL}/${path}`;
};

export const getWsUrl = (camera_id: number) => {
  return `ws://localhost:8000/api/detection/ws/${camera_id}`;
};

export const getAlertsWsUrl = () => {
  return `ws://localhost:8000/api/alerts/ws`;
};

export default api;

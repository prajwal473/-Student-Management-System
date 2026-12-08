import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

const AUTH_TOKEN_KEY = 'student_api_token';
const AUTH_USER_KEY = 'student_api_user';

let onUnauthorizedCallback = null;
let isHandlingUnauthorized = false;

export const registerUnauthorizedHandler = (handler) => {
  onUnauthorizedCallback = handler;
  return () => {
    if (onUnauthorizedCallback === handler) {
      onUnauthorizedCallback = null;
    }
  };
};

export const getStoredToken = () => {
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
};

export const getStoredUser = () => {
  try {
    const raw = window.localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      _id: parsed._id || parsed.id || '',
      name: parsed.name || '',
      email: parsed.email || '',
    };
  } catch {
    return null;
  }
};

export const setStoredAuth = (token, user) => {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
    if (user) {
      const safeUser = {
        _id: user._id || user.id || '',
        name: user.name || '',
        email: user.email || '',
      };
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(safeUser));
    }
  } catch {
    // Ignore storage quota/availability errors
  }
};

export const clearStoredAuth = () => {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
};

/**
 * Converts Axios errors into consistent UI-friendly Error objects without leaking secrets.
 */
export const normalizeApiError = (error) => {
  if (!error.response) {
    const netErr = new Error(
      'Unable to reach the server. Please verify the backend API is running.'
    );
    netErr.status = 0;
    netErr.isNetworkError = true;
    return netErr;
  }

  const { status, data } = error.response;
  const serverMessage =
    data && typeof data.message === 'string' ? data.message : null;

  let message = serverMessage || 'An unexpected error occurred.';

  if (status === 400 && !serverMessage) {
    message = 'Invalid request. Please check your input.';
  } else if (status === 401 && !serverMessage) {
    message = 'Your session has expired. Please sign in again.';
  } else if (status === 403 && !serverMessage) {
    message = 'Access denied.';
  } else if (status === 404 && !serverMessage) {
    message = 'Requested resource was not found.';
  } else if (status === 409 && !serverMessage) {
    message = 'A record with these unique details already exists.';
  } else if (status === 413 && !serverMessage) {
    message = 'Request payload exceeds the allowed size limit.';
  } else if (status === 429 && !serverMessage) {
    message = 'Too many requests. Please wait and try again.';
  } else if (status >= 500 && !serverMessage) {
    message = 'Internal server error. Please try again later.';
  }

  const normalized = new Error(message);
  normalized.status = status;
  normalized.details = Array.isArray(data?.errors) ? data.errors : [];
  return normalized;
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthEndpoint && !isHandlingUnauthorized) {
      isHandlingUnauthorized = true;
      clearStoredAuth();
      if (typeof onUnauthorizedCallback === 'function') {
        try {
          onUnauthorizedCallback();
        } finally {
          isHandlingUnauthorized = false;
        }
      } else {
        isHandlingUnauthorized = false;
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export default apiClient;

import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 10000 });

// attach the saved token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// turn an API error into one readable string
export const errMsg = (err) => {
  const data = err.response?.data;
  if (data?.errors?.length) return data.errors.map((e) => e.message).join(', ');
  return data?.message || 'Could not reach the server';
};

export default api;
import { create } from 'axios';
import { useAuthStore } from '../store/useAuthStore';
import { getApiBaseUrl } from '../store/useEnvStore';

const apiInstance = create({
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiInstance.interceptors.request.use(
  async (config) => {
    config.baseURL = getApiBaseUrl();
    const token = useAuthStore.getState().user?.token;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default apiInstance;

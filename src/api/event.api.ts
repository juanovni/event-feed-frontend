import axios from "axios";
import { useAuthStore } from "@/store";

export const eventApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

// Interceptor opcional para token
/* import { useUserStore } from "@/store/userStore"; */

// Interceptor para agregar token automáticamente
eventApi.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshInFlight: { token: string; request: Promise<void> } | undefined;

// Interceptor para refrescar token si expira
eventApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const session = useAuthStore.getState();
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry
        || originalRequest.url?.startsWith("/auth/") || !session.refreshToken) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    if (refreshInFlight?.token !== session.refreshToken) {
      const token = session.refreshToken;
      const request = session.refreshAccessToken().finally(() => {
        if (refreshInFlight?.request === request) refreshInFlight = undefined;
      });
      refreshInFlight = { token, request };
    }
    await refreshInFlight.request;

    const refreshed = useAuthStore.getState();
    if (!refreshed.accessToken || refreshed.refreshToken === session.refreshToken
        || refreshed.user?.id !== session.user?.id) {
      return Promise.reject(error);
    }
    originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
    return eventApi(originalRequest);
  }
);
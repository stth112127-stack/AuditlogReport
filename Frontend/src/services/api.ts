import axios, { type InternalAxiosRequestConfig } from "axios";

let inMemoryToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setInMemoryToken = (token: string | null) => {
  inMemoryToken = token;
};

export const httpClient = axios.create({
  baseURL: "http://localhost:8080",
  withCredentials: true, // HttpOnly Cookie အသွားအပြန် လုပ်ရန် မဖြစ်မနေ လိုအပ်သည်
  headers: {
    "Content-Type": "application/json",
  },
});

// Request တိုင်းတွင် Access Token ထည့်ပေးခြင်း
httpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

// Single-flight refresh helper: prevents parallel 401 requests from rotating
// the one-time refresh token twice and accidentally logging the user out.
async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await axios.post(
          "http://localhost:8080/api/auth/refresh",
          {},
          { withCredentials: true }
        );
        const newToken: string | undefined =
          res.data?.data?.accessToken ?? res.data?.data?.token;
        if (newToken) {
          setInMemoryToken(newToken);
          window.dispatchEvent(
            new CustomEvent<string>("rbp:token-refreshed", { detail: newToken })
          );
          return newToken;
        }
        return null;
      } catch {
        setInMemoryToken(null);
        window.dispatchEvent(new Event("rbp:session-expired"));
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

// 401 ဖြစ်လျှင် /api/auth/refresh ခေါ်ပြီး Token အသစ် ပြန်လဲပေးခြင်း
httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url: string = originalRequest?.url ?? "";
    const isAuthEndpoint =
      url.includes("/api/auth/refresh") ||
      url.includes("/api/auth/login") ||
      url.includes("/api/auth/verify-2fa") ||
      url.includes("/api/auth/register") ||
      url.includes("/api/auth/forgot-password") ||
      url.includes("/api/auth/reset-password");

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;

      const newToken = await refreshAccessTokenSingleFlight();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return httpClient(originalRequest);
      }
    }

    return Promise.reject(error);
  }
);

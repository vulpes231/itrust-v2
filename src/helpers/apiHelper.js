import axios from "axios";
import { liveUrl, getAccessToken, devUrl } from "../constants";

axios.defaults.baseURL = liveUrl;

axios.defaults.withCredentials = true;

const clearAuthStorage = () => {
  const authKeys = ["token", "user", "loginType", "sessionExpiresAt"];

  authKeys.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });

  delete axios.defaults.headers.common["Authorization"];
};

axios.interceptors.request.use(
  (config) => {
    const token = getAccessToken();

    config.headers = config.headers || {};

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

axios.interceptors.response.use(
  (response) => {
    return response.data ? response.data : response;
  },

  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";

    const isPending2FA = sessionStorage.getItem("pending2FA") === "true";

    let message;

    switch (status) {
      case 401: {
        if (isPending2FA) {
          message =
            error.response?.data?.message ||
            "Invalid or expired verification session";
          break;
        }

        const isAuthRoute = [
          "/signin",
          "/login",
          "/code/auth",
          "/twofactor",
        ].some((route) => url.includes(route));

        if (!isAuthRoute) {
          clearAuthStorage();
          window.location.href = "/login";
        }

        message = error.response?.data?.message || "Unauthorized";
        break;
      }

      case 403:
        message = error.response?.data?.message || "Forbidden";
        break;

      case 404:
        message = error.response?.data?.message || "Not found";
        break;

      case 500:
        message = error.response?.data?.message || "Server error";
        break;

      default:
        message =
          error.response?.data?.message ||
          error.message ||
          "Something went wrong";
    }

    return Promise.reject(message);
  },
);

const setAuthorization = (token) => {
  if (token) {
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete axios.defaults.headers.common["Authorization"];
  }
};

class APIClient {
  get = (url, params, config = {}) => {
    let queryString = "";

    if (params) {
      const searchParams = new URLSearchParams();

      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, value);
        }
      });

      queryString = searchParams.toString();
    }

    const finalUrl = queryString ? `${url}?${queryString}` : url;

    return axios.get(finalUrl, config);
  };

  create = (url, data, config = {}) => {
    return axios.post(url, data, {
      ...config,
      headers: {
        "Content-Type": "application/json",
        ...config.headers,
      },
    });
  };

  upload = (url, data, config = {}) => {
    const formData = data instanceof FormData ? data : new FormData();

    if (!(data instanceof FormData)) {
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value);
        }
      });
    }

    return axios.post(url, formData, {
      ...config,
      headers: {
        ...config.headers,
      },
    });
  };

  update = (url, data, config = {}) => {
    return axios.patch(url, data, config);
  };

  put = (url, data, config = {}) => {
    return axios.put(url, data, config);
  };

  delete = (url, config = {}) => {
    return axios.delete(url, config);
  };
}

const getLoggedinUser = () => {
  const user = localStorage.getItem("user") || sessionStorage.getItem("user");

  if (!user) return null;

  try {
    return JSON.parse(user);
  } catch {
    return null;
  }
};

export { APIClient, setAuthorization, getLoggedinUser, clearAuthStorage };

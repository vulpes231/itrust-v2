import axios from "axios";
import { auto, broke, cash } from "../assets";

const getAccessToken = () => {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
};

const liveUrl = "https://trustserver.cloud";
const devUrl = "http://localhost:5000";

function capitalizeWords(str) {
  return str.replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatCurrency(amount, currency = "USD", locale = "en-US") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency,
  }).format(amount);
}

const formatMarketCap = (marketCap) => {
  if (!marketCap) return;
  if (marketCap >= 1e12) {
    return (marketCap / 1e12).toFixed(1) + " trillion";
  } else if (marketCap >= 1e9) {
    return (marketCap / 1e9).toFixed(1) + " billion";
  } else if (marketCap >= 1e6) {
    return (marketCap / 1e6).toFixed(1) + " million";
  } else {
    return marketCap.toFixed(1);
  }
};

const getWalletColor = (name) => {
  switch (name) {
    case "individual brokerage":
      return "text-warning";
    case "automated investing":
      return "text-info";
    case "cash account":
      return "text-secondary";
    default:
      return null;
  }
};

const getWalletLogoBySlug = (slug) => {
  switch (slug) {
    case "cash":
      return "ri-wallet-line";
    case "auto":
      return "ri-24-hours-line";
    case "brokerage":
      return "ri-bar-chart-2-line";
    case "savings1":
      return "ri-hand-coin-line";
    case "savings2":
      return "ri-focus-2-line";
    case "savings3":
      return "ri-service-line";
    case "retirement1":
      return "ri-shield-line";
    case "retirement2":
      return "ri-donut-chart-line";
    case "retirement3":
      return "ri-coins-line";
    default:
      return "";
  }
};

const getWalletColorBySlug = (slug) => {
  switch (slug) {
    case "cash":
      return "#29BADB";
    case "auto":
      return "#f1cf24";
    case "brokerage":
      return "#5156be";
    case "savings1":
      return "#13b799";
    case "savings2":
      return "#a227ab";
    case "savings3":
      return "#f17171";
    case "retirement1":
      return "#7C3AED";
    case "retirement2":
      return "#468927";
    case "retirement3":
      return "#af7e3e";
    default:
      return null;
  }
};

const getSize = (width) => {
  if (width >= 768) {
    return "1350px";
  }

  // if (width >= 576) {
  //   return "900px";
  // }

  // if (width >= 992) {
  //   return "1400px";
  // }

  return "100%";
};

const getBodySize = (width) => {
  if (width >= 768) {
    return "1250px";
  }

  // if (width >= 576) {
  //   return "1000px";
  // }

  // if (width >= 992) {
  //   return "1400px";
  // }

  return "100%";
};

const getWalletBg = (name) => {
  switch (name) {
    case "brokerage":
      return "#E8EBFD";
    case "auto":
      return "#FFF7E4";
    case "cash":
      return "#DFF5FA";
    default:
      return null;
  }
};

const getWalletIcon = (name) => {
  switch (name) {
    case "brokerage":
      return broke;
    case "auto":
      return auto;
    case "cash":
      return cash;
    default:
      return null;
  }
};

const getIconColor = (name) => {
  switch (name) {
    case "traditional ira":
      return "#261CB6";
    case "health savings":
      return "#F17171";
    case "high yield savings":
      return "#3AB67A";
    default:
      return null;
  }
};

function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

const getIconBg = (name) => {
  switch (name) {
    case "traditional ira":
      return "#E4EDFF";
    case "health savings":
      return "#FDEAEA";
    case "high yield savings":
      return "#E8F3EA";
    default:
      return null;
  }
};

const getTotalProfit = (wallet, walletData) => {
  if (!walletData) return 0;
  const slug = wallet.slug;

  // console.log(walletData);

  if (walletData[slug] && walletData[slug].totalProfitLoss !== undefined) {
    return walletData[slug].totalProfitLoss;
  }
  return 0;
};

const clearSavedInfo = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("sessionExpiresAt");

  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
  sessionStorage.removeItem("refreshToken");
  sessionStorage.removeItem("sessionExpiresAt");
  return true;
};

export const logout = () => {
  ["token", "user", "sessionExpiresAt", "lastLogin", "loginType"].forEach(
    (key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    },
  );

  window.location.href = "/login";
};

const validateSession = () => {
  const storage = localStorage.getItem("token")
    ? localStorage
    : sessionStorage.getItem("token")
      ? sessionStorage
      : null;

  if (!storage) return false;

  const expiresAt = Number(storage.getItem("sessionExpiresAt"));

  if (!expiresAt || Date.now() >= expiresAt) {
    clearSavedInfo();
    return false;
  }

  return true;
};

const allowedRoutesIfNotVerified = [
  "/dashboard",
  "/cash",
  "/deposit",
  "/transfer",
  "/withdraw",
  "/profile",
  "/contact",
  "/personal",
];

const validateFileSize = (file) => {
  const maxSize = 10 * 1024 * 1024;

  if (file.size > maxSize) {
    return false;
  }

  return true;
};

const clearAuthSession = () => {
  const keys = ["token", "user", "sessionExpiresAt", "lastLogin", "loginType"];

  keys.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });

  delete axios.defaults.headers.common.Authorization;
};

export const convertToUSD = (amount, currency) => {
  const rate = Number(currency?.rate) || 1;

  return amount / rate;
};

export const convertFromUSD = (amount, currency) => {
  const rate = Number(currency?.rate) || 1;
  return amount * rate;
};

export const convertCurrency = (amount, fromCurrency, toCurrency) => {
  const value = Number(amount) || 0;

  const fromCode = fromCurrency?.symbol;
  const toCode = toCurrency?.symbol;

  if (!fromCode || !toCode || fromCode === toCode) {
    return value;
  }

  const fromRate = Number(fromCurrency.rate) || 1;
  const toRate = Number(toCurrency.rate) || 1;

  // Convert source currency -> USD -> target currency
  return (value / fromRate) * toRate;
};

export {
  getAccessToken,
  validateFileSize,
  allowedRoutesIfNotVerified,
  liveUrl,
  devUrl,
  capitalizeWords,
  formatCurrency,
  formatMarketCap,
  getWalletColor,
  getWalletIcon,
  getWalletBg,
  getIconColor,
  getIconBg,
  formatBytes,
  getTotalProfit,
  getWalletColorBySlug,
  getWalletLogoBySlug,
  getSize,
  getBodySize,
  clearSavedInfo,
  validateSession,
  clearAuthSession,
};

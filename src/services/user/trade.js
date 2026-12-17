import { APIClient } from "../../helpers/apiHelper";

const api = new APIClient();

async function openPosition(formData) {
  try {
    const response = await api.create("/trade", formData);
    return response.data;
  } catch (error) {
    console.log(error);
    const errMsg = error || error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function openShortPosition(formData) {
  try {
    const response = await api.create("/trade/short", formData);
    return response.data;
  } catch (error) {
    console.log(error);
    const errMsg = error || error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function closeShortPosition(formData) {
  try {
    const response = await api.create("/trade/short/close", formData);
    return response.data;
  } catch (error) {
    console.log(error);
    const errMsg = error || error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function closePosition(formData) {
  try {
    const response = await api.create("/trade/sell", formData);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function closeSingleTrade(formData) {
  try {
    const response = await api.update("/trade", formData);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function getUserTrades(queryData) {
  const { sortBy } = queryData;
  try {
    const response = await api.get(`/trade/?sortBy=${sortBy}`);
    // console.log(response.data);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.message?.data;
    throw new Error(errMsg);
  }
}

async function searchTrades(formData) {
  const { query } = formData;
  try {
    const response = await api.get(`/trade/search/?query=${query}`);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.data?.message;
    throw new Error(errMsg);
  }
}

async function getTradeAnalytics() {
  try {
    const response = await api.get("/trade/analytics");
    return response.data;
  } catch (error) {
    const errMsg = error.response?.message?.data;
    throw new Error(errMsg);
  }
}

export {
  openPosition,
  getUserTrades,
  getTradeAnalytics,
  closePosition,
  searchTrades,
  closeSingleTrade,
  openShortPosition,
  closeShortPosition,
};

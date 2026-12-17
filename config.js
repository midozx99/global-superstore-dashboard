const CONFIG = {

  API_BASE: "",

  ENDPOINTS: {
    filters: "/api/filters",
    summary: "/api/summary",
    drilldown: "/api/drilldown",
    month: "/api/sales-by-month",
    market: "/api/sales-by-market",
    categories: "/api/category-sales",
    loss: "/api/loss-making-products",
    discountProfit: "/api/discount-profit",
    seasonality: "/api/seasonality",
    shipping: "/api/shipping",
    topCustomers: "/api/top-customers",
    segments: "/api/segments",
    returns: "/api/returns",
    target: "/api/target",
  },

  COLORS: {
    primary: "#1F77B4",
    secondary: "#FF7F0E",
    positive: "#2CA02C",
    negative: "#D62728",
    neutral: "#7F7F7F",
    background: "#F5F7FA",
    card: "#FFFFFF",
    text: "#222222",

    series: ["#1F77B4", "#FF7F0E", "#2CA02C", "#9467BD", "#8C564B", "#17BECF", "#BCBD22"],

    heatLow: "#E8F1FA",
    heatHigh: "#08306B",
  },

  FONT: "Arial, sans-serif",
};

const filters = {
  year: "",
  market: "",
  category: "",
};

function buildUrl(endpoint, currentFilters) {
  const params = new URLSearchParams();
  Object.entries(currentFilters || {}).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params.append(key, value);
    }
  });
  const query = params.toString();
  return CONFIG.API_BASE + endpoint + (query ? "?" + query : "");
}
async function fetchData(endpoint, currentFilters) {
  const response = await fetch(buildUrl(endpoint, currentFilters));
  if (!response.ok) {
    throw new Error("API error " + response.status + " for " + endpoint);
  }
  return response.json();
}

const API_BASE = "http://127.0.0.1:5000";

const chartRoots = {};

const currentFilters = {
  year: "all",
  market: "all",
  category: "all"
};

const mapState = {
  level: "market",
  market: "",
  country: ""
};

const MARKET_COLORS = {
  APAC: "#2563eb",
  EU: "#0d9488",
  US: "#7c3aed",
  LATAM: "#ea580c",
  EMEA: "#db2777",
  Africa: "#ca8a04",
  Canada: "#0284c7"
};

const CATEGORY_COLORS = {
  Technology: "#2563eb",
  Furniture: "#d97706",
  "Office Supplies": "#059669"
};

const MARKET_COORDS = {
  APAC: { longitude: 115.0, latitude: 5.0 },
  EU: { longitude: 10.0, latitude: 50.0 },
  US: { longitude: -98.0, latitude: 39.0 },
  LATAM: { longitude: -60.0, latitude: -15.0 },
  EMEA: { longitude: 35.0, latitude: 30.0 },
  Africa: { longitude: 20.0, latitude: 2.0 },
  Canada: { longitude: -106.0, latitude: 56.0 }
};

const CITY_COORDS = {
  "New York City": [-74.006, 40.7128],
  "Los Angeles": [-118.2437, 34.0522],
  "Chicago": [-87.6298, 41.8781],
  "Houston": [-95.3698, 29.7604],
  "Seattle": [-122.3321, 47.6062],
  "San Francisco": [-122.4194, 37.7749],
  "Philadelphia": [-75.1652, 39.9526],
  "Sydney": [151.2093, -33.8688],
  "Melbourne": [144.9631, -37.8136],
  "Brisbane": [153.0251, -27.4705],
  "London": [-0.1276, 51.5072],
  "Paris": [2.3522, 48.8566],
  "Berlin": [13.405, 52.52],
  "Madrid": [-3.7038, 40.4168],
  "Rome": [12.4964, 41.9028],
  "Tokyo": [139.6917, 35.6895],
  "Shanghai": [121.4737, 31.2304],
  "Beijing": [116.4074, 39.9042],
  "Mumbai": [72.8777, 19.076],
  "Delhi": [77.1025, 28.7041],
  "Singapore": [103.8198, 1.3521],
  "Manila": [120.9842, 14.5995],
  "Jakarta": [106.8456, -6.2088],
  "Mexico City": [-99.1332, 19.4326],
  "Sao Paulo": [-46.6333, -23.5505],
  "Buenos Aires": [-58.3816, -34.6037],
  "Cairo": [31.2357, 30.0444],
  "Johannesburg": [28.0473, -26.2041],
  "Lagos": [3.3792, 6.5244],
  "Toronto": [-79.3832, 43.6532],
  "Vancouver": [-123.1207, 49.2827],
  "Montreal": [-73.5673, 45.5017]
};

function disposeRoot(containerId) {
  if (chartRoots[containerId]) {
    chartRoots[containerId].dispose();
    delete chartRoots[containerId];
  }
}

function createRoot(containerId) {
  disposeRoot(containerId);
  const root = am5.Root.new(containerId);
  root.setThemes([am5themes_Animated.new(root)]);
  chartRoots[containerId] = root;
  return root;
}
/* ببعتل  الفلاتر  لي  الbackend */
function buildQueryString(extraParams = {}) {
  const params = new URLSearchParams();
  if (currentFilters.year !== "all") params.set("year", currentFilters.year);
  if (currentFilters.market !== "all") params.set("market", currentFilters.market);
  if (currentFilters.category !== "all") params.set("category", currentFilters.category);

  for (const [key, val] of Object.entries(extraParams)) {
    if (val !== undefined && val !== null && val !== "") {
      params.set(key, val);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function getCountryCentroids() {
  const centroids = {};
  if (!window.am5geodata_worldLow || !am5geodata_worldLow.features) {
    return centroids;
  }

  for (const feature of am5geodata_worldLow.features) {
    const name = feature.properties && feature.properties.name;
    const geom = feature.geometry;
    if (!name || !geom) continue;

    let coords = [];
    if (geom.type === "Polygon") {
      coords = geom.coordinates[0] || [];
    } else if (geom.type === "MultiPolygon") {

      let bestRing = [];
      for (const poly of geom.coordinates) {
        if (poly[0] && poly[0].length > bestRing.length) {
          bestRing = poly[0];
        }
      }
      coords = bestRing;
    }

    if (coords.length > 0) {
      let sumLon = 0;
      let sumLat = 0;
      for (const pt of coords) {
        sumLon += pt[0];
        sumLat += pt[1];
      }
      centroids[name.toLowerCase()] = {
        id: feature.id,
        longitude: sumLon / coords.length,
        latitude: sumLat / coords.length
      };
    }
  }

  if (centroids["united states of america"]) {
    centroids["united states"] = centroids["united states of america"];
  }
  if (centroids["south korea"]) {
    centroids["republic of korea"] = centroids["south korea"];
  }
  return centroids;
}

const COUNTRY_CENTROIDS = getCountryCentroids();

function updateMapBreadcrumb() {
  const crumbEl = document.getElementById("mapBreadcrumb");
  const backBtn = document.getElementById("mapBackBtn");
  if (!crumbEl || !backBtn) return;

  if (mapState.level === "market") {
    crumbEl.textContent = "Level: All Markets (click a bubble to view countries)";
    backBtn.classList.add("hidden");
  } else if (mapState.level === "country") {
    crumbEl.textContent = `All Markets > ${mapState.market} (click a country to view cities)`;
    backBtn.classList.remove("hidden");
  } else {
    crumbEl.textContent = `All Markets > ${mapState.market} > ${mapState.country} (Top Cities)`;
    backBtn.classList.remove("hidden");
  }
}

async function renderMapChart() {
  const extra = { level: mapState.level };
  if (mapState.level === "country" && mapState.market) {
    extra.market = mapState.market;
  } else if (mapState.level === "city" && mapState.country) {
    extra.country = mapState.country;
  }

  const res = await fetch(`${API_BASE}/api/map${buildQueryString(extra)}`);
  const json = await res.json();
  const rows = json.data || [];

  updateMapBreadcrumb();
  const root = createRoot("mapChart");

  const chart = root.container.children.push(
    am5map.MapChart.new(root, {
      panX: "translateX",
      panY: "translateY",
      projection: am5map.geoMercator()
    })
  );

  const polygonSeries = chart.series.push(
    am5map.MapPolygonSeries.new(root, {
      geoJSON: am5geodata_worldLow,
      exclude: ["AQ"]
    })
  );

  polygonSeries.mapPolygons.template.setAll({
    fill: am5.color("#e2e8f0"),
    stroke: am5.color("#ffffff"),
    strokeWidth: 0.8,
    tooltipText: "{name}"
  });

  const activeCountryNames = new Set(rows.map((r) => r.name.toLowerCase()));
  if (mapState.level === "city" && mapState.country) {
    activeCountryNames.clear();
    activeCountryNames.add(mapState.country.toLowerCase());
  }

  polygonSeries.mapPolygons.template.adapters.add("fill", (fill, target) => {
    const dataItem = target.dataItem;
    const countryName = dataItem && dataItem.dataContext && dataItem.dataContext.name;
    if (countryName) {
      const lower = countryName.toLowerCase();
      const normalized = lower === "united states of america" ? "united states" : lower;
      if ((mapState.level === "country" || mapState.level === "city") && activeCountryNames.has(normalized)) {
        return am5.color("#bfdbfe");
      }
    }
    return fill;
  });

  const pointSeries = chart.series.push(
    am5map.MapPointSeries.new(root, {
      latitudeField: "latitude",
      longitudeField: "longitude"
    })
  );

  const maxSales = rows.reduce((max, item) => Math.max(max, item.sales || 0), 1);

  pointSeries.bullets.push((root, series, dataItem) => {
    const ctx = dataItem.dataContext;
    const ratio = Math.sqrt((ctx.sales || 0) / maxSales);
    const radius = Math.max(7, Math.min(26, 7 + ratio * 19));

    const circle = am5.Circle.new(root, {
      radius: radius,
      fill: am5.color(ctx.color),
      fillOpacity: 0.85,
      stroke: am5.color("#ffffff"),
      strokeWidth: 2,
      cursorOverStyle: mapState.level !== "city" ? "pointer" : "default",
      tooltipText:
        "[bold]{name}[/]
" +
        "Sales: ${sales.formatNumber('#,###.00')}
" +
        "Profit: ${profit.formatNumber('#,###.00')}
" +
        "Orders: {orders}"
    });

    circle.events.on("click", () => {
      if (mapState.level === "market") {
        mapState.level = "country";
        mapState.market = ctx.name;
        mapState.country = "";
        renderMapChart();
      } else if (mapState.level === "country") {
        mapState.level = "city";
        mapState.country = ctx.name;
        renderMapChart();
      }
    });

    return am5.Bullet.new(root, { sprite: circle });
  });

  const points = [];
  const baseCountryCentroid =
    mapState.country && COUNTRY_CENTROIDS[mapState.country.toLowerCase()]
      ? COUNTRY_CENTROIDS[mapState.country.toLowerCase()]
      : { longitude: 0, latitude: 20 };

  rows.slice(0, 40).forEach((row, idx) => {
    let lon = 0;
    let lat = 0;
    let color = "#2563eb";

    if (mapState.level === "market") {
      const coord = MARKET_COORDS[row.name] || { longitude: 0, latitude: 15 };
      lon = coord.longitude;
      lat = coord.latitude;
      color = MARKET_COLORS[row.name] || "#2563eb";
    } else if (mapState.level === "country") {
      const c = COUNTRY_CENTROIDS[row.name.toLowerCase()];
      if (!c) return;
      lon = c.longitude;
      lat = c.latitude;
      color = row.profit >= 0 ? "#0284c7" : "#dc2626";
    } else {
      const known = CITY_COORDS[row.name];
      if (known) {
        lon = known[0];
        lat = known[1];
      } else {

        const angle = idx * 0.9;
        const dist = 0.6 + (idx % 6) * 0.45;
        lon = baseCountryCentroid.longitude + Math.cos(angle) * dist;
        lat = baseCountryCentroid.latitude + Math.sin(angle) * dist;
      }
      color = row.profit >= 0 ? "#059669" : "#dc2626";
    }

    points.push({
      name: row.name,
      sales: row.sales,
      profit: row.profit,
      orders: row.orders,
      longitude: lon,
      latitude: lat,
      color: color
    });
  });

  pointSeries.data.setAll(points);

  chart.events.on("ready", () => {
    if (mapState.level === "city" && mapState.country) {
      const info = COUNTRY_CENTROIDS[mapState.country.toLowerCase()];
      if (info) {
        chart.zoomToGeoPoint({ longitude: info.longitude, latitude: info.latitude }, 4, true);
      }
    }
  });
}

async function renderMonthlyLineChart() {
  const res = await fetch(`${API_BASE}/api/monthly-trend${buildQueryString()}`);
  const json = await res.json();
  const rows = (json.data || []).map((item) => ({
    date: new Date(item.year, item.month - 1, 1).getTime(),
    label: item.label,
    sales: item.sales,
    profit: item.profit
  }));

  const root = createRoot("monthlyLineChart");
  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      panX: true,
      panY: false,
      wheelX: "panX",
      wheelY: "zoomX"
    })
  );

  const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "zoomX" }));
  cursor.lineY.set("visible", false);

  const xAxis = chart.xAxes.push(
    am5xy.DateAxis.new(root, {
      baseInterval: { timeUnit: "month", count: 1 },
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 50 }),
      tooltip: am5.Tooltip.new(root, {})
    })
  );

  const yAxis = chart.yAxes.push(
    am5xy.ValueAxis.new(root, {
      numberFormat: "$#,###",
      renderer: am5xy.AxisRendererY.new(root, {})
    })
  );

  function addLineSeries(name, field, colorHex, showFill) {
    const series = chart.series.push(
      am5xy.LineSeries.new(root, {
        name: name,
        xAxis: xAxis,
        yAxis: yAxis,
        valueYField: field,
        valueXField: "date",
        stroke: am5.color(colorHex),
        fill: am5.color(colorHex),
        tooltip: am5.Tooltip.new(root, {
          labelText: "{name} ({label}): ${valueY.formatNumber('#,###.00')}"
        })
      })
    );

    series.strokes.template.setAll({ strokeWidth: 2.5 });
    if (showFill) {
      series.fills.template.setAll({ fillOpacity: 0.08, visible: true });
    }

    series.bullets.push(() =>
      am5.Bullet.new(root, {
        sprite: am5.Circle.new(root, {
          radius: 3.5,
          fill: am5.color(colorHex),
          stroke: am5.color("#ffffff"),
          strokeWidth: 1.5
        })
      })
    );

    series.data.setAll(rows);
    return series;
  }

  addLineSeries("Sales", "sales", "#2563eb", true);
  addLineSeries("Profit", "profit", "#10b981", false);

  const legend = chart.children.push(
    am5.Legend.new(root, { centerX: am5.p50, x: am5.p50 })
  );
  legend.data.setAll(chart.series.values);
}

async function renderMarketsColumnChart() {
  const res = await fetch(`${API_BASE}/api/markets${buildQueryString()}`);
  const json = await res.json();
  const rows = json.data || [];

  const root = createRoot("marketsColumnChart");
  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      panX: false,
      panY: false,
      layout: root.verticalLayout
    })
  );

  const xRenderer = am5xy.AxisRendererX.new(root, { minGridDistance: 30 });
  const xAxis = chart.xAxes.push(
    am5xy.CategoryAxis.new(root, {
      categoryField: "market",
      renderer: xRenderer
    })
  );
  xAxis.data.setAll(rows);

  const yAxis = chart.yAxes.push(
    am5xy.ValueAxis.new(root, {
      numberFormat: "$#,###",
      renderer: am5xy.AxisRendererY.new(root, {})
    })
  );

  function addColumnSeries(name, field, colorHex) {
    const series = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        name: name,
        xAxis: xAxis,
        yAxis: yAxis,
        valueYField: field,
        categoryXField: "market",
        fill: am5.color(colorHex),
        stroke: am5.color(colorHex)
      })
    );

    series.columns.template.setAll({
      cornerRadiusTL: 5,
      cornerRadiusTR: 5,
      width: am5.percent(75),
      tooltipText:
        "[bold]{categoryX}[/] - {name}
" +
        "Amount: ${valueY.formatNumber('#,###.00')}
" +
        "Orders: {orders}"
    });

    series.data.setAll(rows);
    return series;
  }

  addColumnSeries("Sales", "sales", "#1d4ed8");
  addColumnSeries("Profit", "profit", "#0d9488");

  const legend = chart.children.push(
    am5.Legend.new(root, { centerX: am5.p50, x: am5.p50 })
  );
  legend.data.setAll(chart.series.values);
}

async function renderCategoriesTreemap() {
  const res = await fetch(`${API_BASE}/api/categories${buildQueryString()}`);
  const json = await res.json();
  const categories = json.data || [];

  const treeData = [
    {
      name: "Categories",
      children: categories.map((cat) => ({
        name: cat.category,
        profit: cat.profit,
        color: CATEGORY_COLORS[cat.category] || "#2563eb",
        children: (cat.sub_categories || []).map((sub) => ({
          name: sub.name,
          value: sub.sales,
          profit: sub.profit,
          color: CATEGORY_COLORS[cat.category] || "#2563eb"
        }))
      }))
    }
  ];

  const root = createRoot("categoriesTreemap");
  const container = root.container.children.push(
    am5.Container.new(root, {
      width: am5.percent(100),
      height: am5.percent(100),
      layout: root.verticalLayout
    })
  );

  const series = container.children.push(
    am5hierarchy.Treemap.new(root, {
      singleBranchOnly: false,
      downDepth: 1,
      upDepth: 0,
      initialDepth: 2,
      valueField: "value",
      categoryField: "name",
      childDataField: "children",
      nodePaddingOuter: 4,
      nodePaddingInner: 2
    })
  );

  series.rectangles.template.setAll({
    strokeWidth: 2,
    stroke: am5.color("#ffffff"),
    tooltipText:
      "[bold]{name}[/]
" +
      "Sales: ${value.formatNumber('#,###.00')}
" +
      "Profit: ${profit.formatNumber('#,###.00')}"
  });

  series.rectangles.template.adapters.add("fill", (fill, target) => {
    const ctx = target.dataItem && target.dataItem.dataContext;
    if (ctx && ctx.color) {
      return am5.color(ctx.color);
    }
    return fill;
  });

  series.data.setAll(treeData);
  series.set("selectedDataItem", series.dataItems[0]);
}

async function renderLossProductsChart() {
  const res = await fetch(`${API_BASE}/api/loss-products${buildQueryString()}`);
  const json = await res.json();
  const rows = (json.data || [])
    .slice()
    .reverse()
    .map((item) => ({
      ...item,
      short_name:
        item.product_name.length > 28
          ? item.product_name.slice(0, 28) + "..."
          : item.product_name
    }));

  const root = createRoot("lossProductsChart");
  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      panX: false,
      panY: false
    })
  );

  const yRenderer = am5xy.AxisRendererY.new(root, { minGridDistance: 20 });
  const yAxis = chart.yAxes.push(
    am5xy.CategoryAxis.new(root, {
      categoryField: "short_name",
      renderer: yRenderer
    })
  );
  yAxis.data.setAll(rows);

  const xAxis = chart.xAxes.push(
    am5xy.ValueAxis.new(root, {
      numberFormat: "$#,###",
      renderer: am5xy.AxisRendererX.new(root, {})
    })
  );

  const series = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      name: "Loss",
      xAxis: xAxis,
      yAxis: yAxis,
      valueXField: "profit",
      categoryYField: "short_name",
      fill: am5.color("#dc2626"),
      stroke: am5.color("#b91c1c")
    })
  );

  series.columns.template.setAll({
    cornerRadiusBL: 5,
    cornerRadiusTL: 5,
    height: am5.percent(70),
    tooltipText:
      "[bold]{product_name}[/]
" +
      "Category: {category}
" +
      "Sales: ${sales.formatNumber('#,###.00')}
" +
      "Profit: ${valueX.formatNumber('#,###.00')}"
  });

  series.data.setAll(rows);
}

async function initFilters() {
  try {
    const res = await fetch(`${API_BASE}/api/filters`);
    const data = await res.json();

    const yearSelect = document.getElementById("yearFilter");
    const marketSelect = document.getElementById("marketFilter");
    const categorySelect = document.getElementById("categoryFilter");

    (data.years || []).forEach((yr) => {
      const opt = document.createElement("option");
      opt.value = yr;
      opt.textContent = yr;
      yearSelect.appendChild(opt);
    });

    (data.markets || []).forEach((mkt) => {
      const opt = document.createElement("option");
      opt.value = mkt;
      opt.textContent = mkt;
      marketSelect.appendChild(opt);
    });

    (data.categories || []).forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });

    yearSelect.addEventListener("change", () => {
      currentFilters.year = yearSelect.value;
      renderAllCharts();
    });

    marketSelect.addEventListener("change", () => {
      currentFilters.market = marketSelect.value;

      if (currentFilters.market === "all") {
        mapState.level = "market";
        mapState.market = "";
        mapState.country = "";
      } else {
        mapState.level = "country";
        mapState.market = currentFilters.market;
        mapState.country = "";
      }
      renderAllCharts();
    });

    categorySelect.addEventListener("change", () => {
      currentFilters.category = categorySelect.value;
      renderAllCharts();
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", () => {
      yearSelect.value = "all";
      marketSelect.value = "all";
      categorySelect.value = "all";
      currentFilters.year = "all";
      currentFilters.market = "all";
      currentFilters.category = "all";
      mapState.level = "market";
      mapState.market = "";
      mapState.country = "";
      renderAllCharts();
    });

    document.getElementById("mapBackBtn").addEventListener("click", () => {
      if (mapState.level === "city") {
        mapState.level = "country";
        mapState.country = "";
      } else if (mapState.level === "country") {
        mapState.level = "market";
        mapState.market = "";
        mapState.country = "";
      }
      renderMapChart();
    });
  } catch (err) {
    console.error("Failed to load filter options:", err);
  }
}

function renderAllCharts() {
  renderMapChart();
  renderMonthlyLineChart();
  renderMarketsColumnChart();
  renderCategoriesTreemap();
  renderLossProductsChart();
}

window.updateSalesCharts = function (filters) {
  if (filters.year !== undefined) currentFilters.year = String(filters.year);
  if (filters.market !== undefined) currentFilters.market = String(filters.market);
  if (filters.category !== undefined) currentFilters.category = String(filters.category);
  renderAllCharts();
};

document.addEventListener("DOMContentLoaded", async () => {
  await initFilters();
  renderAllCharts();
});

const E = CONFIG.ENDPOINTS;
const C = CONFIG.COLORS;
const roots = {};

function newRoot(id) {
  if (roots[id]) roots[id].dispose();
  const root = am5.Root.new(id);
  root.setThemes([am5themes_Animated.new(root)]);
  root.fontFamily = CONFIG.FONT;
  if (root._logo) root._logo.dispose();
  roots[id] = root;
  return root;
}

function col(hex) { return am5.color(hex); }
const money = "$#,###";

function showMessage(id, text) {
  const root = newRoot(id);
  root.container.children.push(am5.Label.new(root, {
    text: text, x: am5.p50, y: am5.p50, centerX: am5.p50, centerY: am5.p50,
    fill: col(C.neutral), fontSize: 14
  }));
}

function makeAxes(root, chart, catField, data, horizontal, stacked) {
  let catAxis, valAxis;
  if (horizontal) {
    const r = am5xy.AxisRendererY.new(root, { inversed: true, minGridDistance: 18 });
    catAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: catField, renderer: r }));
    valAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, { numberFormat: money, renderer: am5xy.AxisRendererX.new(root, {}) }));
  } else {
    const r = am5xy.AxisRendererX.new(root, { minGridDistance: 20 });
    catAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: catField, renderer: r }));
    valAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { numberFormat: money, renderer: am5xy.AxisRendererY.new(root, {}) }));
  }
  catAxis.data.setAll(data);
  return { catAxis, valAxis };
}

function addColumns(root, chart, catAxis, valAxis, o) {
  const series = chart.series.push(am5xy.ColumnSeries.new(root, {
    name: o.name, xAxis: o.horizontal ? valAxis : catAxis, yAxis: o.horizontal ? catAxis : valAxis,
    valueXField: o.horizontal ? o.field : undefined, valueYField: o.horizontal ? undefined : o.field,
    categoryXField: o.horizontal ? undefined : o.cat, categoryYField: o.horizontal ? o.cat : undefined,
    stacked: !!o.stacked, fill: col(o.color), stroke: col(o.color)
  }));
  series.columns.template.setAll({
    tooltipText: o.tip || "{name}: {valueY}", cornerRadiusTL: 3, cornerRadiusTR: 3, strokeOpacity: 0
  });
  series.data.setAll(o.data);
  return series;
}

function addLegend(root, chart) {
  const legend = chart.children.push(am5.Legend.new(root, { centerX: am5.p50, x: am5.p50 }));
  legend.data.setAll(chart.series.values);
}

async function drawMap() {
  const rows = await fetchData(E.drilldown, Object.assign({}, filters, { level: "country" }));
  const root = newRoot("mapChart");
  const chart = root.container.children.push(am5map.MapChart.new(root, {
    panX: "translateX", panY: "translateY", projection: am5map.geoNaturalEarth1()
  }));
  const series = chart.series.push(am5map.MapPolygonSeries.new(root, {
    geoJSON: am5geodata_worldLow, exclude: ["AQ"]
  }));

  const idByName = {};
  am5geodata_worldLow.features.forEach(f => { idByName[f.properties.name.toLowerCase()] = f.id; });
  const alias = { "united states of america": "united states", "myanmar (burma)": "myanmar", "congo, democratic republic of the": "democratic republic of the congo" };
  const maxAbs = Math.max(1, ...rows.map(r => Math.abs(r.profit)));
  const data = [];
  rows.forEach(r => {
    const key = r.name.toLowerCase();
    const id = idByName[key] || idByName[alias[key]];
    if (id) data.push({ id: id, name: r.name, sales: r.sales, profit: r.profit,
      fill: r.profit >= 0 ? col(C.positive) : col(C.negative),
      op: 0.25 + 0.75 * Math.min(1, Math.sqrt(Math.abs(r.profit) / maxAbs)) });
  });
  series.mapPolygons.template.setAll({
    fill: col("#E3E7ED"), stroke: col("#FFFFFF"), strokeWidth: 0.5,
    tooltipText: "{name}"
  });
  series.mapPolygons.template.states.create("hover", { stroke: col(C.text), strokeWidth: 1.5 });
  series.mapPolygons.template.adapters.add("fill", (f, t) => (t.dataItem && t.dataItem.dataContext && t.dataItem.dataContext.fill) || f);
  series.mapPolygons.template.adapters.add("fillOpacity", (f, t) => (t.dataItem && t.dataItem.dataContext && t.dataItem.dataContext.op) || 1);
  series.mapPolygons.template.adapters.add("tooltipText", (txt, t) => {
    const d = t.dataItem && t.dataItem.dataContext;
    return d && d.profit !== undefined
      ? d.name + "\nSales: $" + Math.round(d.sales).toLocaleString() + "\nProfit: $" + Math.round(d.profit).toLocaleString()
      : txt;
  });
  series.data.setAll(data);
  chart.set("zoomControl", am5map.ZoomControl.new(root, {}));
}

async function drawMarket() {
  const rows = await fetchData(E.market, filters);
  const root = newRoot("marketChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, { layout: root.verticalLayout }));
  const { catAxis, valAxis } = makeAxes(root, chart, "market", rows, false);
  addColumns(root, chart, catAxis, valAxis, { name: "Sales", field: "sales", cat: "market", color: C.primary, data: rows, tip: "{categoryX} sales: ${valueY.formatNumber('#,###')}" });
  addColumns(root, chart, catAxis, valAxis, { name: "Profit", field: "profit", cat: "market", color: C.positive, data: rows, tip: "{categoryX} profit: ${valueY.formatNumber('#,###')}" });
  addLegend(root, chart);
}

async function drawLine() {
  const rows = (await fetchData(E.month, filters)).map(r => {
    const [y, m] = r.month.split("-");
    return { date: new Date(+y, +m - 1, 1).getTime(), sales: r.sales, profit: r.profit };
  });
  const root = newRoot("lineChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, {
    panX: true, wheelX: "panX", wheelY: "zoomX", layout: root.verticalLayout
  }));
  chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "none" }));
  const x = chart.xAxes.push(am5xy.DateAxis.new(root, {
    baseInterval: { timeUnit: "month", count: 1 }, renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 60 })
  }));
  const y = chart.yAxes.push(am5xy.ValueAxis.new(root, { numberFormat: money, renderer: am5xy.AxisRendererY.new(root, {}) }));
  [["Sales", "sales", C.primary], ["Profit", "profit", C.positive]].forEach(([name, f, color]) => {
    const s = chart.series.push(am5xy.LineSeries.new(root, {
      name, xAxis: x, yAxis: y, valueXField: "date", valueYField: f,
      stroke: col(color), fill: col(color),
      tooltip: am5.Tooltip.new(root, { labelText: "{name}: ${valueY.formatNumber('#,###')}" })
    }));
    s.strokes.template.set("strokeWidth", 2.5);
    s.data.setAll(rows);
  });
  addLegend(root, chart);
}

async function drawTreemap() {
  const rows = await fetchData(E.categories, filters);
  const cats = {};
  rows.forEach(r => {
    (cats[r.category] = cats[r.category] || []).push({ name: r.sub_category, value: Math.max(r.sales, 0), profit: r.profit });
  });
  const data = { name: "All", children: Object.keys(cats).map(k => ({ name: k, children: cats[k] })) };
  const root = newRoot("treemapChart");
  const series = root.container.children.push(am5hierarchy.Treemap.new(root, {
    singleBranchOnly: false, downDepth: 1, upDepth: 0, initialDepth: 2,
    valueField: "value", categoryField: "name", childDataField: "children",
    nodePaddingOuter: 2, nodePaddingInner: 2
  }));
  series.get("colors").set("colors", C.series.map(col));
  series.rectangles.template.setAll({ strokeWidth: 1, stroke: col("#FFFFFF") });
  series.nodes.template.set("tooltipText", "{category}\nSales: ${value.formatNumber('#,###')}");
  series.data.setAll([data]);
  series.set("selectedDataItem", series.dataItems[0]);
}

async function drawLoss() {
  const rows = (await fetchData(E.loss, filters)).slice(0, 10).map(r => ({
    name: r.product_name.length > 26 ? r.product_name.slice(0, 26) + "…" : r.product_name,
    full: r.product_name, profit: r.profit, sales: r.sales
  }));
  if (!rows.length) return showMessage("lossChart", "No loss-making products for this selection");
  const root = newRoot("lossChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, {}));
  const { catAxis, valAxis } = makeAxes(root, chart, "name", rows, true);
  addColumns(root, chart, catAxis, valAxis, { name: "Profit", field: "profit", cat: "name", color: C.negative, data: rows, horizontal: true,
    tip: "{full}\nProfit: ${valueX.formatNumber('#,###.00')}" });
}

async function drawScatter() {
  const rows = await fetchData(E.discountProfit, filters);
  const root = newRoot("scatterChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, { panX: true, panY: true, wheelX: "panX", wheelY: "zoomXY" }));
  const x = chart.xAxes.push(am5xy.ValueAxis.new(root, { numberFormat: "#%", renderer: am5xy.AxisRendererX.new(root, {}) }));
  const y = chart.yAxes.push(am5xy.ValueAxis.new(root, { numberFormat: money, renderer: am5xy.AxisRendererY.new(root, {}) }));
  x.children.push(am5.Label.new(root, { text: "Discount", x: am5.p50, centerX: am5.p50 }));
  y.children.unshift(am5.Label.new(root, { text: "Average profit per line", rotation: -90, y: am5.p50, centerX: am5.p50 }));
  const s = chart.series.push(am5xy.LineSeries.new(root, { xAxis: x, yAxis: y, valueXField: "discount", valueYField: "avg_profit", valueField: "lines" }));
  s.strokes.template.set("visible", false);
  s.bullets.push((r, series, di) => {
    const d = di.dataContext;
    return am5.Bullet.new(r, { sprite: am5.Circle.new(r, {
      radius: 4 + 10 * Math.sqrt(d.lines / Math.max(...rows.map(q => q.lines))),
      fill: col(d.avg_profit >= 0 ? C.positive : C.negative), fillOpacity: 0.7, stroke: col("#FFFFFF"),
      tooltipText: "Discount: {discount.formatNumber('#%')}\nAvg profit: ${avg_profit}\nOrder lines: {lines}" }) });
  });
  s.data.setAll(rows);
}

async function drawHeatmap() {
  const rows = await fetchData(E.seasonality, filters);
  const years = [...new Set(rows.map(r => r.year))];
  const months = ["01","02","03","04","05","06","07","08","09","10","11","12"];
  const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const data = rows.map(r => ({ year: r.year, mon: names[+r.month - 1], sales: r.sales }));
  const root = newRoot("heatmapChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, { layout: root.verticalLayout }));
  const xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "mon", renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 10, cellStartLocation: 0, cellEndLocation: 1 }) }));
  const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "year", renderer: am5xy.AxisRendererY.new(root, { inversed: true, minGridDistance: 10, cellStartLocation: 0, cellEndLocation: 1 }) }));
  xAxis.data.setAll(names.map(n => ({ mon: n })));
  yAxis.data.setAll(years.map(y => ({ year: y })));
  const s = chart.series.push(am5xy.ColumnSeries.new(root, { xAxis, yAxis, categoryXField: "mon", categoryYField: "year", valueField: "sales", calculateAggregates: true }));
  s.columns.template.setAll({ strokeOpacity: 1, stroke: col("#FFFFFF"), strokeWidth: 2, width: am5.p100, height: am5.p100,
    tooltipText: "{year} {mon}: ${sales.formatNumber('#,###')}" });
  s.set("heatRules", [{ target: s.columns.template, min: col(C.heatLow), max: col(C.heatHigh), dataField: "value", key: "fill" }]);
  s.data.setAll(data);
}

async function drawShipping() {
  const rows = await fetchData(E.shipping, filters);
  const prios = [...new Set(rows.map(r => r.order_priority))];
  const modes = [...new Set(rows.map(r => r.ship_mode))];
  const data = modes.map(m => {
    const o = { ship_mode: m };
    prios.forEach(p => { const f = rows.find(r => r.ship_mode === m && r.order_priority === p); o[p] = f ? f.orders : 0; });
    return o;
  });
  const root = newRoot("shippingChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, { layout: root.verticalLayout }));
  const x = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "ship_mode", renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 20 }) }));
  x.data.setAll(data);
  const y = chart.yAxes.push(am5xy.ValueAxis.new(root, { renderer: am5xy.AxisRendererY.new(root, {}) }));
  prios.forEach((p, i) => {
    const s = chart.series.push(am5xy.ColumnSeries.new(root, { name: p, stacked: true, xAxis: x, yAxis: y, valueYField: p, categoryXField: "ship_mode",
      fill: col(C.series[i % C.series.length]), stroke: col(C.series[i % C.series.length]) }));
    s.columns.template.setAll({ tooltipText: "{categoryX} / {name}: {valueY} orders", strokeOpacity: 0 });
    s.data.setAll(data);
  });
  addLegend(root, chart);
}

async function drawCustomers() {
  const rows = await fetchData(E.topCustomers, filters);
  const root = newRoot("customersChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, {}));
  const { catAxis, valAxis } = makeAxes(root, chart, "customer_name", rows, true);
  addColumns(root, chart, catAxis, valAxis, { name: "Sales", field: "sales", cat: "customer_name", color: C.primary, data: rows, horizontal: true,
    tip: "{customer_name}\nSales: ${valueX.formatNumber('#,###')}\nProfit: ${profit.formatNumber('#,###')}" });
}

async function drawSegments() {
  const rows = await fetchData(E.segments, filters);
  const root = newRoot("segmentsChart");
  const chart = root.container.children.push(am5percent.PieChart.new(root, { innerRadius: am5.percent(50), layout: root.verticalLayout }));
  const s = chart.series.push(am5percent.PieSeries.new(root, { valueField: "sales", categoryField: "segment" }));
  s.get("colors").set("colors", C.series.map(col));
  s.slices.template.set("tooltipText", "{category}: ${value.formatNumber('#,###')} ({valuePercentTotal.formatNumber('0.0')}%)");
  s.labels.template.set("text", "{category}");
  s.data.setAll(rows);
  const legend = chart.children.push(am5.Legend.new(root, { centerX: am5.p50, x: am5.p50 }));
  legend.data.setAll(s.dataItems);
}

async function drawReturns() {
  const rows = await fetchData(E.returns, { market: filters.market });
  const root = newRoot("returnsChart");
  const chart = root.container.children.push(am5xy.XYChart.new(root, {}));
  const x = chart.xAxes.push(am5xy.CategoryAxis.new(root, { categoryField: "market", renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 20 }) }));
  x.data.setAll(rows);
  const y = chart.yAxes.push(am5xy.ValueAxis.new(root, { numberFormat: "#'%'", min: 0, renderer: am5xy.AxisRendererY.new(root, {}) }));
  const s = chart.series.push(am5xy.ColumnSeries.new(root, { name: "Return rate", xAxis: x, yAxis: y, valueYField: "return_rate", categoryXField: "market",
    fill: col(C.secondary), stroke: col(C.secondary) }));
  s.columns.template.setAll({ cornerRadiusTL: 3, cornerRadiusTR: 3, strokeOpacity: 0,
    tooltipText: "{categoryX}\nReturn rate: {valueY}%\nReturned: {returned_orders} of {total_orders} orders" });
  s.data.setAll(rows);
}

async function drawGauge() {
  const t = await fetchData(E.target, { year: filters.year, market: filters.market });
  const pct = t.target_sales ? Math.round(1000 * t.actual_sales / t.target_sales) / 10 : 0;
  const root = newRoot("gaugeChart");
  const chart = root.container.children.push(am5radar.RadarChart.new(root, {
    panX: false, panY: false, startAngle: 160, endAngle: 380, innerRadius: -20
  }));
  const rend = am5radar.AxisRendererCircular.new(root, { innerRadius: -10 });
  rend.grid.template.setAll({ stroke: col("#FFFFFF"), visible: true, strokeOpacity: 0.8 });
  const axis = chart.xAxes.push(am5xy.ValueAxis.new(root, { maxDeviation: 0, min: 0, max: 120, strictMinMax: true, renderer: rend }));
  [[0, 90, C.negative], [90, 100, C.secondary], [100, 120, C.positive]].forEach(([a, b, c]) => {
    const r = axis.makeDataItem({ value: a, endValue: b });
    axis.createAxisRange(r);
    r.get("axisFill").setAll({ visible: true, fill: col(c), fillOpacity: 0.85 });
    r.get("label").setAll({ forceHidden: true });
  });
  const hand = axis.makeDataItem({});
  hand.set("bullet", am5xy.AxisBullet.new(root, { sprite: am5radar.ClockHand.new(root, { radius: am5.percent(95) }) }));
  axis.createAxisRange(hand);
  hand.set("value", Math.min(pct, 120));
  chart.children.push(am5.Label.new(root, {
    text: pct + "% of target\n$" + Math.round(t.actual_sales).toLocaleString() + " / $" + Math.round(t.target_sales).toLocaleString(),
    textAlign: "center", x: am5.p50, centerX: am5.p50, y: am5.p100, centerY: am5.p100, fontSize: 13, fill: col(C.text)
  }));
}

const drawers = [
  ["mapChart", drawMap], ["marketChart", drawMarket], ["lineChart", drawLine], ["treemapChart", drawTreemap],
  ["lossChart", drawLoss], ["scatterChart", drawScatter], ["heatmapChart", drawHeatmap], ["shippingChart", drawShipping],
  ["customersChart", drawCustomers], ["segmentsChart", drawSegments], ["returnsChart", drawReturns], ["gaugeChart", drawGauge]
];

function renderAll() {
  drawers.forEach(([id, fn]) => {
    fn().catch(err => { console.error(id, err); try { showMessage(id, "Could not load data"); } catch (e) {} });
  });
}

async function init() {
  const sel = { year: "yearFilter", market: "marketFilter", category: "categoryFilter" };
  try {
    const f = await fetchData(CONFIG.ENDPOINTS.filters, {});
    const lists = { year: f.years, market: f.markets, category: f.categories };
    Object.keys(sel).forEach(k => {
      const el = document.getElementById(sel[k]);
      lists[k].forEach(v => el.add(new Option(v, v)));
      el.addEventListener("change", () => { filters[k] = el.value; renderAll(); });
    });
    document.getElementById("resetFilters").addEventListener("click", () => {
      Object.keys(sel).forEach(k => { document.getElementById(sel[k]).value = ""; filters[k] = ""; });
      renderAll();
    });
  } catch (err) { console.error("filters", err); }
  renderAll();
}

document.addEventListener("DOMContentLoaded", init);

import sqlite3
from flask import Flask, jsonify, request, send_from_directory

app = Flask(__name__)


def get_data(sql, tail="", use_year=True, table_filters=("year", "market", "category", "country")):
    where = []
    values = []
    for name in table_filters:
        value = request.args.get(name)
        if name == "year" and not use_year:
            continue
        if value and value != "all":
            where.append(name + " = ?")
            values.append(value)
    if where:
        sql += " WHERE " + " AND ".join(where)

    con = sqlite3.connect("superstore.db")
    con.row_factory = sqlite3.Row
    rows = con.execute(sql + " " + tail, values).fetchall()
    con.close()
    return [dict(r) for r in rows]


@app.route("/")
def home():
    return send_from_directory(".", "index.html")


@app.route("/<path:name>")
def static_files(name):
    if name in ("style.css", "config.js", "script.js"):
        return send_from_directory(".", name)
    return jsonify({"error": "not found"}), 404


@app.route("/api/filters")
def filters():
    con = sqlite3.connect("superstore.db")
    years = [r[0] for r in con.execute("SELECT DISTINCT year FROM v_order_details ORDER BY 1")]
    markets = [r[0] for r in con.execute("SELECT DISTINCT market FROM orders ORDER BY 1")]
    categories = [r[0] for r in con.execute("SELECT DISTINCT category FROM products ORDER BY 1")]
    con.close()
    return jsonify({"years": years, "markets": markets, "categories": categories})


@app.route("/api/summary")
def summary():
    sql = """SELECT ROUND(SUM(sales),2) AS total_sales, ROUND(SUM(profit),2) AS total_profit,
             COUNT(DISTINCT order_key) AS total_orders, SUM(quantity) AS total_quantity
             FROM v_order_details"""
    return jsonify(get_data(sql)[0])


@app.route("/api/drilldown")
def drilldown():
    level = request.args.get("level", "market")
    if level not in ["market", "country", "city"]:
        level = "market"
    sql = "SELECT " + level + " AS name, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY " + level + " ORDER BY sales DESC"))


@app.route("/api/sales-by-month")
def sales_by_month():
    sql = "SELECT year || '-' || month AS month, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY 1 ORDER BY 1"))


@app.route("/api/sales-by-market")
def sales_by_market():
    sql = "SELECT market, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY market ORDER BY sales DESC"))


@app.route("/api/category-sales")
def category_sales():
    sql = "SELECT category, sub_category, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY category, sub_category ORDER BY sales DESC"))


@app.route("/api/loss-making-products")
def loss_making_products():
    sql = "SELECT product_name, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY product_name HAVING SUM(profit) < 0 ORDER BY profit LIMIT 20"))


@app.route("/api/discount-profit")
def discount_profit():
    sql = "SELECT discount, ROUND(AVG(profit),2) AS avg_profit, ROUND(SUM(profit),2) AS profit, COUNT(*) AS lines FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY discount ORDER BY discount"))


@app.route("/api/seasonality")
def seasonality():
    sql = "SELECT year, month, ROUND(SUM(sales),2) AS sales FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY year, month ORDER BY year, month", use_year=False))


@app.route("/api/shipping")
def shipping():
    sql = "SELECT ship_mode, order_priority, COUNT(DISTINCT order_key) AS orders, ROUND(AVG(shipping_cost),2) AS avg_shipping_cost FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY ship_mode, order_priority"))


@app.route("/api/top-customers")
def top_customers():
    sql = "SELECT customer_name, segment, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY customer_id ORDER BY sales DESC LIMIT 10"))


@app.route("/api/segments")
def segments():
    sql = "SELECT segment, ROUND(SUM(sales),2) AS sales, ROUND(SUM(profit),2) AS profit FROM v_order_details"
    return jsonify(get_data(sql, "GROUP BY segment ORDER BY sales DESC"))


@app.route("/api/returns")
def returns():
    sql = "SELECT market, total_orders, returned_orders, ROUND(100.0 * returned_orders / total_orders, 2) AS return_rate FROM v_return_rate"
    return jsonify(get_data(sql, "ORDER BY return_rate DESC", table_filters=("market",)))


@app.route("/api/target")
def target():
    where = ""
    values = []
    for name in ["year", "market"]:
        value = request.args.get(name)
        if value and value != "all":
            where += " AND " + name + " = ?"
            values.append(value)
    con = sqlite3.connect("superstore.db")
    actual = con.execute("SELECT SUM(sales) FROM v_order_details WHERE 1=1" + where, values).fetchone()[0]
    goal = con.execute("SELECT SUM(target_sales) FROM targets WHERE 1=1" + where, values).fetchone()[0]
    con.close()
    return jsonify({"actual_sales": round(actual or 0, 2), "target_sales": goal or 0})


if __name__ == "__main__":
    app.run()

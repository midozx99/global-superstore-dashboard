import os
import sqlite3
import pandas as pd

EXCEL = "data/Global Superstore.xlsx"
DB = "superstore.db"

df = pd.read_excel(EXCEL, sheet_name="Orders")
returns = pd.read_excel(EXCEL, sheet_name="Returns")
people = pd.read_excel(EXCEL, sheet_name="People")

df.columns = ["row_id", "order_id", "order_date", "ship_date", "ship_mode",
              "customer_id", "customer_name", "segment", "city", "state",
              "country", "postal_code", "market", "region", "product_id",
              "category", "sub_category", "product_name", "sales", "quantity",
              "discount", "profit", "shipping_cost", "order_priority"]
df["order_date"] = df["order_date"].dt.strftime("%Y-%m-%d")
df["ship_date"] = df["ship_date"].dt.strftime("%Y-%m-%d")

customers = df[["customer_id", "customer_name", "segment"]].drop_duplicates("customer_id")

order_cols = ["order_id", "order_date", "ship_date", "ship_mode", "customer_id",
              "city", "state", "country", "market", "region", "order_priority"]
orders = df[order_cols].drop_duplicates().reset_index(drop=True)
orders["order_key"] = orders.index + 1

product_cols = ["product_id", "product_name", "category", "sub_category"]
products = df[product_cols].drop_duplicates().reset_index(drop=True)
products["product_key"] = products.index + 1

df = df.merge(orders, on=order_cols).merge(products, on=product_cols)
items = df[["row_id", "order_key", "product_key", "sales", "quantity",
            "discount", "profit", "shipping_cost"]]

df["year"] = df["order_date"].str[:4]
targets = df.groupby(["year", "market"])["sales"].sum().reset_index()
targets["target_sales"] = (targets["sales"] * 1.10).round(0)
targets = targets[["year", "market", "target_sales"]]

returns = returns[["Order ID", "Market", "Returned"]]
returns.columns = ["order_id", "market", "returned"]
people.columns = ["person_name", "region"]

if os.path.exists(DB):
    os.remove(DB)
con = sqlite3.connect(DB)
con.executescript("""
PRAGMA foreign_keys = ON;

CREATE TABLE customers (customer_id TEXT PRIMARY KEY, customer_name TEXT, segment TEXT);

CREATE TABLE orders (
    order_key INTEGER PRIMARY KEY, order_id TEXT, order_date TEXT, ship_date TEXT,
    ship_mode TEXT, customer_id TEXT, city TEXT, state TEXT, country TEXT,
    market TEXT, region TEXT, order_priority TEXT,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id));

CREATE TABLE products (
    product_key INTEGER PRIMARY KEY, product_id TEXT, product_name TEXT,
    category TEXT, sub_category TEXT);

CREATE TABLE order_items (
    row_id INTEGER PRIMARY KEY, order_key INTEGER, product_key INTEGER,
    sales REAL, quantity INTEGER, discount REAL, profit REAL, shipping_cost REAL,
    FOREIGN KEY (order_key) REFERENCES orders(order_key),
    FOREIGN KEY (product_key) REFERENCES products(product_key));

CREATE TABLE returns (order_id TEXT, market TEXT, returned TEXT);
CREATE TABLE people (person_name TEXT, region TEXT);
CREATE TABLE targets (year TEXT, market TEXT, target_sales REAL);

CREATE INDEX idx_orders_date ON orders(order_date);
CREATE INDEX idx_orders_market ON orders(market);
CREATE INDEX idx_items_order ON order_items(order_key);
CREATE INDEX idx_items_product ON order_items(product_key);

-- View 1: everything joined together (used by most API endpoints)
CREATE VIEW v_order_details AS
SELECT i.row_id, o.order_key, o.order_id, o.order_date,
       substr(o.order_date, 1, 4) AS year, substr(o.order_date, 6, 2) AS month,
       o.ship_mode, o.order_priority, o.city, o.country, o.market, o.region,
       c.customer_id, c.customer_name, c.segment,
       p.product_name, p.category, p.sub_category,
       i.sales, i.quantity, i.discount, i.profit, i.shipping_cost
FROM order_items i
JOIN orders o ON i.order_key = o.order_key
JOIN customers c ON o.customer_id = c.customer_id
JOIN products p ON i.product_key = p.product_key;

-- View 2: number of orders and returned orders for each market
CREATE VIEW v_return_rate AS
SELECT o.market,
       COUNT(DISTINCT o.order_id) AS total_orders,
       COUNT(DISTINCT r.order_id) AS returned_orders
FROM orders o LEFT JOIN returns r ON o.order_id = r.order_id
GROUP BY o.market;
""")

customers.to_sql("customers", con, if_exists="append", index=False)
orders.to_sql("orders", con, if_exists="append", index=False)
products.to_sql("products", con, if_exists="append", index=False)
items.to_sql("order_items", con, if_exists="append", index=False)
returns.to_sql("returns", con, if_exists="append", index=False)
people.to_sql("people", con, if_exists="append", index=False)
targets.to_sql("targets", con, if_exists="append", index=False)
con.commit()

print("Database created:", DB)
print("orders:", len(orders), "| products:", len(products), "| order lines:", len(items))
con.close()

import pandas as pd
from app import app

df = pd.read_excel("data/Global Superstore.xlsx", sheet_name="Orders")
client = app.test_client()
ok = True


def check(name, api_value, excel_value):
    global ok
    good = abs(api_value - excel_value) < 1
    ok = ok and good
    print("OK  " if good else "FAIL", name, round(api_value, 2), round(excel_value, 2))


s = client.get("/api/summary").get_json()
check("total sales", s["total_sales"], df["Sales"].sum())
check("total profit", s["total_profit"], df["Profit"].sum())
check("total quantity", s["total_quantity"], df["Quantity"].sum())

for row in client.get("/api/sales-by-market").get_json():
    check("market " + row["market"], row["sales"], df[df["Market"] == row["market"]]["Sales"].sum())

r = client.get("/api/summary?year=2014&market=US&category=Technology").get_json()
part = df[(df["Order Date"].dt.year == 2014) & (df["Market"] == "US") & (df["Category"] == "Technology")]
check("filtered sales", r["total_sales"], part["Sales"].sum())

for row in client.get("/api/drilldown?level=city&country=United States").get_json()[:3]:
    check("city " + row["name"], row["sales"], df[(df["Country"] == "United States") & (df["City"] == row["name"])]["Sales"].sum())

for url in ["/api/filters", "/api/sales-by-month", "/api/category-sales", "/api/loss-making-products",
            "/api/discount-profit", "/api/seasonality", "/api/shipping", "/api/top-customers",
            "/api/segments", "/api/returns", "/api/target"]:
    data = client.get(url).get_json()
    print("OK  " if data else "FAIL", url)
    ok = ok and bool(data)

print("\nALL TESTS PASSED" if ok else "\nSOME TESTS FAILED")

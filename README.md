# 🌍 Global Superstore Sales Dashboard

An interactive sales analytics dashboard built to explore and analyze the Global Superstore dataset. The project combines Python, Flask, SQLite, JavaScript, and amCharts 5 to transform raw sales data into meaningful business insights.

## 📊 Project Overview

The dashboard provides an interactive way to analyze sales performance, profitability, customer behavior, product performance, and shipping trends across different markets and years.

Users can apply global filters and explore multiple visualizations to better understand business performance.

## ✨ Key Features

- **Interactive Filters:** Filter data by year, market, and product category.
- **Sales Analysis:** Explore total sales, profit, and quantity.
- **Geographical Analysis:** Visualize profit by country.
- **Market Performance:** Compare sales and profit across markets.
- **Monthly Trends:** Analyze monthly sales performance.
- **Category Analysis:** Explore sales by product category and sub-category.
- **Product Analysis:** Identify the top 10 loss-making products.
- **Discount Analysis:** Explore the relationship between discounts and profit.
- **Seasonality Analysis:** Discover sales patterns across years and months.
- **Shipping Analysis:** Compare shipping modes and order priorities.
- **Customer Analysis:** Identify the top 10 customers by sales.
- **Segment Analysis:** Analyze sales across customer segments.
- **Returns Analysis:** Examine returned orders by market.
- **Target Achievement:** Compare actual sales against sales targets.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Python | Data processing and backend |
| Flask | REST API |
| SQLite | Database management |
| Pandas | Data manipulation |
| OpenPyXL | Excel file processing |
| JavaScript | Dashboard functionality |
| HTML5 & CSS3 | User interface and styling |
| amCharts 5 | Interactive data visualizations |

## 🗂️ Project Structure

```text
global-superstore-dashboard/
│
├── data/
│   └── Global Superstore.xlsx
│
├── app.py
├── database.py
├── test_api.py
├── superstore.db
│
├── index.html
├── style.css
├── script.js
├── charts.js
├── config.js
│
├── requirements.txt
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/midoz99/global-superstore-dashboard.git
```

### 2. Navigate to the project folder

```bash
cd global-superstore-dashboard
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Run the application

```bash
python app.py
```

### 5. Open the dashboard

Visit the following URL in your browser:

```text
http://127.0.0.1:5000
```

**Note:** The SQLite database is included in the repository, so you can run the application directly. To rebuild the database from the Excel dataset, run `python database.py` first.

## 🧪 Testing

To test the API endpoints against the original Excel dataset, run:

```bash
python test_api.py
```

## 🔌 API Endpoints

| Endpoint | Description |
|---|---|
| `/api/filters` | Available filter values |
| `/api/summary` | Overall sales summary |
| `/api/drilldown` | Detailed sales analysis |
| `/api/sales-by-month` | Monthly sales |
| `/api/sales-by-market` | Sales by market |
| `/api/category-sales` | Category and sub-category sales |
| `/api/loss-making-products` | Loss-making products |
| `/api/discount-profit` | Discount vs. profit |
| `/api/seasonality` | Yearly and monthly patterns |
| `/api/shipping` | Shipping mode analysis |
| `/api/top-customers` | Top 10 customers |
| `/api/segments` | Sales by customer segment |
| `/api/returns` | Return rates by market |
| `/api/target` | Actual sales vs. targets |

## 📁 Dataset

The project uses the Global Superstore Excel dataset, containing information about orders, customers, products, returns, and people.

The dataset is processed and stored in a structured SQLite database for efficient querying and analysis.

## 🎯 Project Goal

The main goal of this project is to demonstrate how data processing, database management, backend development, and interactive visualization can work together to create a practical business intelligence dashboard.


## 📸 Dashboard Preview

### Main Dashboard
![Dashboard Overview](dashboard-overview.webp.png)

### Detailed Analytics
![Dashboard Details](dashboard-details.webp.png)


---

**Developed as a Data Analytics & Visualization Project.**


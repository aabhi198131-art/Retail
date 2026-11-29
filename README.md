# SmartRetail – Integrated Retail POS & Inventory Management System

Built for **RG HACKFEST 2026** — a full-stack point-of-sale and inventory management platform for supermarkets and small retailers.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, Recharts, Lucide React, React Hot Toast
- **Backend**: Node.js, Express.js, JWT, bcrypt
- **Database**: PostgreSQL with Prisma ORM

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@smartretail.com` | `admin123` |
| **Cashier 1** | `rahul@smartretail.com` | `cashier123` |
| **Cashier 2** | `priya@smartretail.com` | `cashier123` |

## Project Structure

```text
SmartStok/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma   # Database models & relations
│   │   └── seed.js         # 7 categories, 33 products, 3 users, 5 sample sales
│   └── src/
│       ├── middleware/     # JWT auth & role authorization
│       ├── routes/         # auth, products, categories, sales, inventory, dashboard, users, settings
│       └── server.js       # Express app entry point
└── frontend/
    └── src/
        ├── components/     # Sidebar & topbar Layout
        ├── contexts/       # AuthContext
        ├── pages/          # Login, Dashboard, POS, Products, Inventory, Categories, Transactions, SalesReports, Cashiers, Settings, ReceiptView
        └── services/       # API client
```

## Setup & Running Locally

### 1. Backend
```bash
cd backend
npm install
npx prisma db push
npm run seed
npm start
```
Backend runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

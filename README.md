# JayKisan Franchise Management System

Full-stack scaffold based on the provided technical architecture.

## Features
- JWT login/logout
- Role-based access: Super Admin, Company Admin, Franchise Owner, Franchise Operator
- Franchise management
- Product and product-model management
- Franchise inventory allocation and stock count
- Sales with invoice number, stock deduction, cash/online payment
- Product requests when stock is unavailable
- Stock transfer create/receive flow
- Sales, inventory, and transfer reports
- Excel export endpoints
- PDF invoice endpoint

## Tech Stack
- Frontend: React.js, Material UI, Redux Toolkit
- Backend: Node.js, Express.js
- DB: MySQL
- Auth: JWT

## Run locally

### 1. Database
Create a local MySQL database and load the schema:

```bash
mysql -u root -p < backend/sql/schema.sql
mysql -u root -p jaykisan < backend/sql/seed.sql
```

### 2. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

The backend will run at http://127.0.0.1:5000.

### 3. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend will run at http://127.0.0.1:5173.

Default login:
- Email: `admin@jaykisan.com`
- Password: `Admin@123`

## Notes
This build includes working module APIs, basic entry forms, readable list views, validations, PDF invoice and Excel reports. For production, change JWT_SECRET and DB password.


## Latest fix notes
- Default admin login fixed: `admin@jaykisan.com` / `Admin@123`
- UI improved with sidebar/header/card layout.
- API responses improved to show franchise/product/model names in Sales, Requests and Transfers.
- See `TEST_REPORT.md` for verification commands.

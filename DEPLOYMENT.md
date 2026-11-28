# JayKisan Operations Platform - Deployment & Customer Demo Guide

This guide explains how to deploy and run the **JayKisan Operations Platform** on free cloud domains and servers for a live customer demonstration.

---

## 🔑 Demo Login Credentials

Once the application and database are connected, the following demo accounts are available:

| Role | Email | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@jaykisan.com` | `Admin@123` | Full system access, all franchises, allocations, reports |
| **Pune Franchise Owner** | `pune@jaykisan.com` | `Admin@123` | Pune franchise sales, inventory, stock requests, transfers |
| **Nashik Franchise Owner** | `nashik@jaykisan.com` | `Admin@123` | Nashik franchise operations |

> [!TIP]
> The backend automatically initializes tables and seeds these accounts on the first run if connecting to a fresh database!

---

## 🚀 Option 1: Unified All-in-One Deployment on Render (Recommended)

This is the simplest setup: a single free web service serves both the React UI and the REST API from one domain (e.g., `https://jaykisan-platform.onrender.com`).

### Step 1: Create a Free MySQL Database (2 minutes)
1. Go to [TiDB Cloud](https://tidbcloud.com/) or [Aiven](https://aiven.io/).
2. Create a free **Serverless TiDB (MySQL compatible)** or **Aiven MySQL** cluster (100% free, no credit card required).
3. In the cluster dashboard, click **Connect** and copy your connection details:
   - **Host**: e.g., `gateway01.us-east-1.prod.aws.tidbcloud.com`
   - **Port**: `4000` (or `3306`)
   - **User**: e.g., `xxxxxx.root`
   - **Password**: your cluster password
   - **Database**: `jaykisan` (or default database)

### Step 2: Deploy on Render.com
1. Go to [Render.com](https://render.com/) and sign in with your GitHub account.
2. Click **New +** → **Web Service**.
3. Select your `jaykisan-fullstack` repository.
4. Configure the service:
   - **Name**: `jaykisan-platform` (or your preferred demo name)
   - **Runtime**: `Node`
   - **Build Command**: `npm run install:all && npm run build`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free`
5. Under **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = (click generate or enter 32+ random characters)
   - `DB_HOST` = `<your-tidb-or-aiven-host>`
   - `DB_PORT` = `<your-db-port>` (e.g. 4000 or 3306)
   - `DB_USER` = `<your-db-username>`
   - `DB_PASSWORD` = `<your-db-password>`
   - `DB_NAME` = `<your-db-name>`
   - `DB_SSL` = `true`
6. Click **Create Web Service**.
7. Render will build both the frontend and backend, start the server, auto-seed the database, and assign a live URL: `https://<your-service>.onrender.com`.

---

## ⚡ Option 2: Split Deployment (Vercel Frontend + Render Backend)

### Backend on Render:
1. Follow Step 2 above, but set the root directory to `backend/`.
2. Build Command: `npm install`
3. Start Command: `npm start`
4. Copy the backend URL (e.g., `https://jaykisan-api.onrender.com`).

### Frontend on Vercel:
1. Go to [Vercel.com](https://vercel.com/) and import your GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Under **Environment Variables**, add:
   - `VITE_API_URL` = `https://jaykisan-api.onrender.com/api`
4. Click **Deploy**. Vercel will assign a free production domain (e.g., `https://jaykisan.vercel.app`).
5. In your Render backend environment variables, update `CORS_ORIGIN` to include `https://jaykisan.vercel.app`.

---

## 💻 Local Quick Start

To run locally on your machine with a local MySQL server:

```bash
# 1. Install dependencies
npm run install:all

# 2. Build frontend
npm run build

# 3. Start production server locally
npm start
# Visit: http://localhost:5000
```

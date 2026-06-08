# Nature Tek Solar – Project Tracking & Management System

Enterprise-grade solar project management platform.

## Project Structure

This project is structured as a **Turborepo** monorepo, managed entirely with `pnpm`.

```text
├── backend/            # Express.js + MongoDB API Server
├── frontend/           # React + Vite Single Page Application
├── frontend/shared/    # Shared TypeScript types and Zod schemas
├── docs/               # System architecture and SRS documentation
```

## Tech Stack

- **Backend:** Node.js, Express, MongoDB, JWT Authentication, Multer (File Uploads)
- **Frontend:** React, Vite, Tailwind CSS v4, React Router, TanStack Query (React Query)
- **Monorepo Management:** Turborepo & pnpm

---

## 🚀 Quick Start

Ensure you have [Node.js (v20+)](https://nodejs.org/) and [pnpm](https://pnpm.io/installation) installed.

### 1. Install Dependencies
Run this at the root of the project. It will install packages for both the frontend and backend simultaneously.
```bash
pnpm install
```

### 2. Configure Environments
Ensure you have a MongoDB instance running locally on port 27017, or configure `.env` in the `backend/` folder to point to your cluster.
*Note: We use `VITE_API_URL=/api` in the root `.env` to leverage Vite's proxy.*

### 3. Seed the Database
Populate the database with initial users, projects, milestones, and tasks.
```bash
pnpm db:seed
```

### 4. Start the Application
You can run both the frontend and backend concurrently via Turborepo:
```bash
pnpm dev
```
- **Frontend Web App:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** http://localhost:5000/api

---

## 🔑 Default Seed Credentials

After running `pnpm db:seed`, you can log into the frontend using any of these accounts:

| Role | Email | Password |
|------|-------|----------|
| **Super Admin** | `admin@naturetek.com` | `Admin@123` |
| **Project Manager** | `rajesh.patil@naturetek.com` | `Manager@123` |
| **Site Engineer** | `vivek.kulkarni@naturetek.com` | `Engineer@123` |

---

## Documentation

| Phase | Document |
|-------|----------|
| 1 | [Requirement Analysis (SRS)](docs/01-requirement-analysis/SRS.md) |
| 2 | [Architecture Guidelines](docs/02-architecture/ARCHITECTURE.md) |


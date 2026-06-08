# Nature Tek Solar - Backend API

REST API backend for the Nature Tek Solar Project Tracking & Management System.

## Quick Start

```bash
cd backend
npm install
cp .env.example .env   # configure MONGODB_URI and JWT_SECRET
npm run seed
npm run dev
```

Server: `http://localhost:5000`

## Seed Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@naturetek.com | Admin@123 |
| Project Manager | rajesh.patil@naturetek.com | Manager@123 |
| Site Engineer | vivek.kulkarni@naturetek.com | Engineer@123 |

## Postman

Import `postman/Nature_Tek_Solar_API.postman_collection.json`.

## Frontend Integration

```env
VITE_API_URL=http://localhost:5000/api
```

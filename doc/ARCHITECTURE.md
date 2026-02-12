# System Architecture

The **Inventory Demand (Mini Version)** system follows a client-server architecture.

## Components

| Component  | Technology                  |
|----------- |-----------------------------|
| Frontend   | React (Next.js framework)   |
| Backend    | Node.js + Express           |
| Database   | MySQL                       |

## Architecture Overview
1. **Frontend (Admin Panel)**
   - Built using **Next.js** for server-side rendering.
   - Provides interactive dashboards for CRUD operations.

2. **Backend (API Server)**
   - Built using **Node.js** and **Express**.
   - Handles API requests for users, products, sales, and inventory.
   - Implements low stock alert logic.

3. **Database (MySQL)**
   - Stores all data for users, products, sales, and inventory.

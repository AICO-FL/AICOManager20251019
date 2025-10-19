# PostgreSQL Setup Guide

## Prerequisites
- PostgreSQL 14 or later
- Node.js 18 or later
- npm 9 or later

## Database Setup

1. Install PostgreSQL:
   - Windows: Follow the guide in `docs/postgres-windows-setup.md`
   - Linux: `sudo apt install postgresql`
   - macOS: `brew install postgresql`

2. Create Database:
```sql
CREATE DATABASE aico_management;
```

3. Configure Environment:
   Copy `.env.example` to `.env` and update the database connection:
```env
DATABASE_URL="postgresql://postgres:your-password@localhost:5432/aico_management"
```

4. Run Migrations:
```bash
npx prisma migrate deploy
```

5. Seed Initial Data:
```bash
npx prisma db seed
```

## Troubleshooting

1. Connection Issues:
   - Check PostgreSQL service is running
   - Verify database credentials
   - Ensure firewall allows connection to port 5432

2. Migration Errors:
```bash
npx prisma migrate reset --force
```

3. Database Reset:
```bash
dropdb aico_management
createdb aico_management
npx prisma migrate deploy
npx prisma db seed
```
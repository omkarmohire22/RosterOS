# Deployment Guide: RosterOS

This guide covers deploying RosterOS to production with a persistent database and sample data.

---

## Why Not SQLite?

SQLite stores data in a local file (`dev.db`), which works great for local development but **fails on serverless platforms** like Vercel:
- **Read-only filesystem**: Vercel rebuilds the app frequently and clears the `.next/` folder
- **No persistence**: Changes are lost between deployments
- **No concurrent access**: Multiple instances can't share one local file

**Solution**: Use a managed PostgreSQL database (Neon, Supabase) + Vercel.

---

## Quick Deploy (5-10 minutes)

### Step 1: Create a Free PostgreSQL Database

**Option A: Neon (Recommended)**
1. Go to https://neon.tech
2. Sign up with GitHub
3. Create a new project (e.g., "roster-os")
4. Click "Connection string" and copy the **full URL**
   - Format: `postgresql://user:password@ep-xxx.neon.tech/roster?sslmode=require`

**Option B: Supabase**
1. Go to https://supabase.com
2. Sign up with GitHub
3. Create a new project
4. In "Settings > Database", copy the **Connection string**

### Step 2: Deploy to Vercel

#### Option A: Using Vercel CLI (Fastest)
```bash
# Install Vercel CLI globally
npm install -g vercel

# Deploy from project root
vercel --env DATABASE_URL="postgresql://..." --prod
```

#### Option B: Using GitHub (Recommended)
1. Push code to GitHub
2. Go to https://vercel.com/new
3. Import your repository
4. Add environment variable:
   - Key: `DATABASE_URL`
   - Value: `postgresql://user:password@...`
5. Click "Deploy"

### Step 3: Seed the Database

Once deployed, seed with sample data:

```bash
# Using Vercel CLI, run prisma seed on your Vercel env
vercel env pull --environment=production
npx prisma db push --skip-generate
npx prisma db seed
```

Or manually:
```bash
DATABASE_URL="postgresql://..." npx prisma db push
DATABASE_URL="postgresql://..." npx prisma db seed
```

### Step 4: Test

Your app is now live at `https://your-project.vercel.app`

✅ Dashboard loads  
✅ Sidebar navigation works  
✅ Sample data visible  
✅ Generate roster works  

---

## Local Testing Before Deployment

Before pushing to production, test locally with Postgres:

### Install PostgreSQL Locally (Windows)

```bash
# Using Chocolatey
choco install postgresql

# Or download from https://www.postgresql.org/download/windows/
```

### Create Local Postgres DB

```bash
# Connect to local server
psql -U postgres

# In psql shell:
CREATE DATABASE roster_dev;
\q

# Get connection string
postgres://postgres:your_password@localhost:5432/roster_dev
```

### Test Locally

```bash
# Update .env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/roster_dev"

# Push schema
npx prisma db push

# Seed data
npx prisma db seed

# Start dev server
npm run dev

# Should see sample data at http://localhost:3000
```

---

## Troubleshooting Deployment

### "Cannot find module" errors
```bash
# Rebuild on Vercel
vercel deploy --force
```

### Database seed takes too long
- Vercel function timeout is 60 seconds by default
- Split seed into smaller batches or seed manually post-deploy

### Connection timeout
- Check firewall: Neon/Supabase may require IP allowlist
- For Neon: "Security > Allowed IPs" → add `0.0.0.0/0` (or your Vercel IP)

### "No such file or directory: dev.db"
- You still have SQLite in `.env`
- Update to PostgreSQL connection string

---

## Environment Variables for Vercel

| Variable | Required | Example |
|----------|----------|---------|
| `DATABASE_URL` | ✅ | `postgresql://user:pass@host/dbname` |
| `OPENAI_API_KEY` | ❌ | `sk-...` (for AI conflict explanations) |
| `NEXT_PUBLIC_API_URL` | ❌ | `https://your-project.vercel.app` |

---

## Monitoring

After deployment, monitor:

1. **Database size**: Neon & Supabase show usage in dashboard
2. **Build logs**: https://vercel.com → project → Deployments
3. **Function logs**: `vercel logs --scope=your-team --follow`
4. **Database performance**: Check slow queries in Neon/Supabase UI

---

## Reverting to Local SQLite

If you need to go back (for local dev only):

```bash
# In prisma/schema.prisma:
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

# In .env:
DATABASE_URL="file:./dev.db"

# Regenerate Prisma client
npx prisma generate

# Reset local DB
npx prisma db push --force-reset
npx prisma db seed
```

---

## Performance Notes

- **Generation time**: 32 people, 20 brands → ~300–500 ms (acceptable for UI)
- **Database latency**: Neon has ~10–50 ms latency from US-based Vercel
- **Build time**: ~2–3 minutes on Vercel (mostly node_modules)

---

## Next Steps

1. Deploy with one of the options above
2. Test all pages load with real data
3. Click "Generate" and confirm roster generates
4. Record a demo video using the live link
5. Share the URL with reviewers

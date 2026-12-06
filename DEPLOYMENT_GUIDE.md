# Quick Deployment: 5 Steps, 25 Minutes

## 1. Create PostgreSQL Database (5 min)

### Neon (Recommended - Free Tier)
```bash
# 1. Go to https://neon.tech → Sign up with GitHub
# 2. Create new project → Copy connection string
# Should look like:
postgresql://user:password@ep-xxx.neon.tech/roster?sslmode=require
```

### Supabase (Alternative)
```bash
# 1. Go to https://supabase.com → Sign up with GitHub
# 2. Create new project
# 3. Settings → Database → Copy Connection String
```

---

## 2. Deploy to Vercel (5 min)

### Option A: Via GitHub (Recommended)
```bash
# 1. Push code to GitHub
git add .
git commit -m "Ready for production"
git push origin main

# 2. Go to https://vercel.com/new
# 3. Click "Import Git Repository"
# 4. Select your GitHub repo
# 5. Add environment variable:
#    Key: DATABASE_URL
#    Value: postgresql://...
# 6. Click "Deploy"
```

### Option B: Via Vercel CLI
```bash
npm install -g vercel
vercel deploy --prod \
  --env DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
```

---

## 3. Migrate & Seed Database (5 min)

After Vercel deploys successfully:

```bash
# Pull production environment
vercel env pull --environment=production

# Push schema to production
npx prisma db push --skip-generate

# Seed sample data
npx prisma db seed
```

Or manually with your connection string:
```bash
DATABASE_URL="postgresql://..." npx prisma db push
DATABASE_URL="postgresql://..." npx prisma db seed
```

---

## 4. Test Live URL (5 min)

Your app is now live at: `https://your-project-name.vercel.app`

### Checklist:
- [ ] Dashboard loads
- [ ] Sample data visible (employees, brands)
- [ ] Click "Generate" → roster generates
- [ ] Roster tab shows grid/heatmap/issues
- [ ] Click cell to edit
- [ ] Right-click cell for explanation
- [ ] Sidebar shows error count badge
- [ ] Export button works

---

## 5. Share with Reviewers

```
Live URL: https://your-project-name.vercel.app
GitHub: https://github.com/your-username/roster-os
Deployment: Vercel + PostgreSQL (Neon)

What to test:
1. Click "Generate" on dashboard
2. Navigate to Roster → Grid tab
3. Click any cell to edit status
4. Right-click cell for AI explanation
5. Click "Publish" (after all errors fixed)
6. Export as CSV
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Cannot find module" | `vercel deploy --force` to rebuild |
| Connection timeout | Check Neon firewall: "Security > Allowed IPs" → add `0.0.0.0/0` |
| Seed takes too long | Vercel timeout is 60s; seed manually or in batches |
| Still using SQLite | Update `.env` to PostgreSQL connection string |
| "No such file: dev.db" | Delete `dev.db` and ensure `.env` has PostgreSQL URL |

---

## Expected Build Output

```
✓ Next.js 16.5.0 (Turbopack)
✓ Compiled successfully
✓ Running TypeScript checks
✓ Collecting page data
✓ Generating static pages (17/17)
✓ Finalizing page optimization

Deploy complete! Live at: https://your-project.vercel.app
```

---

## Commands Reference

```bash
# Local development with SQLite
npm run dev

# Local development with PostgreSQL
DATABASE_URL="postgresql://..." npm run dev

# Build
npm run build

# Test
npm test

# Migrate database
npx prisma db push

# Seed database
npx prisma db seed

# View database UI
npx prisma studio

# Deploy to Vercel
vercel deploy --prod

# Check Vercel logs
vercel logs --follow
```

---

## Estimated Time
- Database creation: 3-5 min
- Vercel deployment: 2-5 min (auto-builds)
- Database migration: 1-2 min
- Testing: 5-10 min
- **Total: 15-25 minutes**

---

## Success Indicators

✅ Vercel shows "Deployment Complete"  
✅ Live URL loads without errors  
✅ Dashboard shows sample employees (Ritika, Priya, etc.)  
✅ Click "Generate" → roster generates  
✅ Roster grid displays all cells  
✅ No console errors (Ctrl+Shift+K in browser)

🎉 **You're done!**

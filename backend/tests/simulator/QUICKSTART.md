# ⚡ RADIUS Simulator - Quick Start

Get your RADIUS testing up and running in 5 minutes!

## 🚀 Installation

```bash
# Navigate to backend directory
cd backend

# Install dependencies (if not already done)
npm install
```

## ⚙️ Configuration

### 1. Edit Configuration File

```bash
# Copy example config (already exists)
cd tests/simulator/config

# Edit with your settings
nano simulator.config.json
```

**Minimum required changes:**

```json
{
  "radius": {
    "server": "127.0.0.1",        // Your RADIUS server IP
    "secret": "testing123"         // Must match your RADIUS server secret
  }
}
```

### 2. Verify Test User Exists

Ensure `testuser` with password `test123` exists in your MongoDB:

```bash
mongosh
> use radius_isp_billing
> db.users.findOne({ username: 'testuser' })
```

If not, run the seed script:

```bash
cd backend
npm run seed
```

## 🏃 Run Tests

### Quick Test (Recommended)

```bash
# From backend directory
npm run test:simulator

# Or from simulator directory
cd tests/simulator
npx tsx run-simulator.ts
```

### What You'll See

```
🧪 MikroTik RADIUS Simulator v1.0
================================================================================

📡 RADIUS Server: 127.0.0.1
✅ RADIUS client initialized

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔐 AUTHENTICATION TESTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ Valid User - PAP Authentication
   Authentication successful. Session-Timeout: 3600 (45ms)

✅ Invalid Password - Should Reject
   Correctly rejected invalid password (38ms)

...

📊 TEST SUMMARY
================================================================================
Total Tests: 25
✅ Passed: 23
📈 Pass Rate: 92.0%

🎉 ALL TESTS PASSED!
```

## 📊 View Reports

### HTML Report (Visual)

```bash
# Reports are saved to tests/simulator/reports/
cd tests/simulator/reports

# Open latest HTML report
open report-*.html  # macOS
xdg-open report-*.html  # Linux
```

### JSON Report (Programmatic)

```bash
# View JSON report
cat tests/simulator/reports/report-*.json | jq
```

## 🎯 Run Specific Tests

### Only Authentication

```bash
npx tsx run-simulator.ts --scenarios=auth
```

### Only Accounting

```bash
npx tsx run-simulator.ts --scenarios=accounting
```

### Only Concurrency

```bash
npx tsx run-simulator.ts --scenarios=concurrency
```

## 🔧 Common Issues

### ❌ Connection Refused

**Problem:**
```
Error: ECONNREFUSED 127.0.0.1:1812
```

**Solution:**
```bash
# 1. Check if RADIUS server is running
curl http://localhost:3001/health

# 2. If not running, start it
cd backend
npm run dev
```

### ❌ Authentication Failed

**Problem:**
```
❌ Valid User - PAP Authentication
   Expected Access-Accept, got Access-Reject
```

**Solution:**
```bash
# 1. Verify test user exists
mongosh
> use radius_isp_billing
> db.users.findOne({ username: 'testuser' })

# 2. Check password is correct
# Should match 'test123'

# 3. Verify shared secret matches
cat backend/.env | grep RADIUS_SECRET
cat backend/tests/simulator/config/simulator.config.json | grep secret
```

### ❌ Timeout

**Problem:**
```
Error: Authentication timeout
```

**Solution:**
```bash
# 1. Increase timeout in config
nano tests/simulator/config/simulator.config.json

# Change:
"timeout": 10000  // Increase to 10 seconds

# 2. Check server is responding
tail -f logs/combined.log | grep RADIUS
```

## 🎨 Customize Tests

### Change Number of Concurrent Users

Edit `simulator.config.json`:

```json
{
  "scenarios": {
    "concurrency": {
      "enabled": true,
      "users": 100  // Increase for stress testing
    }
  }
}
```

### Change Session Duration

```json
{
  "simulation": {
    "sessionDuration": 1800,  // 30 minutes instead of 1 hour
    "interimInterval": 300    // 5 minutes
  }
}
```

### Enable/Disable Scenarios

```json
{
  "scenarios": {
    "basicAuth": { "enabled": true },
    "accounting": { "enabled": false },  // Skip accounting tests
    "concurrency": { "enabled": true }
  }
}
```

## 📈 Interpreting Results

### Pass Rate
- **>95%**: Excellent - Production ready
- **90-95%**: Good - Minor issues to address
- **<90%**: Needs attention - Review failures

### Common Failures
- **Invalid Password Test Passes**: Server accepting wrong passwords! 🚨
- **Concurrency Test Fails**: Server may have performance issues
- **Accounting Stop Fails**: Check database connectivity

### Performance Metrics
- **Auth Response < 100ms**: Excellent
- **Auth Response 100-500ms**: Acceptable
- **Auth Response > 500ms**: Investigate server performance

## 🚀 Next Steps

### 1. Review Failures

```bash
# Check JSON report for details
cat reports/report-*.json | jq '.scenarios[].results[] | select(.status=="FAIL")'
```

### 2. Check Server Logs

```bash
# From backend directory
pm2 logs radius-isp  # Production
npm run dev          # Development (check console)
```

### 3. Fix Issues

Common fixes:
- Update database user credentials
- Adjust RADIUS shared secrets
- Increase server resources
- Optimize database queries

### 4. Re-run Tests

```bash
npm run test:simulator
```

### 5. Deploy with Confidence

Once tests pass consistently:
```bash
# Run final validation
npm run test:simulator

# If all pass, deploy!
pm2 restart radius-isp
```

## 💡 Pro Tips

### Continuous Testing

```bash
# Watch mode - rerun on changes
nodemon --exec "npx tsx run-simulator.ts" --watch src
```

### Automated Testing

Add to CI/CD pipeline:

```yaml
# GitHub Actions
- name: Run RADIUS tests
  run: |
    npm run dev &
    sleep 10
    npm run test:simulator
```

### Performance Baseline

```bash
# Save baseline
npm run test:simulator > baseline.txt

# Compare later
npm run test:simulator > current.txt
diff baseline.txt current.txt
```

## 📚 More Information

- **Full Documentation**: See `README.md`
- **Configuration Reference**: `config/simulator.config.json`
- **Custom Tests**: `scenarios/` directory
- **API Documentation**: Main project README

## 🆘 Getting Help

If tests fail:

1. Check this guide's troubleshooting section
2. Review simulator README.md
3. Check RADIUS server logs
4. Verify MongoDB is running and accessible
5. Ensure test users exist in database

## ✅ Success Checklist

- [ ] Simulator runs without errors
- [ ] Authentication tests pass
- [ ] Accounting tests pass
- [ ] Concurrency tests pass (90%+)
- [ ] Reports generated successfully
- [ ] No timeout errors
- [ ] Performance metrics acceptable

---

**🎉 You're ready to test!**

Run `npm run test:simulator` whenever you make changes to your RADIUS server.

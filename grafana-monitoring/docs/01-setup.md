# Setup Guide

Complete step-by-step setup from scratch.

---

## 1. System Requirements

| Requirement | Minimum | Recommended |
|-------------|---------|-------------|
| RAM | 2 GB free | 4 GB free |
| Disk | 3 GB free | 5 GB free |
| Docker Desktop | 24.0+ | latest |
| Node.js | 18.x | 20.x |
| OS | Windows 10/11 | Windows 11 |

---

## 2. Install Prerequisites

### Docker Desktop
1. Download from `https://www.docker.com/products/docker-desktop`
2. Install and restart
3. Verify:
```powershell
docker --version
docker compose version
```

### Node.js
1. Download from `https://nodejs.org`
2. Verify:
```powershell
node --version
npm --version
```

---

## 3. First-Time Setup

### Step 1 — Start the monitoring stack
```powershell
cd "d:/Devops#2/grafana-monitoring"
docker compose up -d --build
```

Expected output — 4 containers started:
```
Container mon-prometheus      Started
Container mon-node-exporter   Started
Container mon-blackbox        Started
Container react-app           Started
```

### Step 2 — Connect existing Grafana to monitoring network
```powershell
docker network connect grafana-monitoring_monitoring crow-grafana
```

> Only needed once. The connection persists across container restarts.

### Step 3 — Register Prometheus as a Grafana datasource
```powershell
$body = '{"name":"mon-prometheus","type":"prometheus","url":"http://mon-prometheus:9090","access":"proxy","isDefault":false}'
Invoke-RestMethod -Uri "http://admin:crow123@localhost:3001/api/datasources" `
  -Method POST -ContentType "application/json" -Body $body
```

Expected response includes `"message":"Datasource added"`.

### Step 4 — Push the dashboard
```powershell
$dashboard = Get-Content grafana/dashboard.json -Raw
$body = '{"dashboard":' + $dashboard + ',"folderId":0,"overwrite":true}'
Invoke-RestMethod -Uri "http://admin:crow123@localhost:3001/api/dashboards/db" `
  -Method POST -ContentType "application/json" -Body $body
```

### Step 5 — Start color-spicez app
```powershell
cd "d:/Devops#2/color-spicez"
npm run build
npx serve dist -l 4173
```

### Step 6 — Open the dashboard
```
http://localhost:3001/d/syshealth-01
```

---

## 4. Verify Everything is Working

```powershell
# All containers running
docker compose ps

# Prometheus targets all UP
curl http://localhost:9091/api/v1/targets

# Grafana reachable
curl -s -o /dev/null -w "%{http_code}" http://localhost:3001
```

All Prometheus targets should show `"health":"up"`.

---

## 5. Stopping the Stack

```powershell
cd "d:/Devops#2/grafana-monitoring"
docker compose down
```

> This stops and removes containers but preserves the `grafana-data` volume (dashboards, settings).

To also delete the volume:
```powershell
docker compose down -v
```

# Troubleshooting

Common issues and how to fix them.

---

## Diagnostic Commands

Run these first to get a quick overview:

```powershell
# Container health
docker compose ps

# Logs for all services
docker compose logs --tail=50

# Prometheus targets
curl http://localhost:9091/api/v1/targets | ConvertFrom-Json

# Grafana health
curl http://localhost:3001/api/health
```

---

## Issues

---

### Port already allocated

**Error:**
```
Bind for 0.0.0.0:9091 failed: port is already allocated
```

**Fix:**
1. Find what's using the port:
```powershell
netstat -ano | findstr :9091
```
2. Either stop that container, or change the port in `.env`:
```env
PROMETHEUS_PORT=9092
```
3. Restart:
```powershell
docker compose down
docker compose up -d
```

---

### crow-grafana can't reach mon-prometheus

**Symptom:** Grafana datasource test fails with "connection refused"

**Cause:** crow-grafana is not on the `grafana-monitoring_monitoring` network.

**Fix:**
```powershell
docker network connect grafana-monitoring_monitoring crow-grafana
```

**Verify:**
```powershell
docker inspect crow-grafana --format "{{range .NetworkSettings.Networks}}{{.NetworkID}} {{end}}"
```
Should show two network IDs.

---

### color-spicez probe shows DOWN (0)

**Symptom:** Panel 1 shows red "DOWN", probe_success = 0

**Cause:** color-spicez app is not running on port 4173.

**Fix:**
```powershell
cd "d:/Devops#2/color-spicez"
npm run build
npx serve dist -l 4173
```

**Test the probe manually:**
```powershell
curl "http://localhost:9115/probe?target=http://host.docker.internal:4173&module=http_2xx"
```
Look for `probe_success 1` in the response.

---

### Grafana panels show "No data"

**Cause A:** Wrong datasource UID in `dashboard.json`

**Fix:**
```powershell
# Get correct UID
curl http://admin:crow123@localhost:3001/api/datasources | ConvertFrom-Json | Select -ExpandProperty uid
```
Replace the UID in `grafana/dashboard.json` and re-push.

**Cause B:** Prometheus has no data yet (just started)

**Fix:** Wait 30–60 seconds for first scrape cycle to complete.

**Cause C:** node-exporter is down

**Fix:**
```powershell
docker compose up -d node-exporter
curl http://localhost:9101/metrics | Select-String "node_cpu"
```

---

### React app shows "OFFLINE" banner

**Symptom:** `http://localhost:5174` shows PROMETHEUS UNREACHABLE

**Cause:** React app container can't reach Prometheus through nginx proxy.

**Check nginx logs:**
```powershell
docker logs react-app
```

**Check Prometheus is up:**
```powershell
curl http://localhost:9091/-/healthy
```

**Rebuild react-app:**
```powershell
docker compose up -d --build react-app
```

---

### Prometheus config error on startup

**Symptom:** mon-prometheus exits immediately

**Check logs:**
```powershell
docker logs mon-prometheus
```

**Common causes:**
- YAML indentation error in `prometheus.yml` or `alerts.yml`
- Referencing a file that doesn't exist in the container

**Validate config locally:**
```powershell
docker run --rm -v "${PWD}/prometheus:/etc/prometheus" prom/prometheus check config /etc/prometheus/prometheus.yml
```

---

### Dashboard not loading after Grafana restart

**Cause:** Dashboard was pushed via API (not file-provisioned), so it's stored in the `grafana-data` volume. If the volume was deleted, the dashboard is gone.

**Fix:** Re-push the dashboard:
```powershell
$dashboard = Get-Content grafana/dashboard.json -Raw
$body = '{"dashboard":' + $dashboard + ',"folderId":0,"overwrite":true}'
Invoke-RestMethod -Uri "http://admin:crow123@localhost:3001/api/dashboards/db" `
  -Method POST -ContentType "application/json" -Body $body
```

---

### host.docker.internal doesn't resolve

**Symptom:** Blackbox probe can't reach `http://host.docker.internal:4173`

**Cause:** On some Linux Docker setups, `host.docker.internal` isn't automatically added.

**Fix — add to docker-compose.yml:**
```yaml
blackbox-exporter:
  extra_hosts:
    - "host.docker.internal:host-gateway"
```

---

## Log Reference

```powershell
# Prometheus logs
docker logs mon-prometheus --tail=100

# Node Exporter logs
docker logs mon-node-exporter --tail=50

# Blackbox Exporter logs
docker logs mon-blackbox --tail=50

# React app (nginx) logs
docker logs react-app --tail=50

# Follow all logs live
docker compose logs -f
```

---

## Full Reset

Removes all containers, networks, and volumes — clean slate:

```powershell
docker compose down -v
docker network disconnect grafana-monitoring_monitoring crow-grafana
docker compose up -d --build
```

Then redo the one-time setup steps from [01-setup.md](01-setup.md#3-first-time-setup).

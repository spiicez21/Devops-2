# Prometheus Reference

Everything about how Prometheus is configured, what it scrapes, and how to query it.

---

## Overview

Prometheus is a time-series database that **pulls** (scrapes) metrics from targets at a fixed interval. Every 15 seconds it reaches out to each configured target, fetches the `/metrics` endpoint, and stores the result.

```
Prometheus ──scrape──► node-exporter  (system metrics)
           ──scrape──► blackbox       (probes color-spicez)
           ──scrape──► itself         (self-monitoring)
```

**URL:** `http://localhost:9091`

---

## Configuration File

`prometheus/prometheus.yml`

```yaml
global:
  scrape_interval:     15s   # how often to scrape
  evaluation_interval: 15s   # how often to evaluate alert rules

rule_files:
  - "alerts.yml"             # alert rules file

scrape_configs:
  ...
```

### Reload config without restart
```powershell
curl -X POST http://localhost:9091/-/reload
```

---

## Scrape Jobs

### job: prometheus (self-monitoring)
Prometheus scrapes its own metrics to track query performance, memory usage, and scrape durations.

```yaml
- job_name: "prometheus"
  static_configs:
    - targets: ["localhost:9090"]
```

Key metrics: `prometheus_http_requests_total`, `prometheus_tsdb_head_samples_appended_total`

---

### job: node-exporter (system metrics)
Node Exporter exposes host-level metrics via `/metrics`.

```yaml
- job_name: "node-exporter"
  static_configs:
    - targets: ["node-exporter:9100"]
      labels:
        instance: "host"
```

Key metrics exposed:

| Metric | Description |
|--------|-------------|
| `node_cpu_seconds_total` | CPU time by mode (idle, user, system…) |
| `node_memory_MemTotal_bytes` | Total RAM |
| `node_memory_MemAvailable_bytes` | Available RAM |
| `node_filesystem_size_bytes` | Total disk size per mount |
| `node_filesystem_avail_bytes` | Free disk per mount |
| `node_network_receive_bytes_total` | Network bytes received per interface |
| `node_network_transmit_bytes_total` | Network bytes sent per interface |
| `node_load1` | 1-minute load average |

---

### job: color-spicez (blackbox probe)
Blackbox Exporter performs an HTTP GET against `color-spicez` and reports the result back to Prometheus.

```yaml
- job_name: "color-spicez"
  metrics_path: /probe
  params:
    module: [http_2xx]
  static_configs:
    - targets:
        - "http://host.docker.internal:4173"
      labels:
        app: "color-spicez"
  relabel_configs:
    - source_labels: [__address__]
      target_label: __param_target
    - source_labels: [__param_target]
      target_label: instance
    - target_label: __address__
      replacement: blackbox-exporter:9115
```

**How it works:**
1. Prometheus sends request to `blackbox-exporter:9115/probe?target=http://host.docker.internal:4173`
2. Blackbox Exporter makes the actual HTTP request to color-spicez
3. Returns probe metrics back to Prometheus

Key metrics:

| Metric | Description |
|--------|-------------|
| `probe_success` | 1 = HTTP 2xx received, 0 = failed |
| `probe_duration_seconds` | Total probe time |
| `probe_http_status_code` | HTTP status code returned |
| `probe_http_content_length` | Response body size in bytes |

---

## PromQL Query Reference

### CPU

```promql
# Overall CPU usage %
100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)

# Per-CPU core usage
100 - (avg by(cpu) (rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)

# CPU in user space only
avg(rate(node_cpu_seconds_total{mode="user"}[1m])) * 100

# 5-minute load average
node_load5
```

### Memory

```promql
# Memory usage %
(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100

# Used memory in GB
(node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / 1024^3

# Total memory in GB
node_memory_MemTotal_bytes / 1024^3

# Cached memory
node_memory_Cached_bytes / 1024^2
```

### Disk

```promql
# Root disk usage %
(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100

# Free disk in GB
node_filesystem_avail_bytes{mountpoint="/"} / 1024^3
```

### Network

```promql
# Receive rate (bytes/sec) — all interfaces except loopback
rate(node_network_receive_bytes_total{device!="lo"}[1m])

# Transmit rate (bytes/sec)
rate(node_network_transmit_bytes_total{device!="lo"}[1m])

# Total received since boot (GB)
node_network_receive_bytes_total / 1024^3
```

### color-spicez

```promql
# Up or down (1/0)
probe_success{app="color-spicez"}

# Response time in ms
probe_duration_seconds{app="color-spicez"} * 1000

# HTTP status code
probe_http_status_code{app="color-spicez"}

# Uptime % over last hour
avg_over_time(probe_success{app="color-spicez"}[1h]) * 100
```

---

## Targets Page

View all scrape targets and their health at:
```
http://localhost:9091/targets
```

Status meanings:
- `UP` — last scrape succeeded
- `DOWN` — last scrape failed (check logs)
- `UNKNOWN` — never scraped yet

---

## Storage

Prometheus stores data locally in a TSDB (time-series database) inside the container. Default retention is **15 days**.

To change retention, add to `docker-compose.yml`:
```yaml
prometheus:
  command:
    - '--config.file=/etc/prometheus/prometheus.yml'
    - '--storage.tsdb.retention.time=30d'
```

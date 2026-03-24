up:
	docker compose up -d --build

down:
	docker compose down

restart:
	docker compose down && docker compose up -d

logs:
	docker compose logs -f

ps:
	docker compose ps

connect-grafana:
	docker network connect grafana-monitoring_monitoring crow-grafana

push-dashboard:
	curl -s -X POST http://admin:crow123@localhost:3001/api/dashboards/db \
	  -H "Content-Type: application/json" \
	  -d "{\"dashboard\": $$(cat grafana/dashboard.json), \"folderId\": 0, \"overwrite\": true}"

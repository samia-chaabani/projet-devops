#!/usr/bin/env bash
# Generate demo traffic (successes, 404 and 400) so the Grafana dashboard has data.
# Usage: ./scripts/load.sh [BASE_URL] [SECONDS]
BASE="${1:-http://localhost:3000}"
DURATION="${2:-120}"
end=$((SECONDS + DURATION))
echo "Sending traffic to $BASE for ${DURATION}s (Ctrl+C to stop)"
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$BASE/api/tasks"
  curl -s -o /dev/null "$BASE/api/tasks/1"
  curl -s -o /dev/null "$BASE/api/tasks/999"                                   # 404
  curl -s -o /dev/null -X POST "$BASE/api/tasks" -H 'Content-Type: application/json' -d '{"title":""}'   # 400
  id=$(curl -s -X POST "$BASE/api/tasks" -H 'Content-Type: application/json' -d '{"title":"load test"}' | sed -n 's/.*"id":\([0-9]*\).*/\1/p')
  [ -n "$id" ] && curl -s -o /dev/null -X PUT "$BASE/api/tasks/$id" -H 'Content-Type: application/json' -d '{"completed":true}'
  [ -n "$id" ] && curl -s -o /dev/null -X DELETE "$BASE/api/tasks/$id"
  sleep 0.$((RANDOM % 5 + 1))
done
echo "done"

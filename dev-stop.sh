#!/bin/bash

# Investment Tracker - Development Environment Stop Script

set -e

echo "=================================="
echo "Investment Portfolio Tracker"
echo "Stopping Development Environment"
echo "=================================="
echo ""

# Use 'docker compose' (v2) if available, otherwise 'docker-compose' (v1)
if docker compose version &> /dev/null 2>&1; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

# Parse arguments
REMOVE_VOLUMES=false
if [ "$1" == "--clean" ] || [ "$1" == "-c" ]; then
    REMOVE_VOLUMES=true
fi

if [ "$REMOVE_VOLUMES" = true ]; then
    echo "🗑️  Stopping services and removing volumes (database data will be lost)..."
    $DOCKER_COMPOSE down -v
    echo ""
    echo "✅ All services stopped and data removed"
else
    echo "🛑 Stopping services (database data will be preserved)..."
    $DOCKER_COMPOSE down
    echo ""
    echo "✅ All services stopped"
    echo ""
    echo "💡 Tip: Use './dev-stop.sh --clean' to remove database data"
fi

echo ""
echo "=================================="
echo "To start again, run: ./dev-start.sh"
echo "=================================="

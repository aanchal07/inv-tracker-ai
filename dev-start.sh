#!/bin/bash

# Investment Tracker - Development Environment Startup Script

set -e

echo "=================================="
echo "Investment Portfolio Tracker"
echo "Starting Development Environment"
echo "=================================="
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Error: Docker is not installed"
    echo "Please install Docker from https://www.docker.com/get-started"
    exit 1
fi

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo "❌ Error: Docker is not running"
    echo "Please start Docker Desktop and try again"
    exit 1
fi

echo "✅ Docker is installed and running"
echo ""

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Error: docker-compose is not available"
    echo "Please install docker-compose"
    exit 1
fi

# Use 'docker compose' (v2) if available, otherwise 'docker-compose' (v1)
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo "🔨 Building Docker images (this may take a few minutes on first run)..."
echo ""
$DOCKER_COMPOSE build

echo ""
echo "🚀 Starting all services..."
echo ""
$DOCKER_COMPOSE up -d

echo ""
echo "⏳ Waiting for services to be healthy..."
echo ""

# Wait for backend to be healthy
MAX_RETRIES=30
RETRY_COUNT=0
until curl -f http://localhost:3000/api/health &> /dev/null || [ $RETRY_COUNT -eq $MAX_RETRIES ]; do
    echo "   Waiting for backend... ($((RETRY_COUNT+1))/$MAX_RETRIES)"
    sleep 2
    RETRY_COUNT=$((RETRY_COUNT+1))
done

if [ $RETRY_COUNT -eq $MAX_RETRIES ]; then
    echo ""
    echo "⚠️  Backend took longer than expected to start"
    echo "   Check logs with: $DOCKER_COMPOSE logs backend"
else
    echo "   ✅ Backend is ready"
fi

echo ""
echo "✅ Development environment is ready!"
echo ""
echo "=================================="
echo "Services:"
echo "=================================="
echo "🌐 Frontend:  http://localhost:5173"
echo "🔧 Backend:   http://localhost:3000"
echo "🗄️  Database:  localhost:5432"
echo "    - Database: postgres"
echo "    - Username: postgres"
echo "    - Password: lt1996"
echo ""
echo "=================================="
echo "Useful Commands:"
echo "=================================="
echo "📋 View logs:        $DOCKER_COMPOSE logs -f [service]"
echo "🛑 Stop all:         $DOCKER_COMPOSE down"
echo "🗑️  Remove volumes:   $DOCKER_COMPOSE down -v"
echo "🔄 Restart service:  $DOCKER_COMPOSE restart [service]"
echo "🔧 Execute command:  $DOCKER_COMPOSE exec [service] [command]"
echo ""
echo "Services: frontend, backend, postgres"
echo "=================================="

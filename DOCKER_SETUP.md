# Docker Development Environment Setup

## Overview

This project uses Docker to provide a complete, portable development environment. With just Docker installed, you can run the entire application stack (PostgreSQL database, Java backend, and React frontend) with a single command.

## Prerequisites

### Required
- **Docker Desktop** (includes Docker Engine and Docker Compose)
  - [Download for macOS](https://docs.docker.com/desktop/install/mac-install/)
  - [Download for Windows](https://docs.docker.com/desktop/install/windows-install/)
  - [Download for Linux](https://docs.docker.com/desktop/install/linux-install/)

### NOT Required
You do NOT need to install these on your machine:
- ❌ Java 17
- ❌ Maven
- ❌ Node.js
- ❌ npm
- ❌ PostgreSQL

Everything runs inside Docker containers!

---

## Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd inv-tracker-ai-main
```

### 2. Start the Development Environment
```bash
./dev-start.sh
```

This single command will:
1. Build all Docker images (first run takes 3-5 minutes)
2. Start PostgreSQL database
3. Initialize database schema
4. Start Java backend (Spring Boot)
5. Start React frontend (Vite dev server with hot reload)

### 3. Access the Application
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3000
- **Database:** localhost:5432

### 4. Stop the Environment
```bash
./dev-stop.sh
```

To stop and remove all data (fresh start):
```bash
./dev-stop.sh --clean
```

---

## Architecture

### Services

#### 1. PostgreSQL Database (`postgres`)
- **Image:** `postgres:14-alpine`
- **Port:** 5432
- **Credentials:**
  - Database: `postgres`
  - Username: `postgres`
  - Password: `lt1996`
- **Data Persistence:** Volume `invtracker-postgres-data`
- **Auto-initialization:** Runs `schema.sql` on first startup

#### 2. Java Backend (`backend`)
- **Base Image:** `eclipse-temurin:17-jre-alpine`
- **Port:** 3000
- **Build:** Multi-stage (Maven build → JRE runtime)
- **Health Check:** `/api/health` endpoint
- **Features:**
  - Automatic database connection
  - Swagger UI disabled for security
  - Non-root user execution
  - Log persistence

#### 3. React Frontend (`frontend`)
- **Base Image:** `node:20-alpine` (development)
- **Port:** 5173
- **Features:**
  - Hot module replacement (HMR)
  - Source code mounting for instant updates
  - Proxies API requests to backend
  - Production build uses nginx

---

## Development Workflow

### Making Changes

#### Frontend Changes
1. Edit files in `frontend/src/`
2. Changes automatically reload in browser (HMR)
3. No restart needed

#### Backend Changes
1. Edit files in `backend-java/src/`
2. Rebuild and restart backend:
   ```bash
   docker compose restart backend
   ```
   Or for a full rebuild:
   ```bash
   docker compose up -d --build backend
   ```

#### Database Changes
1. Edit `backend-java/src/main/resources/schema.sql`
2. Recreate database:
   ```bash
   ./dev-stop.sh --clean
   ./dev-start.sh
   ```

### Viewing Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f postgres

# Last 100 lines
docker compose logs --tail=100 backend
```

### Accessing Containers

```bash
# Open shell in backend container
docker compose exec backend sh

# Open shell in frontend container
docker compose exec frontend sh

# Access PostgreSQL CLI
docker compose exec postgres psql -U postgres
```

### Running Commands Inside Containers

```bash
# Run Maven tests
docker compose exec backend mvn test

# Run npm commands
docker compose exec frontend npm run lint

# View backend JAR details
docker compose exec backend ls -lh app.jar
```

---

## Common Tasks

### Reset Database
```bash
./dev-stop.sh --clean
./dev-start.sh
```

### Update Dependencies

#### Backend (Maven)
```bash
# Edit backend-java/pom.xml
docker compose up -d --build backend
```

#### Frontend (npm)
```bash
# Edit frontend/package.json
docker compose exec frontend npm install
# Or rebuild:
docker compose up -d --build frontend
```

### Check Service Health
```bash
# Backend health
curl http://localhost:3000/api/health

# Frontend
curl http://localhost:5173

# Database
docker compose exec postgres pg_isready -U postgres
```

### View Running Containers
```bash
docker compose ps
```

### Stop Individual Service
```bash
docker compose stop backend
docker compose start backend
```

---

## Production Deployment

### Build Production Images

```bash
# Build backend
cd backend-java
docker build -t invtracker-backend:latest .

# Build frontend (production stage)
cd frontend
docker build --target production -t invtracker-frontend:latest .
```

### Use Production Docker Compose

Create `docker-compose.prod.yml`:
```yaml
version: '3.8'

services:
  postgres:
    # Same as development

  backend:
    image: invtracker-backend:latest
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://postgres:5432/postgres
      SPRING_DATASOURCE_USERNAME: ${DB_USER}
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
      SPRINGDOC_API_DOCS_ENABLED: "false"
      SPRINGDOC_SWAGGER_UI_ENABLED: "false"
    # ... other production settings

  frontend:
    image: invtracker-frontend:latest
    ports:
      - "80:80"
    depends_on:
      - backend
```

Run with:
```bash
docker compose -f docker-compose.prod.yml up -d
```

---

## Troubleshooting

### Port Already in Use
```bash
# Check what's using port 3000, 5173, or 5432
lsof -i :3000
lsof -i :5173
lsof -i :5432

# Kill process or change port in docker-compose.yml
```

### Backend Fails to Start
```bash
# Check logs
docker compose logs backend

# Common issues:
# 1. Database not ready - wait 30 seconds and check again
# 2. Port 3000 in use - stop conflicting service
# 3. Build failed - check Java/Maven errors in logs
```

### Frontend Not Loading
```bash
# Check logs
docker compose logs frontend

# Common issues:
# 1. Port 5173 in use
# 2. node_modules issues - rebuild:
docker compose up -d --build frontend
```

### Database Connection Failed
```bash
# Check database is running
docker compose ps postgres

# Check database health
docker compose exec postgres pg_isready -U postgres

# Restart database
docker compose restart postgres
```

### "Cannot connect to Docker daemon"
```bash
# Start Docker Desktop
# On macOS: open -a Docker
# On Windows: Start Docker Desktop from Start Menu
# On Linux: sudo systemctl start docker
```

### Slow Performance
```bash
# Increase Docker resources in Docker Desktop:
# Settings → Resources → Memory (increase to 4GB+)
# Settings → Resources → CPUs (increase to 2+)
```

### Clean Slate Reset
```bash
# Remove everything and start fresh
./dev-stop.sh --clean
docker system prune -a --volumes
./dev-start.sh
```

---

## Environment Variables

### Customizing Configuration

Create `.env` file in project root:
```bash
# Database
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=invtracker

# Backend
BACKEND_PORT=3000
SPRING_PROFILES_ACTIVE=dev

# Frontend
FRONTEND_PORT=5173
VITE_API_BASE_URL=http://localhost:3000
```

Update `docker-compose.yml` to use these:
```yaml
services:
  postgres:
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
```

---

## Docker Compose Commands Reference

### Service Management
```bash
# Start all services
docker compose up -d

# Start specific service
docker compose up -d backend

# Stop all services
docker compose down

# Stop and remove volumes
docker compose down -v

# Restart service
docker compose restart backend

# View status
docker compose ps
```

### Logs & Monitoring
```bash
# Follow logs
docker compose logs -f

# Service-specific logs
docker compose logs -f backend

# Last N lines
docker compose logs --tail=50 backend
```

### Building & Updating
```bash
# Build all images
docker compose build

# Build specific service
docker compose build backend

# Build and start
docker compose up -d --build

# Force rebuild (no cache)
docker compose build --no-cache backend
```

### Debugging
```bash
# Execute command in running container
docker compose exec backend sh

# Run one-off command
docker compose run --rm backend mvn test

# View container details
docker compose inspect backend
```

---

## File Structure

```
inv-tracker-ai-main/
├── docker-compose.yml           # Orchestrates all services
├── dev-start.sh                 # Quick start script
├── dev-stop.sh                  # Quick stop script
├── DOCKER_SETUP.md              # This file
│
├── backend-java/
│   ├── Dockerfile               # Backend container definition
│   ├── .dockerignore            # Files to exclude from image
│   └── src/                     # Java source code
│
└── frontend/
    ├── Dockerfile               # Frontend container definition
    ├── .dockerignore            # Files to exclude from image
    ├── nginx.conf               # Production nginx config
    └── src/                     # React source code
```

---

## Security Considerations

### Development Environment
- Uses default credentials (OK for local development)
- Swagger UI disabled
- Non-root user in containers
- Network isolation via Docker network

### Production Checklist
- [ ] Change all default passwords
- [ ] Use environment variables for secrets
- [ ] Enable HTTPS/TLS
- [ ] Use secrets management (Docker Secrets, AWS Secrets Manager)
- [ ] Disable Swagger UI
- [ ] Implement authentication/authorization
- [ ] Use private Docker registry
- [ ] Scan images for vulnerabilities (`docker scan`)
- [ ] Enable Docker Content Trust
- [ ] Configure firewall rules

---

## Performance Optimization

### Build Speed
```bash
# Use BuildKit for faster builds
export DOCKER_BUILDKIT=1
docker compose build
```

### Multi-stage Build Benefits
- Backend: 800MB build image → 200MB runtime image
- Frontend: 1.2GB build image → 50MB nginx runtime

### Layer Caching
- Dependencies copied before source code
- Unchanged layers reused between builds
- First build: 3-5 minutes
- Subsequent builds: 10-30 seconds

---

## Migrating from Local Setup

### If You Currently Run:
```bash
# Backend
cd backend-java
mvn spring-boot:run

# Frontend
cd frontend
npm install
npm run dev
```

### Now Just Run:
```bash
./dev-start.sh
```

### Migration Benefits
- ✅ No JDK installation needed
- ✅ No Node.js installation needed
- ✅ No PostgreSQL installation needed
- ✅ Consistent environment across all machines
- ✅ No "works on my machine" issues
- ✅ Isolated dependencies
- ✅ Easy cleanup (no leftover files)

---

## FAQ

### Q: Do I need to rebuild after code changes?
**A:**
- **Frontend:** No - hot reload enabled
- **Backend:** Yes - run `docker compose restart backend`

### Q: How do I install new npm packages?
**A:**
```bash
docker compose exec frontend npm install <package-name>
# Then rebuild:
docker compose up -d --build frontend
```

### Q: How do I add Maven dependencies?
**A:**
1. Edit `backend-java/pom.xml`
2. Rebuild: `docker compose up -d --build backend`

### Q: Can I use my IDE?
**A:** Yes! Edit files normally. The containers will use your changes.
- Frontend: Automatic hot reload
- Backend: Restart container after changes

### Q: How much disk space does this use?
**A:**
- Images: ~1.5GB
- Database volume: ~100MB (grows with data)
- Build cache: ~500MB

### Q: Can I run this in production?
**A:** Yes, but:
1. Change default passwords
2. Use production docker-compose file
3. Enable HTTPS
4. Implement authentication
5. Use proper secrets management

### Q: How do I update Docker images?
**A:**
```bash
docker compose pull
docker compose up -d --build
```

---

## Support

### Useful Resources
- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Reference](https://docs.docker.com/compose/compose-file/)
- [Spring Boot Docker Guide](https://spring.io/guides/gs/spring-boot-docker/)
- [Vite Docker Guide](https://vitejs.dev/guide/build.html#docker)

### Logs Location
- Backend logs: `backend_logs` volume
- Frontend logs: `docker compose logs frontend`
- Database logs: `docker compose logs postgres`

---

## Next Steps

1. ✅ Install Docker Desktop
2. ✅ Run `./dev-start.sh`
3. ✅ Open http://localhost:5173
4. ✅ Start coding!

No Java, Node.js, or PostgreSQL installation required. Just Docker!

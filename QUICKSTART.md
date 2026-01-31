# Investment Portfolio Tracker - Quick Start

## 🚀 Get Started in 2 Minutes

### Step 1: Install Docker
- **macOS:** [Download Docker Desktop](https://docs.docker.com/desktop/install/mac-install/)
- **Windows:** [Download Docker Desktop](https://docs.docker.com/desktop/install/windows-install/)
- **Linux:** [Install Docker Engine](https://docs.docker.com/engine/install/)

### Step 2: Start the Application
```bash
./dev-start.sh
```

### Step 3: Open Your Browser
- **Application:** http://localhost:5173
- **API:** http://localhost:3000

That's it! 🎉

---

## What Just Happened?

The script automatically:
1. ✅ Built Docker images for frontend and backend
2. ✅ Started PostgreSQL database
3. ✅ Initialized database schema
4. ✅ Started Spring Boot backend (Java 17)
5. ✅ Started React frontend with hot reload

---

## Stop the Application

```bash
./dev-stop.sh
```

To remove all data (fresh start):
```bash
./dev-stop.sh --clean
```

---

## No Installation Required

You do NOT need to install:
- ❌ Java 17
- ❌ Maven
- ❌ Node.js / npm
- ❌ PostgreSQL

Everything runs inside Docker containers!

---

## Common Commands

```bash
# View logs
docker compose logs -f

# View backend logs only
docker compose logs -f backend

# Restart backend after code changes
docker compose restart backend

# Access database CLI
docker compose exec postgres psql -U postgres

# Check service health
curl http://localhost:3000/api/health
```

---

## Development Workflow

### Frontend Changes
1. Edit files in `frontend/src/`
2. Changes auto-reload in browser ✨

### Backend Changes
1. Edit files in `backend-java/src/`
2. Restart backend:
   ```bash
   docker compose restart backend
   ```

---

## Troubleshooting

### Port Already in Use
```bash
# Check what's using the port
lsof -i :3000   # Backend
lsof -i :5173   # Frontend
lsof -i :5432   # Database
```

### Services Not Starting
```bash
# Check Docker is running
docker info

# View detailed logs
docker compose logs

# Reset everything
./dev-stop.sh --clean
./dev-start.sh
```

### Need More Help?
See [DOCKER_SETUP.md](DOCKER_SETUP.md) for comprehensive documentation.

---

## File Structure

```
inv-tracker-ai-main/
├── dev-start.sh          ← Start everything
├── dev-stop.sh           ← Stop everything
├── docker-compose.yml    ← Service configuration
├── backend-java/         ← Java Spring Boot API
└── frontend/             ← React application
```

---

## Next Steps

1. ✅ Application is running
2. 📖 Read [DOCKER_SETUP.md](DOCKER_SETUP.md) for advanced usage
3. 🔒 Read security findings in previous analysis
4. 🎨 Explore the frontend refactoring plan

---

## Support

- **Full Documentation:** [DOCKER_SETUP.md](DOCKER_SETUP.md)
- **Security Analysis:** See chat history
- **Frontend Refactoring:** [FRONTEND_REFACTORING_PLAN.md](FRONTEND_REFACTORING_PLAN.md)

---

**Happy Coding! 🚀**

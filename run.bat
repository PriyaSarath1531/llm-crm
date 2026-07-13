@echo off
echo ===================================================
echo   AI-First CRM HCP Module Launcher
echo ===================================================
echo.
echo Launching FastAPI Backend on http://localhost:8000 ...
start "FastAPI Backend" cmd /k "cd backend && .\venv\Scripts\activate && uvicorn app.main:app --reload --port 8000"

echo Launching Vite React Frontend on http://localhost:5173 ...
start "Vite React Frontend" cmd /k "cd frontend && npm run dev"
echo.
echo Done! Both servers are starting up.
echo.
pause

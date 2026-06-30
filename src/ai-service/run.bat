@echo off
REM ============================================================
REM  Chay AI Service (giong "npm run dev" cua frontend)
REM  Cach dung:  trong thu muc ai-service, go:   run
REM  (hoac double-click file nay)
REM ============================================================

REM Chuyen ve thu muc chua file .bat (de chay duoc tu bat ky dau)
cd /d "%~dp0"

REM Ep UTF-8 cho tieng Viet hien dung trong console
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8

REM Kiem tra venv ton tai
if not exist "venv\Scripts\python.exe" (
  echo [LOI] Khong tim thay venv. Hay tao truoc:
  echo     py -3.12 -m venv venv
  echo     venv\Scripts\python -m pip install -r requirements.txt
  exit /b 1
)

echo Dang khoi dong AI Service... (load model ~10-30s)
venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000

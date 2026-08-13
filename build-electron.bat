@echo off
setlocal
pushd "%~dp0"

echo.
echo ========================================
echo   Oyama Client Connect - Windows Build
echo ========================================
echo.

where pnpm >nul 2>nul
if errorlevel 1 (
  echo ERROR: pnpm was not found in PATH.
  echo Install Node.js 20 or newer, then run: npm install -g pnpm@10.15.0
  goto :failed
)

echo [1/3] Installing locked dependencies...
call pnpm install --frozen-lockfile
if errorlevel 1 goto :failed

echo [2/3] Generating Prisma TypeScript client...
call pnpm prisma generate
if errorlevel 1 goto :failed

echo [3/3] Building Next.js, Electron, and the Windows installer...
call pnpm build:desktop
if errorlevel 1 goto :failed

echo.
echo BUILD COMPLETE
echo Installer output: %CD%\release
echo.
popd
endlocal
exit /b 0

:failed
echo.
echo BUILD FAILED. Review the error above.
echo.
popd
endlocal
exit /b 1

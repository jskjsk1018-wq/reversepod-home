@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title ReversePod ● 집 PC 고정 주소 터널 (Cloudflare · 포트 8777)
mode con: cols=98 lines=40

echo ==============================================================================
echo   리버스팟 원클릭 터널  ·  Cloudflare  (v0.4.8)
echo   AI Reverse / ReversePod
echo ------------------------------------------------------------------------------
echo   핑기(pinggy)는 1시간마다 주소가 바뀝니다.
echo   Cloudflare 는 이 창을 켜 둔 동안 주소가 그대로라서,
echo   AI 가 접속 주소를 다시 붙여 넣지 않아도 됩니다.
echo.
echo   주소가 맞으면 그냥 Enter 를 누르면 됩니다.
echo ==============================================================================
echo.

set "PORT=8777"
set "DEFAULT_HOST=192.168.219.102:%PORT%"

echo [1/4] 공기계(리버스팟 앱이 켜진 폰) 주소를 확인합니다.
echo       그냥 Enter 를 누르면 저장된 주소 %DEFAULT_HOST% 로 진행합니다.
echo.
set "TARGET="
set /p TARGET=   공기계 주소 [Enter = %DEFAULT_HOST%]: 
if "%TARGET%"=="" set "TARGET=%DEFAULT_HOST%"

rem --- "192.168.0.12" 처럼 포트 없이 넣어도 :8777 을 붙여 준다 ---
echo %TARGET%| findstr ":" >nul
if errorlevel 1 set "TARGET=%TARGET%:%PORT%"

echo %TARGET%| findstr /r /c:"^[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*:[0-9][0-9]*$" >nul
if errorlevel 1 (
  echo.
  echo   [!] IP 주소 형식이 아닙니다.
  echo       공기계에서 설정 ^> Wi-Fi ^> 연결된 네트워크 ^> IP 주소 를 확인하세요.
  echo       예) 192.168.0.12
  goto end
)

echo.
echo [2/4] 공기계 %TARGET% 에 연결되는지 확인합니다...
for /f "tokens=1 delims=:" %%a in ("%TARGET%") do set "HOSTONLY=%%a"
ping -n 1 -w 1200 %HOSTONLY% >nul
if errorlevel 1 (
  echo   [!] 핑 응답이 없습니다. 그래도 계속 진행합니다.
  echo       - 리버스팟 앱에서 [서버 시작] 을 눌렀는지 확인하세요.
  echo       - PC 와 공기계가 같은 와이파이인지 확인하세요.
) else (
  echo   [OK] 공기계가 응답합니다.
)

echo.
echo [3/4] cloudflared 를 찾습니다...
set "CF=cloudflared"
where cloudflared >nul 2>nul
if not errorlevel 1 goto cffound
if exist "%~dp0cloudflared.exe" (
  set "CF=%~dp0cloudflared.exe"
  goto cffound
)
if exist "cloudflared.exe" (
  set "CF=cloudflared.exe"
  goto cffound
)

echo   아직 설치되어 있지 않습니다.
echo.
echo   지금 한 번만 내려받습니다  -  약 40MB, Cloudflare 공식 GitHub.
echo   이 .bat 파일 옆에 cloudflared.exe 로 저장되며, PC 전체에 설치하지 않습니다.
echo   지워도 PC 에 아무 영향이 없습니다.
echo.
where curl >nul 2>nul
if not errorlevel 1 (
  curl -L --fail --output "%~dp0cloudflared.exe" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile '%~dp0cloudflared.exe'"
)
if exist "%~dp0cloudflared.exe" (
  set "CF=%~dp0cloudflared.exe"
  echo   [OK] 내려받았습니다.
  goto cffound
)

echo.
echo   [X] 자동 다운로드가 막혔습니다. 둘 중 하나를 하시고 이 파일을 다시 실행하세요.
echo.
echo     1^) PowerShell 을 열고 아래 한 줄을 붙여 넣기:
echo        winget install --id Cloudflare.cloudflared
echo.
echo     2^) 또는 아래 주소에서 직접 받아서
echo        https://github.com/cloudflare/cloudflared/releases/latest
echo        cloudflared.exe 를 이 .bat 파일 옆에 두기
goto end

:cffound
echo   [OK] 사용: %CF%

echo.
echo [4/4] http://%TARGET% 로 터널을 엽니다 ...
echo ------------------------------------------------------------------------------
echo   몇 초 뒤 아래처럼 주소가 하나 나옵니다.
echo       https://무작위-이름.trycloudflare.com
echo.
echo   그 https 주소를 복사해서 리버스팟 앱의 [터널 주소] 칸에 넣고
echo   [저장] 을 누르면 끝입니다.
echo.
echo   이 창을 닫으면 터널이 꺼집니다. 켜 둔 동안은 주소가 그대로입니다.
echo ------------------------------------------------------------------------------
echo.
"%CF%" tunnel --no-autoupdate --url http://%TARGET%
echo.
echo ------------------------------------------------------------------------------
echo   터널이 종료되었습니다. 저절로 꺼졌다면 이 파일을 다시 실행하세요.
echo.

:end
echo.
pause
exit /b 0

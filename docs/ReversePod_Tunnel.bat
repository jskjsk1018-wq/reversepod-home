@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title ReversePod Tunnel  -  pinggy (port 8777)
mode con: cols=96 lines=34

echo ==============================================================================
echo   ReversePod 원클릭 터널  (pinggy)
echo   AI Reverse / ReversePod  -  v0.2.0
echo ------------------------------------------------------------------------------
echo   이 파일을 더블클릭하고 "공기계 IP"만 입력하면,
echo   밖에서도 접속할 수 있는 https 주소를 만들어 줍니다.
echo ==============================================================================
echo.

set "PORT=8777"
if not "%~1"=="" set "PORT=%~1"

echo [1/3] 공기계의 리버스팟 앱에서 [서버 시작]을 눌러 두십시오.
echo       (같은 와이파이에 PC와 공기계가 함께 있어야 합니다)
echo.

set "PHONE_IP="
set /p PHONE_IP= 공기계 IP 주소 (예: 192.168.0.12): 
if "%PHONE_IP%"=="" goto noip

rem --- 아주 느슨한 형식 검사 (숫자와 점만) ---
echo %PHONE_IP%| findstr /r /c:"^[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*$" >nul
if errorlevel 1 (
  echo.
  echo  [!] IP 형식이 아닙니다. 공기계의 설정 ^> Wi-Fi ^> 연결된 네트워크 에서
  echo      'IP 주소'를 확인해 다시 입력하십시오. ^(예: 192.168.0.12^)
  goto end
)

echo.
echo [2/3] 공기계(%PHONE_IP%:%PORT%)에 연결되는지 확인합니다...
ping -n 1 -w 1200 %PHONE_IP% >nul
if errorlevel 1 (
  echo  [!] 핑 응답이 없습니다. 그래도 계속 진행합니다.
  echo      - 리버스팟 앱의 [서버 시작]을 눌렀는지 확인하십시오.
  echo      - 공기계와 PC가 같은 와이파이인지 확인하십시오.
) else (
  echo  [OK] 공기계가 응답합니다.
)

echo.
where ssh >nul 2>nul
if errorlevel 1 goto nossh

echo [3/3] pinggy 터널을 시작합니다. 창을 닫으면 터널이 꺼집니다.
echo       - 처음 한 번은 핑거프린트 확인 문구가 나옵니다. 그대로 엔터를 누르십시오.
echo       - 아래에 나오는 https://...pinggy.link 주소를 복사해
echo         리버스팟 앱의 [터널 주소] 칸에 넣으면 끝입니다.
echo.
echo ------------------------------------------------------------------------------
ssh -o StrictHostKeyChecking=accept-new -p 443 -R0:%PHONE_IP%:%PORT% a.pinggy.io
echo ------------------------------------------------------------------------------
echo.
echo 터널이 종료되었습니다. (창을 닫아도 됩니다)

:end
echo.
pause
exit /b 0

:noip
echo.
echo  [!] IP를 입력하지 않았습니다. 다시 실행해 주십시오.
goto end

:nossh
echo.
echo  [X] Windows 에 OpenSSH 클라이언트가 없습니다.
echo.
echo  설치 방법 (Windows 10/11, 1분):
echo    1) 설정 ^> 앱 ^> 선택적 기능 ^> 기능 추가
echo    2) "OpenSSH 클라이언트" 를 찾아 [설치]
echo    3) 이 파일(.bat)을 다시 실행
echo.
echo  명령으로 한 번에 설치하려면 (PowerShell 관리자):
echo    Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0
echo.
echo  참고: Wi-Fi가 아니라 USB 테더링이라면 휴대폰 IP가 달라집니다.
pause
exit /b 1

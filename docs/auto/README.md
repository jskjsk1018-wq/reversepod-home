# 리버스팟 PC 자동화 팩 (1슬롯 · 2026-12-17)

PC1(고성능·제작/핫딜)과 PC2(스토어·트렌드)를 **매번 손으로 더듬지 않고 한 줄로** 돌리기 위한 묶음입니다.
성국님 지시("녹화기능켜서 앞으로는 더 빠르게")에 맞춰, 반복 동작을 **매크로 레시피 + 원클릭 스크립트**로 고정했습니다.

## 0. 지금 바로 쓰는 것 (내 작업공간에서)

```bash
cd work/reversepod-auto
python3 recipes/store_check.py --pc pc2      # PC2 셀러센터 점검 (열기→창캡처→로그인 판정)
python3 pc_driver.py pc1 windows             # PC1 창 목록
python3 pc_driver.py pc2 shot --window 1245782 --out /tmp/w.png   # 가려진 창도 캡처
GEMINI_API_KEY="$GEMINI_API_KEY" python3 autocollect.py --mode trend --out /tmp/trend.md
```

- `pc_driver.py` — 리버스팟 PC API 공용 드라이버(health/status/selftest/windows/tabs/open/shot)
- `recipes/store_check.py` — 스토어 점검 원클릭(조회만, 상태변경 클릭 없음)
- `recipes/macros.json` — 손으로 하던 동작 순서를 기록해 둔 매크로 정의(다음 실행 때 그대로 재생)
- `autocollect.py` — 핫딜/트렌드 수집 + 무료 Gemini 요약 (표준 라이브러리만, pip 불필요)
- `pc1/`, `pc2/` — 각 PC에 복사해 두는 원클릭 번들(zip은 `dist/`)

## 1. PC별 역할

| | PC1 (BOOK-99PL5UH4BG, 875081, Windows 11) | PC2 (DESKTOP-19MMKGC, 811365, Windows 11) |
|---|---|---|
| 리버스팟 | v1.0.0, 접속 정상 | v1.0.1, 접속 정상 |
| 화면 캡처 | `powershell` 백엔드만(Pillow 없음) → **창 단위 캡처 불가**, 전체화면만 | `mss`/`imagegrab` → **창 단위(PrintWindow) 캡처 정상** |
| 입력/클립보드 | win32-sendinput / powershell 한글 왕복 PASS | pyautogui / win32·pyperclip·powershell |
| 백그라운드 브라우저 | **Edge**(크롬 미설치) · CDP 9229 · 탭 열기 정상 | **Chrome** · CDP 9229 · 탭 열기 정상 |
| 전원 조회 | FAIL(`GetSystemPowerStatus` user32 버그, v1.0.1에서 수정됨) | 정상(AC, 배터리 96%) |
| 명령 실행(`/exec`)·파일 쓰기(`/fs`) | **v1.0.2 에서 생김** (앱 교체 필요) | **v1.0.2 에서 생김** (앱 교체 필요) |

## 2. 지금 막혀 있는 것과 뚫는 방법

1. **사양·파이썬·FFmpeg·Ollama 확인, `C:\ReversePod-Auto\` 생성, 스크립트 즉시 테스트** → 리버스팟 PC API에 실행/파일 엔드포인트가 없어 불가.
   - 우회 1(가장 빠름): `pc1/run_diagnose.bat` 더블클릭 1회 → 결과가 ntfy(`reversepod-pc-jsk`)로 올라옴 → 내가 읽음.
   - 근본: v1.0.2 완료 — `/exec` + `/fs` + `/chrome_bg text` (스펙·결과: `docs/reversepod_v102_spec.md`).
     내려받기: <https://jskjsk1018-wq.github.io/reversepod-home/pc/ReversePod-PC-v1.0.2.zip>
2. **PC2 셀러센터** → 백그라운드 크롬이 **별도 프로필**이라 네이버 세션이 없음(로그아웃 랜딩 확인). 성국님이 그 창에서 네이버 로그인 1회 하면 이후 유지됨.
3. **커머스 API** → 인증 정보가 만료되어 토큰 발급이 안 됩니다. 키를 다시 연결하면 됩니다.
4. **PC1 창 단위 캡처** → Pillow 설치되면 해결(설치 경로는 `/exec` 또는 성국님이 `pip install pillow` 한 줄).

## 3. 무료 AI 연동 (실측)

| 제공자 | 상태 | 확인 내용 |
|---|---|---|
| Gemini (`GEMINI_API_KEY`) | **사용 가능** | `gemini-2.5-flash`·`2.0-flash`는 단종(404). **`gemini-3.5-flash-lite`** 0.7초 응답, `gemini-flash-lite-latest` 폴백 |
| Groq (`GROQ_API_KEY`) | **사용 가능** | `/openai/v1/models` 200 |
| OpenRouter (`OPENROUTER_API_KEY`) | **사용 가능** | 키 유효, 한도 100 중 사용 0 |
| YouTube Data API | **사용 가능** | 기존 OAuth 리프레시 토큰으로 `mostPopular(KR)` 실호출 성공 |
| Claude / ChatGPT **웹 로그인** | API 아님 | 웹 세션은 API로 못 씀. 공식 API는 종량제(유료) |
| GitHub Models | 확인 필요 | GitHub 토큰으로 무료 한도 사용 가능(모델별 제한) |

> 0원 원칙: 핫딜·트렌드 수집은 **구글 트렌드 KR RSS(키 불필요) + 유튜브 인기 급상승(기존 OAuth)**, 요약은 **Gemini 3.5 flash-lite 무료 티어**로 돌립니다.

## 4. 수집 소스 실측 (2026-12-17)

| 소스 | 결과 |
|---|---|
| `trends.google.co.kr/trending/rss?geo=KR` | 200, 10건 파싱 OK |
| YouTube `videos?chart=mostPopular&regionCode=KR` | 200, OAuth로 6건 OK |
| `ohou.se/store` | 이 작업환경(데이터센터 IP)에서 **403** → 집 PC(주거 IP)에서는 대개 통과. 스크립트는 실패해도 나머지로 계속 |
| `search.shopping.naver.com/best/100` | 점검 페이지로 리다이렉트(차단) → API/제휴 키 없이는 불안정 |

## 5. 매크로(녹화 대체) 운영 규칙

- 리버스팟 PC 앱에는 화면 녹화 기능이 없습니다. 대신 **API 호출 순서를 `recipes/macros.json`에 기록**해 두고 `pc_driver.py`로 재생합니다. 새 작업은 한 번 손으로 성공시킨 뒤 그 순서를 macros.json에 추가하면 다음부터 1줄입니다.
- 원칙: **조회는 백그라운드 크롬 + 창 캡처**(마우스·전경창 안 건드림). 클릭·입력이 꼭 필요할 때만 `/click`,`/paste`를 쓰고, 상태를 바꾸는 클릭(발주확인·취소·수정·결제)은 절대 자동화하지 않습니다.

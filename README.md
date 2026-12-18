# Viva Magenta Live

PowerPoint 슬라이드 안에 띄우는 인터랙티브 HTML 슬라이드입니다.
슬라이드 한 장이 웹 페이지 한 개입니다. 모든 페이지는 1920×1080 기준으로 디자인되어, 슬라이드 위 웹 영역 크기에 맞춰 늘어나고 줄어듭니다.
웹 화면은 유료 추가 기능 대신 이 저장소의 무료 추가 기능으로 띄웁니다.

> **내 발표에도 쓰고 싶다면 → [Live Slide 키트](docs/kit/)**
> 아무 PPTX에 웹 페이지를 넣는 범용 도구·템플릿·가이드를 모았습니다. 무료이고 Windows·Mac 어디서나 됩니다.
> AI 에이전트용 지침([SKILL.md](docs/kit/SKILL.md))도 들어 있습니다.

## 슬라이드

| 경로 | 내용 |
|---|---|
| `slides/00-check/` | 웹 화면 진단: 다시 불러오는지, 클리커 키, 초당 프레임 |
| `slides/01-cover/` | 표지: 물리엔진 라즈베리, 마우스로 밀기, 클릭하면 쏟아짐 |
| `slides/02-raspberry/` | Noir 오프닝: 해독되는 제목, 마우스·클릭에 반응하는 바코드 이퀄라이저 |
| `slides/03-ascii/` | 실시간 아스키 3D 라즈베리: 드래그 회전, 클릭 폭발 |
| `slides/04-contents/` | 목차: 호버 스윕, 번호 뒤집기, 튀어 오르는 라즈베리 접시 |
| `slides/05-part1/` | Part 1 간지: 패널 와이프, 마우스를 따라 물결치는 정물 |
| `slides/06-process/` | 동작 원리: 클릭마다 카드가 뒤집히고 결과 상자에 액체가 차오름 |
| `slides/07-growth/` | 세 단계: 세포처럼 분열하는 원(gooey 필터) |
| `slides/08-compare/` | 방식 비교: 클릭하면 표가 막대 차트로 변신 |
| `slides/09-timeline/` | 다섯 단계: 곡선을 따라 이동하는 빛나는 점, 원 클릭으로 이동 |
| `slides/10-venn/` | 벤다이어그램: 원을 끌어 겹치기, 놓으면 탄성 |
| `slides/11-impact/` | Noir 임팩트: 키네틱 타이포, 클릭하면 문장 전환 |
| `slides/12-finale/` | 마무리: Classic ⇄ Noir 분할 슬라이더, 클릭하면 라즈베리 피날레 |

## PowerPoint에서 보기

`deck/Viva-Magenta-Live.pptx`의 모든 장에는 이 덱 전용 추가 기능(`docs/addin`)이 들어 있습니다. Windows에서는 한 번만 설치하고 PowerPoint를 다시 여세요.
설치는 현재 사용자 레지스트리에 등록하는 방식이라 관리자 권한이 필요 없습니다.

```
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v 80d14b61-48f3-4b61-9733-09ddaca36feb /t REG_SZ /d "<이 저장소>\docs\addin\manifest.xml" /f
```

추가 기능이 없는 PC에서는 같은 자리에 각 장의 정지 화면이 보입니다.
다른 사람에게 줄 때는 `python scripts/share-zip.py`로 만든 `deck/Viva-Magenta-Live-share.zip`을 보냅니다.
이 zip에는 PPTX, 더블클릭 설치 파일(Windows `install-windows.cmd`, Mac `install-mac.command`), 한글 안내문(`README.txt`)이 들어 있습니다.
웹 화면을 클릭한 뒤에도 클리커·방향키는 다음/이전 장으로 넘어갑니다. Esc는 웹 화면 밖을 한 번 클릭한 뒤 누르세요.

## 로컬에서 보기

```
npm install
npm run vendor   # 라이브러리·폰트를 docs/로 복사
npm run serve    # http://localhost:5173
```

URL 옵션: `?still` 인트로 없이 완성 화면(캡처용), `?nocursor` 기본 마우스 커서 사용.

## PPTX 만들기

```
npm run serve     # 다른 창에서 켜 두기
npm run capture   # Edge 헤드리스로 12장 완성 화면을 deck/captures/에 캡처
npm run pptx      # deck/Viva-Magenta-Live.pptx 생성
```

슬라이드마다 그 장의 완성 화면이 전체 크기 그림으로 깔리고, 발표자 노트에 라이브 주소·조작법·멘트가 들어갑니다.
추가 기능이 없거나 막힌 PC에서는 이 정지 화면으로 발표할 수 있습니다.
슬라이드 순서와 노트 문구는 `scripts/slides.mjs`에서 고칩니다.

## 구조

- `docs/` — GitHub Pages로 배포되는 사이트 전체 (빌드 과정 없음)
  - `shared/` 공통 테마·화면 맞춤·효과·절차적 라즈베리
  - `vendor/` GSAP, Matter.js / `fonts/` Pretendard, Space Grotesk, JetBrains Mono (모두 OFL)
  - `addin/` 이 덱 전용 콘텐츠 추가 기능 / `kit/` 누구나 쓰는 범용 Live Slide 키트
- `scripts/` 라이브러리 복사, 로컬 서버, 캡처, PPTX 생성

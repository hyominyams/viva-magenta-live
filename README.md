# Viva Magenta Live

PowerPoint의 **Web Viewer** 추가 기능으로 슬라이드 안에 띄우는 인터랙티브 HTML 슬라이드입니다.
슬라이드 한 장이 웹 페이지 한 개이고, 모든 페이지는 1920×1080 기준으로 디자인되어 Web Viewer 영역 크기에 맞춰 늘어나고 줄어듭니다.

## 슬라이드

| 경로 | 내용 |
|---|---|
| `slides/00-check/` | Web Viewer 진단: 다시 불러오는지, 클리커 키, 초당 프레임 |
| `slides/01-cover/` | 표지: 물리엔진 라즈베리, 마우스로 밀기, 클릭하면 쏟아짐 |
| `slides/03-ascii/` | 실시간 아스키 3D 라즈베리: 드래그 회전, 클릭 폭발 |
| `slides/11-impact/` | Noir 임팩트: 키네틱 타이포, 클릭하면 문장 전환 |

## PowerPoint에 넣기

1. **삽입 → 추가 기능 가져오기**에서 `Web Viewer`를 검색해 추가합니다.
2. 슬라이드 주소(`https://…/slides/01-cover/`)를 입력하고, 영역을 슬라이드 전체 크기로 맞춥니다.
3. 슬라이드쇼에서 확인합니다. 웹 영역을 클릭한 뒤 클리커가 안 먹으면 영역 밖을 한 번 클릭하세요.

## 로컬에서 보기

```
npm install
npm run vendor   # 라이브러리·폰트를 docs/로 복사
npm run serve    # http://localhost:5173
```

URL 옵션: `?still` 인트로 없이 완성 화면(캡처용), `?nocursor` 기본 마우스 커서 사용.

## 구조

- `docs/` — GitHub Pages로 배포되는 사이트 전체 (빌드 과정 없음)
  - `shared/` 공통 테마·화면 맞춤·효과·절차적 라즈베리
  - `vendor/` GSAP, Matter.js / `fonts/` Pretendard, Space Grotesk, JetBrains Mono (모두 OFL)
- `scripts/` 라이브러리 복사, 로컬 서버

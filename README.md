# 잿불의 주사위 · Farkle

중세 선술집을 배경으로 특수 주사위와 징표를 수집하고 가상의 동전을 걸어 대결하는 오리지널 파클 게임.

## 현재 버전: v0.1.0

ChatGPT Sites에 배포했던 최초 프로토타입의 게임 파일을 그대로 가져왔다. 플레이어 대 AI, 특수 주사위 6종, 징표 3종, 로컬 인벤토리, 3D 주사위 및 효과음이 구현되어 있다. 실제 화폐 결제나 환전은 없다.

## VS Code 로컬 실행

Node.js 20 이상과 Git이 필요하다. 외부 npm 의존성은 없다.

```cmd
git clone https://github.com/tjghxo-ui/Farkle.git
cd Farkle
code .
npm run dev
```

브라우저에서 http://127.0.0.1:5173/ 을 열면 된다. 종료는 Ctrl+C.

```cmd
npm test
```

v0.1의 점수 계산, 가능한 조합 및 가중치 기반 주사위 추첨을 테스트한다.

## 파일 구조

- `dist/index.html`: 게임 화면
- `dist/style.css`: 디자인 및 3D 연출
- `dist/game.js`: 게임 규칙, AI, 인벤토리 및 화면 제어
- `scripts/dev.mjs`: 로컬 정적 개발 서버
- `tests/scoring.test.cjs`: 초기 회귀 테스트

현재 `dist/` 자체가 정적 웹 소스이며 별도 빌드 과정은 없다.

## 개발 방식

- `main`: 안정적으로 실행되는 기준 버전
- 다음 작업은 개발 브랜치에서 진행하고 테스트 후 병합
- 다음 단계: 동일 턴/연장전, 가변 목표 점수, 내기 유형 및 소유권 관리

기존 ChatGPT Sites 배포는 그대로 유지되며 GitHub 저장소와 자동으로 배포 동기화되지는 않는다.

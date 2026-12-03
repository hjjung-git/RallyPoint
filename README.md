<div align="center">

# RallyPoint

**목표를 적으면 AI 팀이 나눠서 만들고, 사람은 확인만 합니다.**

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js%2022-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![Claude](https://img.shields.io/badge/Claude%20API-D97757?style=flat-square&logo=anthropic&logoColor=white)
![Tests](https://img.shields.io/badge/tests-307%20passing-2ea44f?style=flat-square)

<img src="docs/images/banner.png" alt="RallyPoint" width="860">

</div>

<br>

## 📌 한눈에

| 항목 | 내용 |
| :--- | :--- |
| **무엇** | 여러 AI 유닛이 역할을 나눠 프로젝트를 만드는 오케스트레이션 도구 |
| **핵심** | 판단은 모델, **규칙 집행은 코드**. 모델이 규칙을 어기려 해도 코드가 거부 |
| **보기** | 누가 무엇을 하는지 브라우저 노드 그래프로 실시간 표시 |
| **검증** | API 호출 없는 자동 테스트 307개 |

<br>

## 🎬 실제 실행 결과

샘플 시나리오 「미니 칸반 보드(웹)」를 실제 Claude API로 돌린 결과입니다. 목표 글 하나로 시작했습니다.

![실제 실행 결과: 그래프 보기](docs/images/graph-kanban.png)

| 반복 | 카드 | 최종 테스트 | 모델 호출 | 토큰 (입력 / 출력) |
| :---: | :---: | :---: | :---: | :---: |
| 3번 | 6 / 6 완료 | ✅ 26 / 26 | 13회 | 87,048 / 30,001 |

### AI 팀이 만든 웹 앱

사람이 고치지 않은 그대로 [examples/kanban-web](examples/kanban-web)에 있습니다. `node server.js` → http://localhost:3000

| 넓은 화면 | 휴대폰 |
| :---: | :---: |
| <img src="docs/images/kanban-desktop.png" width="560"> | <img src="docs/images/kanban-mobile.png" width="200"> |
| 카드 추가 · 열 이동 · 삭제 | 새로고침해도 유지 (JSON 파일 저장) |

<details>
<summary><b>첫 번째 예시: 할 일 관리 CLI (펼치기)</b></summary>

<br>

![할 일 관리 CLI 실행 결과](docs/images/graph-real.png)

| 반복 | 카드 | 최종 테스트 | 모델 호출 | 토큰 (입력 / 출력) |
| :---: | :---: | :---: | :---: | :---: |
| 3번 | 8 / 8 완료 | ✅ 7 / 7 | 17회 | 45,875 / 15,857 |

결과물: [examples/todo-cli](examples/todo-cli)

```
$ node src/cli.ts add 우유 사기
Added #1: 우유 사기
$ node src/cli.ts done 1
Done #1: 우유 사기
$ node --test test/todo.test.js
# pass 7
```

</details>

<br>

## ⚙️ 어떻게 동작하나

```mermaid
flowchart LR
    S[📝 시나리오<br/>목표 · 제약 · 완료 기준] --> P[Planner<br/>영역 · 유닛 · 카드 계획]
    P --> H1{👤 계획 승인}
    H1 --> B[Builder<br/>카드 작업]
    B --> G[회귀 게이트<br/>node --test]
    G -->|실패| B
    G --> R[Reviewer<br/>완료 기준 검토]
    R -->|반려| B
    R --> H2{👤 결과 확인}
    H2 -->|수정 요청 · 다음 반복| P
    H2 --> E[📊 보고 + 회고]
```

| 모델이 판단 | 코드가 강제 |
| :--- | :--- |
| 무엇을 만들지, 어떻게 나눌지 | 카드 선행 관계 · 동시 실행 한도 |
| 파일을 어떻게 바꿀지 | 유닛별 쓰기 범위 · 파일 버전 충돌 |
| 결과가 기준을 채우는지 | 막힌 카드가 생기면 일시정지 |

<br>

## 🆚 다른 도구와 무엇이 다른가

"더 잘 만드는 AI"가 아니라 **"사람이 통제하고 확인할 수 있는가"** 에 집중합니다.

| 관점 | 프롬프트에만 의존 | RallyPoint |
| :--- | :--- | :--- |
| 규칙 | 모델이 지키길 기대 | 코드가 강제, 어기면 거부 |
| 보이는 정도 | 터미널 로그 | 노드 그래프 + 칸반 실시간 |
| 사람의 개입 | 끝난 뒤 확인 | 계획 승인 · 막힘 처리 · 반복마다 결과 승인 |
| 품질 | 모델 자기 검토 | 테스트 → 다른 유닛 검토 → 전체 테스트 |
| 비용 | 끝나고 확인 | 예상 호출 수 + 누적 토큰 표시 |

<br>

## 🖥️ 대시보드

![보드 보기](docs/images/board.png)

| 화면 | 내용 |
| :--- | :--- |
| **그래프** | 영역 = 가로 띠, 유닛 = 원, 카드 = 선행 순서. 작업 청록 · 검토 보라 · 충돌 빨강 |
| **보드** | 영역 × 상태 칸반 |
| **내 차례** | 계획 승인 · 질문 답변 · 다시 시도/멈춤 · 결과 확인을 한곳에서 |

> 대시보드는 127.0.0.1에서만 열립니다. 인증이 없으니 바깥에 열지 마세요.

<br>

## ▶️ 시작하기

준비물: Node.js 22+ · Anthropic API 키

```bash
npm install
cp .env.example .env        # ANTHROPIC_API_KEY, ANTHROPIC_MODEL
npm run build && npm test
```

| 하고 싶은 것 | 명령 |
| :--- | :--- |
| 키 없이 화면만 보기 | `npm run demo` → http://127.0.0.1:3001 |
| 실제로 돌리기 (빈 폴더) | `npm run rally -- scenarios/sample-kanban-web.md ~/Desktop/kanban-out --dashboard` |

<details>
<summary><b>옵션 (펼치기)</b></summary>

<br>

| 옵션 | 설명 |
| :--- | :--- |
| `--dashboard` | 브라우저 대시보드, 질문·승인도 브라우저에서 |
| `--port=3001` | 대시보드 포트 |
| `--iterations=N` | 반복 상한(기본 1). 반복마다 Planner가 새 카드 제안 |
| `--confirm-result` | 반복마다 결과를 보고 승인 · 수정 요청 · 끝내기 |
| `--no-tests` | 회귀 게이트 끄기 (켜면 생성 코드가 이 컴퓨터에서 실행됨) |
| `--no-retro` | 회고 생략 (호출 1회 절약) |

</details>

<details>
<summary><b>시나리오 쓰기 (펼치기)</b></summary>

<br>

Markdown 파일 하나. 예시: `scenarios/sample-kanban-web.md`, `scenarios/sample-todo-cli.md`, `scenarios/sample-todo-tags.md`

```
# 제목
## 목표        (필수) 무엇을 만들지
## 제약        (선택) 지켜야 할 것
## 완료 기준   (선택) 끝났다고 볼 조건
```

</details>

<br>

## 🗂️ 구조

| 폴더 | 내용 |
| :--- | :--- |
| `packages/shared` | 유닛 · 카드 · 계획 · 이벤트 공용 타입 |
| `packages/server` | 보드 규칙 · 오케스트레이터 · Planner · 대시보드 서버 · CLI |
| `packages/ui` | 대시보드 화면 (의존성 없는 TypeScript + SVG) |
| `examples/` | RallyPoint가 실제로 만든 결과물 |
| `claude/decisions.md` | 설계 결정 기록 |

<br>

## ⚠️ 알려진 한계

| 한계 | 대응 |
| :--- | :--- |
| 자동 테스트는 JavaScript 파일만 | 언어별 실행기 검토 |
| 생성 코드가 샌드박스 없이 실행 | `--no-tests`로 끄기, 샌드박스 검토 |
| 한 번에 세션 하나 | 다중 세션은 이후 |
| 다음 반복은 카드만 추가 (영역·유닛 고정) | — |
| Windows 미확인 (macOS 개발) | — |

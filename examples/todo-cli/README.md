# todo-cli

터미널에서 쓰는 작은 할 일 관리 프로그램입니다. TypeScript로 작성했고 외부 라이브러리 없이 Node.js 기본 기능만 사용합니다. 데이터는 JSON 파일 하나에 저장됩니다.

## 실행 방법

`.ts` 파일을 직접 실행할 수 있는 Node.js 버전이 필요합니다. 프로젝트 루트에서 다음과 같이 실행합니다.

```
node src/cli.ts <명령> [인자]
```

`npm start -- <명령> [인자]`로도 실행할 수 있습니다.

지원하는 명령: `add`, `list`, `done`

## 사용 예

### add - 할 일 추가

```
$ node src/cli.ts add 우유 사기
Added #1: 우유 사기
$ node src/cli.ts add 보고서 쓰기
Added #2: 보고서 쓰기
```

제목이 비어 있으면 오류 메시지를 출력하고 종료 코드 1로 끝납니다.

### list - 목록 보기

```
$ node src/cli.ts list
[ ] 1 우유 사기
[ ] 2 보고서 쓰기
```

완료된 항목은 `[x]`로 표시됩니다. 할 일이 하나도 없으면 다음과 같이 출력합니다.

```
No todos yet. Add one with: add <title>
```

### done - 완료 처리

```
$ node src/cli.ts done 1
Done #1: 우유 사기
$ node src/cli.ts list
[x] 1 우유 사기
[ ] 2 보고서 쓰기
```

이미 완료된 항목이면 `Already done #1: 우유 사기`를 출력합니다. 숫자가 아닌 id이거나 없는 id이면 오류 메시지를 출력하고 종료 코드 1로 끝납니다.

## 데이터 저장

- 할 일은 현재 디렉터리의 `todos.json` 파일에 저장됩니다. 파일이 없으면 처음 저장할 때 만들어집니다.
- `TODO_FILE` 환경변수로 저장 파일 경로를 바꿀 수 있습니다.

```
$ TODO_FILE=/tmp/my-todos.json node src/cli.ts add 다른 목록
Added #1: 다른 목록
```

## 구조

- `src/cli.ts` - 명령 분기
- `src/commands/add.ts`, `list.ts`, `done.ts` - 명령별 구현
- `src/store.ts` - JSON 파일 읽기/쓰기 (세 명령이 공용으로 사용)
- `src/types.ts` - 공용 `Todo` 타입

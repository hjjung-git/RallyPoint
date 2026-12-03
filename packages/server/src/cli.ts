// 시나리오 파일로 RallyPoint를 실행한다.
// 실행: npm run rally -- scenarios/sample-todo-cli.md <빈 작업 폴더>
import { createInterface } from "node:readline/promises";
import { DashboardHub } from "./dashboard/hub.js";
import { DashboardInteraction } from "./dashboard/interaction.js";
import { startDashboardServer } from "./dashboard/server.js";
import { describeIteration } from "@rallypoint/shared";
import type { DashboardEvent, Plan } from "@rallypoint/shared";
import { createAnthropicClient } from "./runner/anthropic-client.js";
import { loadScenario } from "./scenario/scenario.js";
import { runProject } from "./session/session.js";
import { createNodeTestRunner } from "./verify/test-runner.js";
import type { Interaction, IssueAnswer, IssueInfo, PlanDecision, ResultDecision, ResultInfo } from "./session/session.js";

const args = process.argv.slice(2);
const useDashboard = args.includes("--dashboard");
const portArg = args.find((a) => a.startsWith("--port="));
const port = portArg ? Number(portArg.slice("--port=".length)) : undefined;
const iterationsArg = args.find((a) => a.startsWith("--iterations="));
const [scenarioPath, workDir] = args.filter((a) => !a.startsWith("--"));
const apiKey = process.env.ANTHROPIC_API_KEY;
const model = process.env.ANTHROPIC_MODEL;

if (!scenarioPath || !workDir) {
  console.error("사용법: npm run rally -- <시나리오 파일> <빈 작업 폴더> [--dashboard] [--port=3001] [--no-retro] [--iterations=1]");
  process.exit(1);
}
if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535)) {
  console.error("--port는 0~65535 사이의 정수여야 합니다.");
  process.exit(1);
}
if (iterationsArg !== undefined && !/^--iterations=[1-9]\d?$/.test(iterationsArg)) {
  console.error("--iterations는 1~99 사이의 정수여야 합니다.");
  process.exit(1);
}
if (!apiKey || !model) {
  console.error(".env에 ANTHROPIC_API_KEY와 ANTHROPIC_MODEL을 설정해야 합니다.");
  process.exit(1);
}

const loaded = await loadScenario(scenarioPath);
if (!loaded.ok) {
  console.error(`시나리오 오류: ${loaded.message}`);
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });

function printPlan(plan: Plan): void {
  console.log("\n===== 계획 =====");
  for (const area of plan.areas) {
    console.log(`영역 ${area.id}: ${area.goal}`);
  }
  console.log(`공유 경로: ${plan.sharedPaths.length > 0 ? plan.sharedPaths.join(", ") : "(없음)"}`);
  for (const unit of plan.units) {
    console.log(`유닛 ${unit.id} [${unit.kind}/${unit.permission}] 영역 ${unit.areaId ?? "-"}: ${unit.role}`);
  }
  for (const card of plan.cards) {
    const deps = card.dependsOn.length > 0 ? ` (선행: ${card.dependsOn.join(", ")})` : "";
    console.log(`카드 ${card.id} [${card.unitKind}/${card.areaId ?? "-"}] 반복 ${card.iteration}${deps}: ${card.title}`);
    console.log(`    완료 기준: ${card.doneCriteria}`);
  }
  console.log(`예상 모델 호출 수: 약 ${plan.estimatedCalls}회`);
}

const interaction: Interaction = {
  async answerQuestions(questions: string[]): Promise<string[]> {
    console.log("\nPlanner가 계획 전에 묻습니다.");
    const answers: string[] = [];
    for (const question of questions) {
      answers.push(await rl.question(`? ${question}\n> `));
    }
    return answers;
  },

  async reviewPlan(plan: Plan): Promise<PlanDecision> {
    printPlan(plan);
    const input = (
      await rl.question("\n승인하려면 y, 취소하려면 n, 수정하려면 수정할 내용을 입력하세요.\n> ")
    ).trim();
    const lower = input.toLowerCase();
    if (["y", "yes", "승인"].includes(lower)) return { action: "approve" };
    if (["n", "no", "취소"].includes(lower)) return { action: "cancel" };
    if (input === "") return { action: "cancel" };
    return { action: "revise", feedback: input };
  },

  async confirmResult(info: ResultInfo): Promise<ResultDecision> {
    console.log(`\n반복 ${info.iteration} 결과: 카드 ${info.cardsTotal}개 중 ${info.cardsDone}개 완료${info.final ? "" : " (이어서 할 카드가 남아 있습니다)"}`);
    if (info.verification) {
      console.log(`  전체 테스트 ${info.verification.passed ? "통과" : "실패"}: ${info.verification.summary}`);
    }
    console.log(`  만든 파일 ${info.files.length}개: ${info.files.slice(0, 15).join(", ")}${info.files.length > 15 ? " ..." : ""}`);
    const input = (await rl.question("승인하려면 y, 끝내려면 s, 수정하려면 수정할 내용을 입력하세요.\n> ")).trim();
    const lower = input.toLowerCase();
    if (input === "" || ["y", "yes", "승인"].includes(lower)) return { action: "approve" };
    if (["s", "stop", "끝내기"].includes(lower)) return { action: "stop" };
    return { action: "revise", feedback: input };
  },

  async resolveIssue(issue: IssueInfo): Promise<IssueAnswer> {
    console.log(`\n문제: 카드 ${issue.cardId} "${issue.title}" (${issue.kind})\n  ${issue.message}`);
    const input = (await rl.question("다시 시도하려면 r, 멈추려면 s\n> ")).trim().toLowerCase();
    if (input !== "r") return "stop";
    const note = (await rl.question("추가 안내가 있으면 입력하세요(없으면 엔터)\n> ")).trim();
    return note === "" ? "retry" : { decision: "retry", note };
  },
};

function printEvent(event: DashboardEvent): void {
  switch (event.type) {
    case "card_moved":
      console.log(`  카드 ${event.cardId}: ${event.from} → ${event.to}`);
      break;
    case "review_result":
      console.log(
        `  검토 ${event.cardId}: ${event.verdict === "approve" ? "승인" : "반려"} - ${event.summary}`,
      );
      for (const finding of event.findings) {
        console.log(`    · ${finding}`);
      }
      break;
    case "verification_result":
      console.log(
        `  테스트 ${event.cardId ?? "전체"}: ${event.status === "passed" ? "통과" : event.status === "failed" ? "실패" : "건너뜀"} - ${event.summary}`,
      );
      break;
    case "conflict_detected":
      console.log(`  충돌: ${event.path} (카드 ${event.cardIds.join(", ")})`);
      break;
    case "conflict_resolved":
      console.log(`  충돌 해소: ${event.path}`);
      break;
    case "paused":
      console.log(`  일시정지: ${event.reason}`);
      break;
    case "resumed":
      console.log("  재개");
      break;
    default:
      break;
  }
}

try {
  const client = createAnthropicClient({ apiKey, model });

  // --dashboard이면 질문과 승인을 터미널 대신 브라우저 화면에서 받는다.
  let hub: DashboardHub | null = null;
  if (useDashboard) {
    hub = new DashboardHub({ scenarioTitle: loaded.scenario.title });
    const server = await startDashboardServer(hub, { port });
    console.log(`대시보드: ${server.url} (브라우저에서 여세요)`);
  }

  const result = await runProject({
    scenario: loaded.scenario,
    client,
    workspaceDir: workDir,
    interaction: hub ? new DashboardInteraction(hub) : interaction,
    onEvent: (event) => {
      printEvent(event);
      hub?.onEvent(event);
    },
    observer: hub?.observer,
    retrospective: !args.includes("--no-retro"),
    confirmResult: args.includes("--confirm-result"),
    testRunner: args.includes("--no-tests") ? undefined : createNodeTestRunner(),
    maxIterations: iterationsArg ? Number(iterationsArg.slice("--iterations=".length)) : 1,
  });

  console.log(`\n결과: ${result.outcome}${result.message ? ` - ${result.message}` : ""}`);
  for (const iteration of result.report?.iterations ?? []) {
    console.log(describeIteration(iteration));
  }
  const retro = result.retrospective;
  if (retro) {
    console.log(`\n회고: ${retro.summary}`);
    for (const [title, items] of [["잘된 점", retro.wentWell], ["문제", retro.problems], ["다음에 할 일", retro.nextSteps]] as const) {
      for (const item of items) console.log(`  ${title}: ${item}`);
    }
  }
  if (result.retrospectiveError) {
    console.log(`\n회고를 쓰지 못했습니다: ${result.retrospectiveError}`);
  }
  if (result.verification) {
    console.log(`최종 테스트 ${result.verification.passed ? "통과" : "실패"}: ${result.verification.summary}`);
  }
  console.log(
    `모델 호출 ${result.totalCalls}회, 토큰 입력 ${result.usage.inputTokens} / 출력 ${result.usage.outputTokens}`,
  );
  process.exitCode = result.outcome === "finished" ? 0 : 1;
  if (hub) {
    console.log("대시보드는 계속 켜 둡니다. 끝내려면 Ctrl+C를 누르세요.");
    rl.close();
    await new Promise<void>(() => {});
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  rl.close();
}

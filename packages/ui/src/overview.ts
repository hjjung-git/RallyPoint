import type { DashboardSnapshot, Prompt } from "@rallypoint/shared";

// 처음 보는 사람도 지금 어디쯤인지 알 수 있게, 스냅샷을 네 단계(목표 → 계획 → 실행 → 결과)와
// 한 문장, 진행률로 줄인다. DOM 없이 테스트한다.

export type Step = "goal" | "plan" | "run" | "result";

export const STEPS: { id: Step; label: string; hint: string }[] = [
  { id: "goal", label: "목표", hint: "만들 것을 적는다" },
  { id: "plan", label: "계획", hint: "AI 팀 구성과 할 일을 확인한다" },
  { id: "run", label: "실행", hint: "유닛들이 나눠서 만들고 검토한다" },
  { id: "result", label: "결과", hint: "만든 파일과 테스트를 확인한다" },
];

export function stepOf(snapshot: DashboardSnapshot): Step {
  if (snapshot.result !== null) return "result";
  if (snapshot.prompt?.kind === "result_review") return "result";
  if (snapshot.cards.length > 0) return "run";
  if (snapshot.phase === "idle") return "goal";
  return "plan";
}

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

export function progressOf(snapshot: DashboardSnapshot): Progress {
  const total = snapshot.cards.length;
  const done = snapshot.cards.filter((card) => card.status === "done").length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

// "내 차례" 상자의 제목 — 사용자가 지금 무엇을 해야 하는지
export function turnTitle(prompt: Prompt | null): string {
  if (prompt === null) return "지금은 할 일이 없습니다";
  switch (prompt.kind) {
    case "questions":
      return "질문에 답해 주세요";
    case "plan_review":
      return "계획을 확인해 주세요";
    case "issue":
      return "막힌 작업이 있습니다";
    case "result_review":
      return "결과를 확인해 주세요";
  }
}

// 지금 상황을 한 문장으로
export function statusSentence(snapshot: DashboardSnapshot): string {
  if (snapshot.result !== null) return "끝났습니다. 오른쪽에서 결과와 회고를 확인하세요.";
  if (snapshot.prompt !== null) return `내 차례입니다 — ${turnTitle(snapshot.prompt)}.`;
  if (snapshot.paused) return `일시정지했습니다${snapshot.pauseReason ? `: ${snapshot.pauseReason}` : "."}`;
  if (snapshot.phase === "idle") return "시작을 기다리고 있습니다.";
  if (snapshot.cards.length === 0) return "Planner가 목표를 작은 작업(카드)으로 나누고 있습니다.";
  const working = snapshot.cards.filter((card) => card.status === "in_progress").length;
  const reviewing = snapshot.cards.filter((card) => card.status === "review").length;
  const blocked = snapshot.cards.filter((card) => card.status === "blocked").length;
  const parts: string[] = [];
  if (working > 0) parts.push(`카드 ${working}개 작업 중`);
  if (reviewing > 0) parts.push(`${reviewing}개 검토 중`);
  if (blocked > 0) parts.push(`${blocked}개 막힘`);
  return parts.length > 0 ? `AI 팀이 일하는 중입니다 — ${parts.join(", ")}.` : "다음 카드를 준비하고 있습니다.";
}

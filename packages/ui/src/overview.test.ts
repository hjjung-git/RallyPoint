import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Card, CardStatus, DashboardSnapshot, Prompt } from "@rallypoint/shared";
import { progressOf, statusSentence, stepOf, turnTitle } from "./overview.js";

function card(id: string, status: CardStatus = "todo"): Card {
  return {
    id, title: id, description: "", unitKind: "builder", areaId: null,
    scope: { read: [], write: [] }, dependsOn: [], doneCriteria: "", status,
    assignedUnitId: null, iteration: 1,
  };
}

function snapshot(partial: Partial<DashboardSnapshot>): DashboardSnapshot {
  return {
    phase: "idle", scenarioTitle: null, plan: null, cards: [], unitStatuses: {}, paused: false,
    pauseReason: null, usage: { totalCalls: 0, inputTokens: 0, outputTokens: 0 }, prompt: null,
    openIssues: [], activeReviews: [], result: null, log: [], ...partial,
  };
}

const resultReview: Prompt = {
  id: "p1", kind: "result_review", iteration: 1, final: true, cardsDone: 2, cardsTotal: 2, files: [], verification: null,
};

describe("stepOf", () => {
  it("follows goal → plan → run → result", () => {
    assert.equal(stepOf(snapshot({})), "goal");
    assert.equal(stepOf(snapshot({ phase: "planning" })), "plan");
    assert.equal(
      stepOf(snapshot({ phase: "waiting_for_user", prompt: { id: "p", kind: "questions", questions: ["?"] } })),
      "plan",
    );
    assert.equal(stepOf(snapshot({ phase: "running", cards: [card("a")] })), "run");
    assert.equal(stepOf(snapshot({ phase: "waiting_for_user", cards: [card("a", "done")], prompt: resultReview })), "result");
    assert.equal(
      stepOf(snapshot({
        phase: "ended",
        result: {
          outcome: "finished", message: null, totalCalls: 1, inputTokens: 1, outputTokens: 1,
          report: null, retrospective: null, retrospectiveError: null, verification: null,
        },
      })),
      "result",
    );
  });
});

describe("progressOf", () => {
  it("counts done cards", () => {
    assert.deepEqual(progressOf(snapshot({})), { done: 0, total: 0, percent: 0 });
    const cards = [card("a", "done"), card("b", "in_progress"), card("c", "done")];
    assert.deepEqual(progressOf(snapshot({ cards })), { done: 2, total: 3, percent: 67 });
  });
});

describe("statusSentence and turnTitle", () => {
  it("says what is happening in one sentence", () => {
    assert.equal(turnTitle(null), "지금은 할 일이 없습니다");
    assert.equal(turnTitle(resultReview), "결과를 확인해 주세요");
    assert.match(statusSentence(snapshot({ phase: "planning" })), /Planner/);
    const cards = [card("a", "in_progress"), card("b", "review"), card("c", "blocked")];
    assert.equal(
      statusSentence(snapshot({ phase: "running", cards })),
      "AI 팀이 일하는 중입니다 — 카드 1개 작업 중, 1개 검토 중, 1개 막힘.",
    );
    assert.equal(statusSentence(snapshot({ phase: "waiting_for_user", prompt: resultReview })), "내 차례입니다 — 결과를 확인해 주세요.");
    assert.equal(statusSentence(snapshot({ phase: "running", paused: true, pauseReason: "막힌 카드" })), "일시정지했습니다: 막힌 카드");
  });
});

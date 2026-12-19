import type {
  AttemptEvaluation,
  ChallengeGeneration,
  IntentCardContent,
  ProbesGeneration,
} from "../schemas";
import { getCoachingStyleById, getSkillById } from "../skills";

/**
 * Deterministic, Intent-Card-aware fallback outputs used ONLY when
 * DEMO_AI_MODE="true" is explicitly enabled (e.g., local review without
 * a GEMINI_API_KEY). Every output still passes the exact same Zod validator.
 */

export function demoGenerateIntentCard(brief: {
  skill: string;
  intentStatement: string;
  goodLooksLike: string;
  coachingStyle: string;
  dontDoList: string[];
}): IntentCardContent {
  const skillDef = getSkillById(brief.skill);
  const styleDef = getCoachingStyleById(brief.coachingStyle);

  const rubricsBySkill: Record<string, IntentCardContent["rubric"]> = {
    spotting_assumptions: [
      {
        key: "assumption_identification",
        name: "Assumption Identification",
        description: "Explicitly surfaces unstated premises driving the recommendation.",
        levels: {
          "1": "Treats conclusions as facts; names zero unstated assumptions.",
          "2": "Mentions one surface-level assumption without connecting it to the decision.",
          "3": "Identifies 2+ concrete assumptions that the recommendation depends on.",
          "4": "Separates critical load-bearing assumptions from minor ones and ties each to outcomes.",
        },
      },
      {
        key: "hidden_constraints",
        name: "Hidden Constraint Awareness",
        description: "Flags unmentioned limits around capacity, timeline, incentives, or dependencies.",
        levels: {
          "1": "Ignores operational, customer, or team constraints outside the prompt text.",
          "2": "Alludes vaguely to 'resources' or 'risk' without specifying who or what constrains the plan.",
          "3": "Names specific missing constraints that could block execution.",
          "4": "Explains how interacting constraints alter the viable option set.",
        },
      },
      {
        key: "risk_prioritization",
        name: "Risk Prioritization",
        description: "Ranks which assumption would cause the largest downside if wrong.",
        levels: {
          "1": "Lists concerns flatly with no sense of impact or likelihood.",
          "2": "Highlights a risk because it feels intuitive rather than consequential.",
          "3": "Prioritizes the riskiest assumption using a clear impact or reversibility lens.",
          "4": "Distinguishes reversible bets from one-way doors and prioritizes the decisive unknown.",
        },
      },
      {
        key: "verification_plan",
        name: "Verification Plan",
        description: "Proposes fast, low-cost checks to test key assumptions before full commitment.",
        levels: {
          "1": "Commits immediately or says 'do more research' with no testable step.",
          "2": "Suggests gathering feedback broadly without defining a falsifiable signal.",
          "3": "Proposes a concrete, bounded test to validate the riskiest assumption.",
          "4": "Defines a fast test with clear pass/fail thresholds that change the decision.",
        },
      },
    ],
    weighing_evidence: [
      {
        key: "source_quality",
        name: "Source & Sample Quality",
        description: "Evaluates representativeness, sample size, and bias in the provided data.",
        levels: {
          "1": "Accepts all cited claims and metrics at face value.",
          "2": "Questions one number generally without naming the bias or sample flaw.",
          "3": "Identifies specific selection bias, small sample, or confounding variable.",
          "4": "Weighs relative reliability across multiple sources and adjusts reasoning accordingly.",
        },
      },
      {
        key: "signal_vs_anecdote",
        name: "Signal vs. Anecdote",
        description: "Separates noisy individual stories from systematic patterns.",
        levels: {
          "1": "Bases the core recommendation on a vivid anecdote or single complaint.",
          "2": "Notes anecdotes aren't everything, yet still lets them dominate the choice.",
          "3": "Explicitly downgrades anecdotal evidence relative to base rates or trends.",
          "4": "Integrates qualitative stories as hypotheses while anchoring choices in systematic evidence.",
        },
      },
      {
        key: "missing_data",
        name: "Missing Data Recognition",
        description: "Spots decisive information absent from the scenario.",
        levels: {
          "1": "Does not identify any missing facts needed to decide well.",
          "2": "Asks for generic 'more data' unrelated to the core choice.",
          "3": "Names 2+ specific missing data points that could swing the decision.",
          "4": "Shows exactly how different answers to missing data flip the recommendation.",
        },
      },
      {
        key: "calibrated_confidence",
        name: "Calibrated Confidence",
        description: "Matches certainty and commitment size to the strength of evidence.",
        levels: {
          "1": "States an absolute recommendation despite thin or conflicting evidence.",
          "2": "Hedges vaguely without tying uncertainty to evidence gaps.",
          "3": "States a proportional confidence level and recommends a staged commitment.",
          "4": "Explicitly ties confidence, decision size, and update triggers to evidence strength.",
        },
      },
    ],
    considering_counterarguments: [
      {
        key: "steelman_quality",
        name: "Steelman Quality",
        description: "States the strongest credible version of the opposing viewpoint.",
        levels: {
          "1": "Ignores opposing views or dismisses them with strawmen.",
          "2": "Mentions a weak, easy-to-defeat objection.",
          "3": "Articulates a fair, well-reasoned counter-position someone smart would hold.",
          "4": "Articulates the opposing case with full force, including the evidence behind it.",
        },
      },
      {
        key: "objection_specificity",
        name: "Objection Specificity",
        description: "Pinpoints exact failure modes or stakeholder pushback.",
        levels: {
          "1": "Uses generic pushback like 'people might not like it'.",
          "2": "Names a stakeholder group without detailing their concrete concern.",
          "3": "Details specific operational, financial, or customer objections.",
          "4": "Distinguishes which objections invalidate the plan vs. which are manageable friction.",
        },
      },
      {
        key: "tradeoff_honesty",
        name: "Trade-off Honesty",
        description: "Acknowledges what is genuinely given up by the chosen path.",
        levels: {
          "1": "Presents the recommendation as all upside with no real cost.",
          "2": "Mentions minor drawbacks as afterthoughts.",
          "3": "Names a meaningful trade-off and explains why it is acceptable.",
          "4": "Compares asymmetric downsides across options candidly before deciding.",
        },
      },
      {
        key: "plan_adaptation",
        name: "Plan Adaptation",
        description: "Adjusts or safeguards the plan in response to valid counterarguments.",
        levels: {
          "1": "Repeats the original plan unchanged after mentioning an objection.",
          "2": "Adds a vague promise to 'communicate better' without structural change.",
          "3": "Modifies the plan or adds a concrete safeguard addressing the top objection.",
          "4": "Redesigns decision checkpoints or scope so the plan survives the strongest critique.",
        },
      },
    ],
    second_order_effects: [
      {
        key: "downstream_mapping",
        name: "Downstream Mapping",
        description: "Traces knock-on consequences beyond the immediate first outcome.",
        levels: {
          "1": "Focuses solely on the immediate first-order win.",
          "2": "Mentions one adjacent effect without tracing the causal chain.",
          "3": "Maps 2+ clear cause-and-effect ripple steps across teams or customers.",
          "4": "Connects interacting ripple effects and identifies potential feedback loops.",
        },
      },
      {
        key: "incentive_shifts",
        name: "Incentive & Behavior Shifts",
        description: "Anticipates how people and teams adapt their behavior to the change.",
        levels: {
          "1": "Assumes stakeholders keep behaving identically after the change.",
          "2": "Notes morale or workload casually without linking to incentives.",
          "3": "Predicts concrete gaming, workarounds, or shifts in team incentives.",
          "4": "Diagnoses systemic incentive misalignment and how it compounds over time.",
        },
      },
      {
        key: "time_horizon",
        name: "Time-Horizon Depth",
        description: "Evaluates effects across immediate, quarterly, and longer-term horizons.",
        levels: {
          "1": "Optimizes strictly for this week or this quarter's metric.",
          "2": "References 'long term' without distinguishing what changes later.",
          "3": "Contrasts short-term gains with specific 6–12 month consequences.",
          "4": "Balances near-term necessity with compounding long-term strategic costs.",
        },
      },
      {
        key: "mitigation_design",
        name: "Mitigation Design",
        description: "Builds guardrails or counter-metrics to monitor harmful knock-on effects.",
        levels: {
          "1": "Proposes no guardrail or way to detect negative side effects.",
          "2": "Says 'monitor the situation' without naming a signal or threshold.",
          "3": "Names specific guardrail metrics or policy checks to catch drift early.",
          "4": "Designs balanced incentives plus trigger-based course corrections.",
        },
      },
    ],
  };

  return {
    skill: skillDef.id,
    skillLabel: skillDef.label,
    plainLanguageIntent: `${brief.intentStatement.trim()} Success looks like: ${brief.goodLooksLike.trim()}`,
    probingStyle: `${styleDef.label}: ${styleDef.description} Ask tight, concrete questions anchored in the learner's own reasoning rather than lecturing.`,
    dontDoList: brief.dontDoList.length > 0 ? brief.dontDoList : ["Do not give the answer directly", "Do not lecture"],
    rubric: rubricsBySkill[skillDef.id] ?? rubricsBySkill.spotting_assumptions,
  };
}

export function demoGenerateChallenge(params: {
  card: IntentCardContent;
  type: "BASELINE" | "PARALLEL" | "FOLLOWUP";
  roundNumber: number;
  previousTitles: string[];
  recentCoachNotes: string[];
  recentOverrides: Array<{ criterionKey: string; previousScore: number; newScore: number; reason: string }>;
}): ChallengeGeneration {
  const pool: ChallengeGeneration[] = [
    {
      title: "Self-Serve Onboarding Cut for Enterprise Tier",
      scenario:
        "Your VP of Growth wants to replace the 4-week human onboarding program for mid-market customers ($18k ACV) with a fully self-serve checklist starting next quarter. In a pilot of 12 tech-savvy startups, self-serve cut onboarding cost by 62% and hit first-login in 2 days. However, 3-month retention data is not yet available, and support tickets from pilot accounts doubled during week two. Sales says closing speed will improve because prospects dread long kickoffs.",
      promptQuestion:
        "Should you greenlight the full rollout next quarter, reject it, or take another path? Lay out the reasoning behind your recommendation.",
      difficultyNote: "Parallel workplace decision with incomplete retention data, biased pilot sample, and competing team incentives.",
    },
    {
      title: "Automating Tier-1 Vendor Approval Threshold",
      scenario:
        "Finance proposes raising the auto-approval threshold for software renewals from $5,000 to $25,000 to eliminate a 9-day bottleneck flagged in an internal employee survey. Last year, 84% of renewals under $25,000 passed review with zero edits. Two regional managers strongly endorse the change because urgent campaigns slipped this quarter. Security reminds the team that three of the five data-access exceptions last year originated in sub-$25k tools.",
      promptQuestion:
        "What should you recommend to leadership, and what thinking drives that decision?",
      difficultyNote: "Balances operational speed against asymmetric downside risk and hidden exception rates.",
    },
    {
      title: "Bundling Analytics Add-On into Core Plan",
      scenario:
        "Product wants to fold the paid Reporting Add-On ($200/month) into the core subscription at no extra fee to boost competitive win rates. Two enterprise deals lost last month cited 'missing built-in reporting.' Currently, 28% of existing customers pay for the add-on, generating $420k in high-margin ARR. Customer Success notes that core users rarely open the free trial report tab when offered, and engineering estimates the integration will take one full sprint from the reliability roadmap.",
      promptQuestion:
        "Should you bundle the add-on next quarter? Explain the logic and trade-offs behind your call.",
      difficultyNote: "Tests premise separation between vocal deal losses, real usage behavior, and revenue/roadmap trade-offs.",
    },
    {
      title: "Sunsetting Legacy Desktop Export Feature",
      scenario:
        "Engineering wants to retire the legacy CSV desktop export next month to save roughly 18 hours a week in maintenance and unblock a cloud sync rewrite. Telemetry shows only 4% of monthly active accounts click export. However, telemetry does not record which revenue tier those accounts belong to, and an account executive mentioned in Slack that one Fortune 500 client feeds the export into a nightly billing macro. The PM suggests sending a 14-day deprecation email and monitoring cancellations.",
      promptQuestion:
        "What recommendation would you make, and what key reasoning checks support it?",
      difficultyNote: "Highlights denominator blind spots, high-impact tail risk, and verification before irreversible removal.",
    },
  ];

  const unused = pool.find((p) => !params.previousTitles.includes(p.title)) ?? pool[(params.roundNumber - 1) % pool.length];
  const noteSuffix =
    params.recentCoachNotes.length > 0
      ? ` (Note: pay extra attention to ${params.recentCoachNotes[0].slice(0, 90)}.)`
      : "";

  return {
    ...unused,
    difficultyNote: `${unused.difficultyNote}${noteSuffix}`,
  };
}

export function demoGenerateProbes(params: {
  card: IntentCardContent;
  firstDraft: string;
}): ProbesGeneration {
  const lower = params.firstDraft.toLowerCase();
  const hasTestWord = /test|pilot|experiment|measure|check|verify|data|metric|cohort/.test(lower);
  const hasAssumpWord = /assum|depend|presum|might not|could fail|risk/.test(lower);
  const hasOppositeWord = /counter|however|on the other hand|object|trade-?off|downside|but /.test(lower);

  const c1 = params.card.rubric[0];
  const c2 = params.card.rubric[1];
  const c3 = params.card.rubric[3] ?? params.card.rubric[2];

  const probes: string[] = [];

  if (!hasAssumpWord) {
    probes.push(
      `In your draft, what single unstated assumption has to hold true for your recommendation to work — and what breaks first if it turns out to be false? (${c1.name})`
    );
  } else {
    probes.push(
      `You surfaced a risk in your draft. Which specific constraint or assumption in this scenario is actually the highest-impact one if you are wrong, and why did you rank it above the others? (${c1.name})`
    );
  }

  if (!hasOppositeWord) {
    probes.push(
      `Who in the scenario would push back hardest on your call, and what is the strongest evidence-backed version of their argument? (${c2.name})`
    );
  } else {
    probes.push(
      `You noted a counterpoint — how does your recommendation actually change because of it, rather than acknowledging it and moving on unchanged? (${c2.name})`
    );
  }

  if (!hasTestWord) {
    probes.push(
      `Before committing everyone to your path, what is the smallest, fastest check you could run — and what concrete result would make you reverse your call? (${c3.name})`
    );
  } else {
    probes.push(
      `You proposed checking further. What exact threshold or signal from that check separates "proceed" from "stop or redesign"? (${c3.name})`
    );
  }

  return {
    probes: probes.slice(0, 3),
    coachStyleCue: `Demo fallback reflecting "${params.card.probingStyle.slice(0, 80)}"`,
  };
}

function heuristicScore(text: string, criterionIndex: number, isRevision: boolean): number {
  const lower = text.toLowerCase();
  const patterns: RegExp[] = [
    /assum|premise|depend|hidden|unstat|bias|sample|anecdot|steelman|counter|downstream|ripple/i,
    /constraint|capacity|support|tier|revenue|segment|incentive|behav|object|trade-?off|stakeholder/i,
    /risk|priority|most critical|irrevers|worst|flip|biggest|downside|long[- ]term|quarter|horizon/i,
    /test|pilot|verify|threshold|signal|metric|guardrail|cohort|check|criteria|if .* then|rollback/i,
  ];
  const pat = patterns[criterionIndex % patterns.length];
  const hits = text.split(/[.!?\n]+/).filter((sentence) => pat.test(sentence)).length;
  const wordCountBonus = lower.trim().length > 180 ? 1 : 0;

  let base = 1;
  if (hits >= 2) base = 3;
  else if (hits === 1) base = 2;

  if (isRevision && (hits >= 2 || (hits >= 1 && wordCountBonus === 1))) {
    base = Math.min(4, base + (hits >= 3 ? 1 : 0) + (lower.includes("threshold") || lower.includes("reverse") || lower.includes("cohort") ? 1 : 0));
  }

  if (isRevision) {
    base = Math.min(4, Math.max(base, 2));
  }
  return Math.max(1, Math.min(4, base));
}

export function demoEvaluateAttempt(params: {
  card: IntentCardContent;
  firstDraft: string;
  probeAnswers: string[];
  revision: string;
}): AttemptEvaluation {
  const firstDraftScores = params.card.rubric.map((criterion, idx) => {
    const score = heuristicScore(params.firstDraft, idx, false);
    return {
      criterionKey: criterion.key,
      score,
      reasoningMoveEvidence:
        score >= 3
          ? `First draft explicitly addressed ${criterion.name.toLowerCase()} with concrete reasoning.`
          : `First draft only briefly touched or omitted ${criterion.name.toLowerCase()}.`,
    };
  });

  const revisedScores = params.card.rubric.map((criterion, idx) => {
    const combinedEvidence = `${params.revision} ${params.probeAnswers[idx] ?? ""}`;
    const rawRev = heuristicScore(combinedEvidence, idx, true);
    const first = firstDraftScores[idx].score;
    const score = Math.min(4, Math.max(first, rawRev));
    return {
      criterionKey: criterion.key,
      score,
      reasoningMoveEvidence:
        score > first
          ? `Revision strengthened ${criterion.name.toLowerCase()} by naming specific reasoning moves prompted by the probes.`
          : `Revision kept ${criterion.name.toLowerCase()} at level ${score}; push further on falsifiable specifics.`,
    };
  });

  const improvedCount = revisedScores.filter(
    (r, i) => r.score > firstDraftScores[i].score
  ).length;

  const weakest = revisedScores.reduce((min, cur) =>
    cur.score < min.score ? cur : min
  );
  const weakestLabel =
    params.card.rubric.find((c) => c.key === weakest.criterionKey)?.name ??
    weakest.criterionKey;

  return {
    firstDraftScores,
    revisedScores,
    summaryFeedback:
      improvedCount > 0
        ? `Strong shift between draft and revision: you improved on ${improvedCount} of 4 rubric criteria once probed. Keep aiming to make those reasoning moves in your first draft before any questions arrive — especially around ${weakestLabel}.`
        : `Your revision stayed mostly anchored in your initial framing. Next round, pause before writing your conclusion and explicitly challenge ${weakestLabel} with a concrete test or counter-case.`,
    strengths: [
      "Engaged directly with the Socratic probes instead of repeating the initial stance.",
      improvedCount > 0
        ? "Translated abstract caution into clearer decision reasoning in the revised answer."
        : "Maintained a clear, concise workplace decision structure.",
    ],
    nextFocus: `On your next challenge, explicitly name your riskiest ${weakestLabel.toLowerCase()} move right in the first draft.`,
    styleCheckNote: `Demo fallback adhering to approved "${params.card.skillLabel}" rubric & don't-do rules.`,
  };
}

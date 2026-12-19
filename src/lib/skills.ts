export interface SkillDefinition {
  id:
    | "spotting_assumptions"
    | "weighing_evidence"
    | "considering_counterarguments"
    | "second_order_effects";
  label: string;
  shortDescription: string;
  defaultFocus: string;
  suggestedCriteria: string[];
}

export const SKILL_LIBRARY: SkillDefinition[] = [
  {
    id: "spotting_assumptions",
    label: "Spotting Assumptions",
    shortDescription:
      "Uncover hidden premises, unstated constraints, and leaps from observation to conclusion.",
    defaultFocus:
      "Surface implicit assumptions behind recommendations before committing resources.",
    suggestedCriteria: [
      "Assumption Identification",
      "Hidden Constraint Awareness",
      "Risk Prioritization",
      "Verification Plan",
    ],
  },
  {
    id: "weighing_evidence",
    label: "Weighing Evidence",
    shortDescription:
      "Distinguish signal from anecdote, check sample quality, and calibrate confidence to data.",
    defaultFocus:
      "Evaluate strength, relevance, and bias in evidence before choosing a direction.",
    suggestedCriteria: [
      "Source & Sample Quality",
      "Signal vs. Anecdote",
      "Missing Data Recognition",
      "Calibrated Confidence",
    ],
  },
  {
    id: "considering_counterarguments",
    label: "Considering Counterarguments",
    shortDescription:
      "Steelman opposing viewpoints, anticipate credible objections, and adjust plans cleanly.",
    defaultFocus:
      "Engage with the strongest opposing case rather than dismissing weak objections.",
    suggestedCriteria: [
      "Steelman Quality",
      "Objection Specificity",
      "Trade-off Honesty",
      "Plan Adaptation",
    ],
  },
  {
    id: "second_order_effects",
    label: "Second-Order Effects",
    shortDescription:
      "Trace knock-on consequences, stakeholder incentives, and feedback loops beyond day one.",
    defaultFocus:
      "Think past immediate wins to how teams, customers, and metrics react over time.",
    suggestedCriteria: [
      "Downstream Mapping",
      "Incentive & Behavior Shifts",
      "Time-Horizon Depth",
      "Mitigation Design",
    ],
  },
];

export const COACHING_STYLES = [
  {
    id: "challenging",
    label: "Challenging",
    description: "Sharp, respectful pushback that exposes weak links fast.",
  },
  {
    id: "gentle",
    label: "Gentle",
    description: "Warm, curious nudges that build confidence while probing deeper.",
  },
  {
    id: "direct_analytical",
    label: "Direct & Analytical",
    description: "Crisp, structured questions focused on logic and evidence.",
  },
  {
    id: "curious_socratic",
    label: "Curious Socratic",
    description: "Open-ended inquiry that helps the learner discover gaps on their own.",
  },
] as const;

export type SkillId = SkillDefinition["id"];
export type CoachingStyleId = (typeof COACHING_STYLES)[number]["id"];

export function getSkillById(id: string): SkillDefinition {
  return SKILL_LIBRARY.find((s) => s.id === id) ?? SKILL_LIBRARY[0];
}

export function getCoachingStyleById(id: string) {
  return COACHING_STYLES.find((s) => s.id === id) ?? COACHING_STYLES[0];
}

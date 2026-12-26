import type { WorkflowStep, Pillar } from "./types";

export const currentVsTreqlioHeading = {
  eyebrow: "From today to Treqlio",
  title: "A common KPI workflow looks like this.",
  description:
    "Many teams still manage this process through spreadsheets, messages and manual follow-ups. Here's Treqlio's high-level approach instead.",
};

export const todayWorkflow: WorkflowStep[] = [
  {
    icon: "file-spreadsheet",
    label: "Excel / Google Sheets",
    description: "Managers set up KPI sheets for their teams.",
  },
  {
    icon: "users-round",
    label: "Owners send updates",
    description: "KPI owners fill in their numbers in separate sheets.",
  },
  {
    icon: "eye",
    label: "Managers check the sheets",
    description:
      "Managers check each sheet and follow up when numbers are missing or need correcting.",
  },
  {
    icon: "message-circle",
    label: "Someone chases updates",
    description: "HR or operations chases missing and late KPI updates.",
  },
  {
    icon: "refresh-cw",
    label: "Manual consolidation",
    description: "Someone copies numbers from several sheets into one summary.",
  },
  {
    icon: "clipboard-list",
    label: "Review preparation",
    description: "Leaders prepare KPI reviews from the consolidated file.",
  },
];

/** The Treqlio side of the comparison — four high-level product principles,
 *  not a workflow diagram or feature spec. Deliberately stops short of
 *  explaining submission, approval, notifications, or any other internal
 *  mechanic; those live in the product and its screenshots, not in public
 *  landing-page copy. */
export const treqlioPillars: Pillar[] = [
  {
    icon: "target",
    label: "Set",
    tagline: "Create KPI structures that fit your teams.",
  },
  {
    icon: "user-check",
    label: "Align",
    tagline: "Keep expectations and ownership clear.",
  },
  {
    icon: "eye",
    label: "Track",
    tagline: "See progress against each target.",
  },
  {
    icon: "bar-chart-3",
    label: "Review",
    tagline: "Review results using the latest recorded numbers.",
  },
];

/** One conceptual line replacing the old detailed approval-flow strip —
 *  states that employees, managers and HR are connected without
 *  documenting the submission/approval/notification mechanics behind it. */
export const connectionNote =
  "Designed to keep KPI owners, managers and leadership working from the same numbers.";

export const shiftTransition = {
  eyebrow: "The shift",
  line: "What if the KPI workflow lived in one place?",
};

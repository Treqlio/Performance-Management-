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
    description: "Managers create KPI sheets for their subordinates.",
  },
  {
    icon: "users-round",
    label: "Manager + employee updates",
    description: "Managers and employees fill their respective KPI sheets.",
  },
  {
    icon: "eye",
    label: "Manager checks the sheet",
    description:
      "Managers review subordinate sheets and follow up when information is missing or requires correction.",
  },
  {
    icon: "message-circle",
    label: "HR follows up",
    description:
      "HR follows up with managers for incomplete or delayed KPI updates.",
  },
  {
    icon: "refresh-cw",
    label: "Manual consolidation",
    description:
      "HR collects information from multiple sheets and consolidates it.",
  },
  {
    icon: "clipboard-list",
    label: "Review preparation",
    description:
      "HR and managers prepare for performance reviews using the collected information.",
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
    tagline: "See performance as it progresses.",
  },
  {
    icon: "bar-chart-3",
    label: "Review",
    tagline: "Turn performance information into clearer reviews.",
  },
];

/** One conceptual line replacing the old detailed approval-flow strip —
 *  states that employees, managers and HR are connected without
 *  documenting the submission/approval/notification mechanics behind it. */
export const connectionNote =
  "Designed to keep employees, managers, HR and leadership connected throughout the performance cycle.";

export const shiftTransition = {
  eyebrow: "The shift",
  line: "What if the KPI workflow lived in one place?",
};

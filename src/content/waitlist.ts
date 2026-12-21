export const waitlistForm = {
  submitLabel: "Join the Early Access List",
  submittingLabel: "Submitting…",
  successTitle: "You're on the list.",
  successDescription:
    "Thanks for sharing how your team manages KPIs today. We'll review your answers and reach out as we build out early access.",
  resetLabel: "Submit another response",
  confirmations: {
    legend: "Before you register",
    age: "I confirm that I am 18 years of age or older.",
    terms: {
      before: "I accept the ",
      link: { label: "Terms of Service", href: "/terms/" },
    },
    privacy: {
      before: "I have read the ",
      link: { label: "Privacy Policy", href: "/privacy/" },
    },
    newTab: "(opens in a new tab)",
  },
  optionalSectionLabel: "Optional: helps us tailor your access",
  fields: {
    name: { label: "Name", placeholder: "Jordan Lee" },
    email: { label: "Work email", placeholder: "you@company.com" },
    role: {
      label: "Role",
      placeholder: "Select your role",
      options: [
        { value: "hr-manager", label: "HR Manager" },
        { value: "department-head", label: "Department Head" },
        { value: "team-lead", label: "Team Lead" },
        { value: "operations-manager", label: "Operations Manager" },
        { value: "founder", label: "Founder / Business Owner" },
        { value: "other", label: "Other" },
      ],
    },
    companySize: {
      label: "Number of employees",
      placeholder: "Select company size",
      options: [
        { value: "1-10", label: "1-10" },
        { value: "11-50", label: "11-50" },
        { value: "51-200", label: "51-200" },
        { value: "201-500", label: "201-500" },
        { value: "500+", label: "500+" },
      ],
    },
    currentMethod: {
      label: "How are you currently managing KPIs?",
      placeholder: "Select current method",
      options: [
        { value: "spreadsheets", label: "Excel / Google Sheets" },
        { value: "hr-software", label: "HR software" },
        {
          value: "performance-software",
          label: "Performance management software",
        },
        { value: "custom-system", label: "Custom / internal system" },
        { value: "other", label: "Other" },
      ],
    },
    company: {
      label: "Company",
      placeholder: "Acme Co.",
    },
    biggestChallenge: {
      label: "What's your biggest challenge with KPI management?",
      helperText: "Optional: helps us understand your team's problem.",
      placeholder: "Select what's hardest",
      otherPlaceholder: "Briefly describe your biggest challenge",
      options: [
        {
          value: "scattered-spreadsheets",
          label: "KPI data is scattered across spreadsheets",
        },
        {
          value: "inconsistent-updates",
          label: "Managers don't update KPIs consistently",
        },
        {
          value: "chasing-updates",
          label: "HR spends too much time chasing updates",
        },
        {
          value: "visibility",
          label: "Difficult to see who is on/off target",
        },
        {
          value: "manual-reviews",
          label: "Performance reviews are too manual",
        },
        {
          value: "standardization",
          label: "Hard to standardize KPIs across teams",
        },
        {
          value: "existing-system",
          label: "We already use another performance system",
        },
        { value: "other", label: "Other" },
      ],
    },
  },
};

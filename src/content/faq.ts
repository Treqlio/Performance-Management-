import type { FaqItem } from "./types";

export const faqHeading = {
  eyebrow: "FAQ",
  title: "Questions, answered.",
};

/** Longer reads linked beside the FAQ. */
export const faqGuides = [
  { label: "See the product overview", href: "/product/" },
  { label: "What is KPI management?", href: "/what-is-kpi-management/" },
  {
    label: "KPI management vs spreadsheets",
    href: "/kpi-management-vs-spreadsheets/",
  },
];

/** Search engines and AI assistants quote these one at a time, so each answer
 *  has to be true and clear on its own: name Treqlio, and say "designed to" or
 *  "planned" for anything people can't use yet. */
export const faqs: FaqItem[] = [
  {
    question: "What is Treqlio?",
    answer:
      "Treqlio is a KPI management system. It gives your team one place to set KPIs, assign owners and targets, track progress, and review results, instead of spreadsheets, chat threads and manual follow-ups.",
  },
  {
    question: "Who is Treqlio for?",
    answer:
      "HR teams first, and the managers, department heads, and founders who work alongside them: anyone who currently tracks employee and team KPIs in spreadsheets and wants something more structured, without the size or setup of a full enterprise performance suite.",
  },
  {
    question: "Can I upload KPI data we already track in spreadsheets?",
    answer:
      "Yes. Bring in your existing employee and KPI data from CSV or Excel rather than re-entering it by hand.",
  },
  {
    question: "Is early access free?",
    answer:
      "Yes. Joining the early-access list is free and doesn't commit you to a purchase. We're using it to understand who Treqlio is for and build the product around real feedback, not to sell anything yet. We'll share pricing and terms before any paid pilot or subscription exists.",
  },
  {
    question: "How is our performance information protected?",
    answer:
      "Your KPI and performance data belongs to your organization. We don't sell it, share it beyond what's needed to run the product, or use it for anything other than providing Treqlio to you. See our Privacy Policy for the full details.",
  },
  {
    question: "Is Treqlio an HRMS?",
    answer:
      "No. Treqlio isn't payroll, attendance, recruitment, or a general HR records system. It's a focused KPI and performance-tracking layer that sits alongside whatever HR tools you already use.",
  },
  {
    question: "Can I manage KPIs for different departments?",
    answer:
      "Yes. KPIs can belong to any department (Sales, Support, Marketing, Operations, HR, or others), each with its own owners, targets and measurement periods.",
  },
  {
    question: "Can employees have their own KPIs?",
    answer:
      "Yes. KPIs can be owned by an individual or a team, and individual KPIs can roll up into team and organization-level goals.",
  },
  {
    question: "Can managers track team performance?",
    answer:
      "Yes, that's the core of Treqlio. Managers get a single view of who's on track, who's at risk, and who needs attention, without opening separate spreadsheets for each person or team.",
  },
  {
    question: "How is Treqlio different from Excel?",
    answer:
      "A spreadsheet only knows what someone typed into it, and every summary has to be rebuilt by hand. In Treqlio, each KPI has one owner and one place to update it, so the number a manager sees during a review reflects the current state, not a file exported three weeks ago.",
  },
  {
    question: "Is Treqlio available yet?",
    answer:
      "Not yet. Treqlio is currently in development, and we don't have a confirmed launch date. We're building it directly alongside the HR teams and managers who join early access, so it reflects how KPIs are actually tracked and reviewed.",
  },
  {
    question: "How can I join early access?",
    answer:
      "Fill out the short form below. It takes about two minutes and asks a few questions about how you manage KPIs today, so we can tell whether Treqlio is a good fit for your team.",
  },
];

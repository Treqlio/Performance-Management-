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
      "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It is designed to give a team one place to set KPIs, assign owners and targets, track progress and review results. Treqlio is currently in development and is taking early-access sign-ups.",
  },
  {
    question: "Who is Treqlio for?",
    answer:
      "Treqlio is for founders who want to see KPIs across the business, HR managers who track employee and department performance, and operations managers who monitor operational KPIs. It is designed for teams that track KPIs in spreadsheets today and want more structure without a full enterprise performance suite.",
  },
  {
    question: "Is Treqlio available yet?",
    answer:
      "Not yet. Treqlio is currently in development, and we don't have a confirmed launch date. You can join the early-access list to hear when it's ready to try.",
  },
  {
    question: "Is Treqlio an HRMS?",
    answer:
      "No. Treqlio isn't an HRMS, and it doesn't handle payroll, attendance, leave or recruitment. It's a KPI management platform designed to sit alongside the HR tools you already use.",
  },
  {
    question: "Is Treqlio a BI dashboard?",
    answer:
      "No. BI tools analyze and visualize business data from many sources. Treqlio is designed to manage the KPIs themselves: who owns each one, its target, its current value and how it's reviewed.",
  },
  {
    question: "How is Treqlio different from Excel?",
    answer:
      "A spreadsheet only knows what someone last typed into it, and its summaries usually have to be maintained by hand. Treqlio is designed around one owner and one place to update each KPI, so a review starts from the current number rather than an old copy of a file.",
  },
  {
    question: "Can I manage KPIs for different departments in Treqlio?",
    answer:
      "Treqlio is designed so that a KPI can belong to any department, such as Sales, Support, Marketing, Operations or HR, each with its own owners, targets and measurement periods. Treqlio is still in development.",
  },
  {
    question: "Can employees have their own KPIs in Treqlio?",
    answer:
      "Treqlio is designed so that a KPI can be owned by an individual or a team, and individual KPIs can roll up into team and organization-level goals. Treqlio is still in development.",
  },
  {
    question: "Can I import KPI data from spreadsheets into Treqlio?",
    answer:
      "Importing existing employee and KPI data from CSV or Excel files is planned for Treqlio. It isn't available yet, because Treqlio is still in development.",
  },
  {
    question: "Is early access to Treqlio free?",
    answer:
      "Joining the Treqlio early-access list is free and doesn't commit you to a purchase. We'll share pricing and terms before any paid pilot or subscription exists.",
  },
  {
    question: "How will Treqlio treat our performance data?",
    answer:
      "The KPI and performance data your organization enters into Treqlio will belong to your organization. We won't sell it or use it for anything other than providing Treqlio to you. The Privacy Policy on treqlio.com has the details.",
  },
  {
    question: "How can I join Treqlio early access?",
    answer:
      "Fill out the short form on the Treqlio homepage. It takes about two minutes and asks a few questions about how you manage KPIs today, so we can tell whether Treqlio is a good fit for your team.",
  },
];

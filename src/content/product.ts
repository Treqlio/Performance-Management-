import type { ArticleContent } from "./types";

/** Only what the product screens and homepage already show, worded as what
 *  Treqlio is designed to do. Move something to "available" wording only
 *  when people can use it. */
export const productContent: ArticleContent = {
  eyebrow: "Product overview",
  title: "A KPI management platform, built to replace the KPI spreadsheet.",
  intro:
    "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It's designed to give founders, HR managers and operations managers one shared place to set KPIs, make ownership clear, track progress and prepare for reviews. Treqlio is currently in development; you can join the early-access list today.",
  sections: [
    {
      title: "What Treqlio is designed to do",
      paragraphs: [
        "Treqlio follows the cycle most teams already run by hand: agree on the numbers, give each one an owner, keep it current, then review it.",
      ],
      items: [
        {
          title: "Set KPIs that fit each team",
          body: "Each KPI is designed to have a name, a target, a unit and a measurement period, so a sales target and a support response time can sit in the same system without being forced into the same template.",
        },
        {
          title: "Make ownership clear",
          body: "Every KPI is designed to have an owner. When a number is missing or behind, it's clear who to ask.",
        },
        {
          title: "Track progress against targets",
          body: "Owners record the current value against the target. Progress and status are designed to come from those numbers rather than from a separate summary someone has to rebuild.",
        },
        {
          title: "Review with the same numbers",
          body: "Individual and team KPIs are designed to roll up by department and across the organization, so a review starts from the latest recorded values instead of a round of file collecting.",
        },
      ],
    },
    {
      title: "Who Treqlio is for",
      items: [
        {
          title: "Founders",
          body: "See KPIs across the business in one place, keep teams working toward shared objectives, and know which targets are behind before the end of the quarter.",
        },
        {
          title: "HR managers",
          body: "Keep employee and department KPIs in one place, with less chasing for updates before each review cycle.",
        },
        {
          title: "Operations managers",
          body: "Monitor operational KPIs across teams, spot what's slipping and keep targets and responsibilities visible.",
        },
      ],
    },
    {
      title: "What Treqlio isn't",
      paragraphs: [
        "Treqlio is deliberately narrow. It's meant to sit next to the systems you already have.",
      ],
      bullets: [
        "Not an HRMS: it doesn't run payroll, attendance, leave or recruitment.",
        "Not a BI dashboard: it doesn't analyze data from every system in the business. It manages KPIs, their owners and their targets.",
        "Not a general project or task manager.",
      ],
    },
    {
      title: "Where the product stands today",
      paragraphs: [
        "We'd rather be clear about this than have you find out after signing up.",
      ],
      items: [
        {
          title: "Available now",
          body: "The early-access list. Joining is free, takes about two minutes and doesn't commit you to anything.",
        },
        {
          title: "In development",
          body: "The platform itself, including the overview dashboard, employee KPI sheet and performance tracking screens shown on this page. Details may change before release.",
        },
        {
          title: "Planned",
          body: "Importing existing employee and KPI data from CSV or Excel files. There is no confirmed launch date yet, and pricing hasn't been announced.",
        },
      ],
    },
  ],
  faqTitle: "Product questions",
  faqs: [
    {
      question: "Can I use Treqlio today?",
      answer:
        "Not yet. Treqlio is in development and doesn't have a confirmed launch date. The early-access list on treqlio.com is open, and people on it will be contacted when there's something to try.",
    },
    {
      question: "What information does a KPI in Treqlio have?",
      answer:
        "A KPI in Treqlio is designed to have an owner, a target, a current value, a unit and a measurement period. Its progress and status are based on those values.",
    },
    {
      question: "Does Treqlio replace our HR system or BI tool?",
      answer:
        "No. An HR system manages people records and administration, and a BI tool analyzes business data. Treqlio is designed to manage KPIs, targets and ownership alongside them.",
    },
    {
      question: "How much will Treqlio cost?",
      answer:
        "Treqlio hasn't announced pricing. Joining the early-access list is free, and pricing and terms will be shared before any paid pilot or subscription exists.",
    },
  ],
  related: {
    title: "Keep reading",
    links: [
      { label: "What is KPI management?", href: "/what-is-kpi-management/" },
      {
        label: "KPI management vs spreadsheets",
        href: "/kpi-management-vs-spreadsheets/",
      },
      { label: "Why we're building Treqlio", href: "/about/" },
    ],
  },
  cta: {
    title: "Want to try Treqlio when it's ready?",
    body: "Join the early-access list and tell us how you manage KPIs today.",
    link: { label: "Join Early Access", href: "/#waitlist" },
  },
};

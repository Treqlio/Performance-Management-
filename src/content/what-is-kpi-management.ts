import type { ArticleContent } from "./types";

export const whatIsKpiManagementContent: ArticleContent = {
  eyebrow: "Guide",
  title: "What is KPI management?",
  intro:
    "KPI management is the ongoing process of choosing the key performance indicators that matter, giving each one an owner and a target, tracking progress, and reviewing the results so people can act on them. Measuring a number is only one part of it: the rest is deciding who is responsible and what happens when the number moves.",
  sections: [
    {
      title: "What counts as a KPI",
      paragraphs: [
        "A key performance indicator (KPI) is a measure that shows whether you're meeting an important goal. Every KPI is a metric, but most metrics aren't KPIs. Website visits are a metric. If your goal is to grow sales from the website, the share of visitors who request a quote may be a KPI.",
        "A useful test: if this number got worse next month, would someone do something differently? If not, it's worth watching at most, not managing.",
      ],
    },
    {
      title: "The KPI management process",
      items: [
        {
          title: "1. Start from a goal",
          body: "Write down the outcome first, such as “keep more of our customers”. Then ask what you'd measure to know it's happening.",
        },
        {
          title: "2. Define the KPI precisely",
          body: "Agree on the formula, the unit, the data source and the measurement period. Two teams that calculate “retention” differently will argue about the number instead of the problem.",
        },
        {
          title: "3. Give it one owner",
          body: "The owner keeps the value current and speaks to it in reviews. A team can work on a KPI together, but one person should answer for it.",
        },
        {
          title: "4. Set a target",
          body: "Use past results as a baseline, then choose a target that is a stretch but believable. If you have no history, measure for one period before you commit to a number.",
        },
        {
          title: "5. Track at a sensible rhythm",
          body: "Match the frequency to how fast the number can change: weekly for open support tickets, quarterly for employee turnover.",
        },
        {
          title: "6. Review and decide",
          body: "A review should end with a decision: keep going, change the approach, change the target, or retire the KPI.",
        },
      ],
    },
    {
      title: "KPI examples by department",
      table: {
        caption: "Common KPIs and how each one is usually calculated",
        head: ["Department", "KPI", "Usual calculation"],
        rows: [
          ["Sales", "Win rate", "Deals won ÷ all deals closed, won or lost"],
          [
            "Marketing",
            "Cost per lead",
            "Campaign spend ÷ leads from that campaign",
          ],
          [
            "Customer support",
            "First response time",
            "Average time from a new ticket to the first reply",
          ],
          [
            "Operations",
            "On-time delivery rate",
            "Orders delivered on time ÷ all orders delivered",
          ],
          [
            "HR",
            "Employee turnover",
            "Employees who left in the period ÷ average headcount",
          ],
          [
            "Finance",
            "Gross margin",
            "(Revenue − cost of goods sold) ÷ revenue",
          ],
        ],
      },
      note: "Businesses define these differently. Write down your own version and keep it stable, so results can be compared over time.",
    },
    {
      title: "KPI management vs related ideas",
      items: [
        {
          title: "KPIs vs OKRs",
          body: "OKRs (objectives and key results) describe a change you want to make in a set period. KPIs track the ongoing health of the business. A KPI that falls behind often becomes the reason for a new objective.",
        },
        {
          title: "KPI management vs performance management",
          body: "Performance management covers how people are supported and assessed, including feedback, development and reviews. KPIs give it evidence, but a number alone rarely explains why someone is ahead or behind.",
        },
        {
          title: "KPI management vs BI reporting",
          body: "BI reporting explores business data to explain what happened. KPI management keeps a short list of agreed measures, with an owner and a target for each.",
        },
      ],
    },
    {
      title: "Who is responsible for KPI management",
      items: [
        {
          title: "Founders and leadership",
          body: "Set the business goals and decide which few KPIs represent them.",
        },
        {
          title: "Operations managers",
          body: "Turn those goals into measures for day-to-day work, and act when delivery, quality or capacity slips.",
        },
        {
          title: "HR managers",
          body: "Keep the process consistent across teams and connect individual KPIs to fair, well-documented reviews.",
        },
        {
          title: "Team members",
          body: "Keep their own numbers current, and say early when a target or a definition no longer makes sense.",
        },
      ],
    },
    {
      title: "Common mistakes",
      bullets: [
        "Tracking too much. A long list hides the few numbers that need attention.",
        "Leaving a KPI without an owner, or giving it to a whole department.",
        "Changing the formula halfway through a period, so results can't be compared.",
        "Rewarding the number instead of the goal. Speed targets with no quality measure tend to produce fast, poor work.",
        "Reviewing only at the end of the year, when it's too late to change the result.",
      ],
    },
    {
      title: "How Treqlio relates to this",
      paragraphs: [
        "Everything above applies whichever tool you use, including a spreadsheet. Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It's being designed to hold KPIs, owners, targets, progress and reviews in one place, and it's currently in development.",
      ],
    },
  ],
  faqTitle: "Common questions",
  faqs: [
    {
      question: "What does KPI stand for?",
      answer:
        "KPI stands for key performance indicator: a measure that shows whether a person, team or business is meeting an important goal.",
    },
    {
      question: "How many KPIs should a team track?",
      answer:
        "There's no fixed number, but a short list works better than a long one. Each KPI needs an owner, regular updates and time in a review, so track only as many as the team can act on.",
    },
    {
      question: "How often should KPIs be reviewed?",
      answer:
        "Review a KPI as often as it can change and you can act on it. For example, a team might check operational KPIs weekly, department KPIs monthly and company-level KPIs quarterly.",
    },
    {
      question: "What does KPI management software do?",
      answer:
        "KPI management software keeps KPIs, owners, targets and current values in one shared place, so teams can track progress and prepare reviews without collecting and merging files. Features differ between products.",
    },
  ],
  related: {
    title: "Keep reading",
    links: [
      {
        label: "KPI management vs spreadsheets",
        href: "/kpi-management-vs-spreadsheets/",
      },
      { label: "Treqlio product overview", href: "/product/" },
    ],
  },
  cta: {
    title: "Managing KPIs in a spreadsheet today?",
    body: "Treqlio is in development. Join the early-access list and tell us what your current process looks like.",
    link: { label: "Join Early Access", href: "/#waitlist" },
  },
};

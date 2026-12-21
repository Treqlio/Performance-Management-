import type { ArticleContent } from "./types";

export const kpiVsSpreadsheetsContent: ArticleContent = {
  eyebrow: "Guide",
  title: "KPI management vs spreadsheets: when to switch",
  intro:
    "A spreadsheet is a good way to track a handful of KPIs with one person in charge of the file. A dedicated KPI management platform starts to make sense when several people update the numbers, ownership is unclear, or preparing a review means collecting and merging files. This guide compares the two and helps you decide.",
  sections: [
    {
      title: "The difference in one table",
      table: {
        caption:
          "How spreadsheets and dedicated KPI management platforms typically compare",
        head: ["", "Spreadsheet", "Dedicated KPI management platform"],
        rows: [
          [
            "Cost to start",
            "Usually nothing extra: most teams already have one",
            "A new tool to choose, pay for and roll out",
          ],
          [
            "Flexibility",
            "Any layout and any formula",
            "Structured around KPIs, owners, targets and periods",
          ],
          [
            "Ownership",
            "A name in a column, if someone keeps it filled in",
            "Usually a required part of each KPI",
          ],
          [
            "Keeping numbers current",
            "Someone reminds people, then checks the file",
            "Each owner updates their own KPI in one shared place",
          ],
          [
            "Summaries",
            "Built and maintained by hand, or with formulas that can break",
            "Calculated from the recorded values",
          ],
          [
            "History",
            "Depends on copies, tabs or the version history",
            "Usually kept per KPI and per period",
          ],
          [
            "One-off analysis",
            "Excellent",
            "Limited to what the tool supports",
          ],
        ],
      },
      note: "The right-hand column describes this type of software in general, not a list of Treqlio features. Tools vary, so check each one.",
    },
    {
      title: "When a spreadsheet is still the right choice",
      paragraphs: [
        "Moving to a new tool costs time and attention. If most of these are true, stay where you are:",
      ],
      bullets: [
        "You track only a handful of KPIs.",
        "One person updates the file, and everyone knows who that is.",
        "You're still working out which KPIs matter and change them often.",
        "Reviews take minutes to prepare, not days.",
      ],
    },
    {
      title: "Signs you've outgrown the spreadsheet",
      items: [
        {
          title: "There's more than one “latest” version",
          body: "Files named “final”, “final 2” and “March updated” mean people are making decisions from different numbers.",
        },
        {
          title: "Updates arrive only after a reminder",
          body: "If someone spends the last week of each month asking for figures, the process depends on that person, not on the file.",
        },
        {
          title: "Nobody is sure who owns a number",
          body: "When a KPI falls behind and the first question is “whose is this?”, ownership isn't doing its job.",
        },
        {
          title: "Reviews start with consolidation",
          body: "Merging tabs from every manager before you can discuss results is work that adds no insight, and each copy and paste is a chance for an error.",
        },
        {
          title: "Problems show up at the end of the period",
          body: "A target that slipped in week three is much easier to recover in week four than at the quarterly review.",
        },
      ],
    },
    {
      title: "How to move from a spreadsheet to a KPI platform",
      paragraphs: ["These steps apply to any tool you choose."],
      items: [
        {
          title: "1. Clean up before you move",
          body: "Delete KPIs nobody has discussed in the last two reviews. Moving clutter to a new tool only makes it more expensive.",
        },
        {
          title: "2. Fill in the gaps",
          body: "For each remaining KPI, write down one owner, a target, a unit, how it's calculated and how often it's measured.",
        },
        {
          title: "3. Start with one department",
          body: "Run one full review cycle with a single team before you roll it out. You'll find unclear definitions while they're still cheap to fix.",
        },
        {
          title: "4. Pick a cut-off date",
          body: "After it, the spreadsheet is read-only. Keeping both going brings back the problem of two versions.",
        },
      ],
    },
    {
      title: "Where Treqlio fits",
      paragraphs: [
        "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets. It's being designed around one owner and one place to update each KPI, with employee KPIs that roll up to departments and the organization.",
        "Treqlio is still in development, so it isn't something you can switch to today. Importing data from CSV or Excel files is planned. If the signs above sound familiar, the early-access list is the way to hear when it's ready.",
      ],
    },
  ],
  faqTitle: "Common questions",
  faqs: [
    {
      question: "Can you manage KPIs in Excel or Google Sheets?",
      answer:
        "Yes. Excel and Google Sheets work well for a small number of KPIs with one person maintaining the file. They get harder to manage as more people, departments and review periods are added, because ownership, updates and summaries all have to be kept up by hand.",
    },
    {
      question: "When should a business stop using spreadsheets for KPIs?",
      answer:
        "Consider moving when several people update the numbers, there are competing versions of the file, KPI owners are unclear, or preparing a review takes days of collecting and merging data.",
    },
    {
      question: "Is KPI management software the same as a BI tool?",
      answer:
        "No. A BI tool analyzes and visualizes data from business systems. KPI management software manages the KPIs themselves: who owns each one, what the target is, how it's progressing and when it's reviewed. Some businesses use both.",
    },
  ],
  related: {
    title: "Keep reading",
    links: [
      { label: "What is KPI management?", href: "/what-is-kpi-management/" },
      { label: "Treqlio product overview", href: "/product/" },
    ],
  },
  cta: {
    title: "Outgrown your KPI spreadsheet?",
    body: "Treqlio is in development. Join the early-access list to hear when it's ready to try.",
    link: { label: "Join Early Access", href: "/#waitlist" },
  },
};

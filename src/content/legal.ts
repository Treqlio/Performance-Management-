export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDocument {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
}

/** The date each document last changed (YYYY-MM-DD). Shown on the page, and
 *  stored with every early-access registration as the version the person
 *  accepted, so update it whenever the text below changes. */
export const termsVersion = "2026-12-21";
export const privacyVersion = "2026-12-26";

const formatDate = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  lastUpdated: formatDate(privacyVersion),
  intro:
    "This policy explains what information Treqlio collects through treqlio.com, why, who receives it, and the choices you have. The Treqlio product is still in development and has no user accounts yet. We'll update this policy before accounts open.",
  sections: [
    {
      heading: "Information you give us",
      body: [
        "Early-access registration: your name, work email address, job role, number of employees and how you manage KPIs today. Company name and your biggest KPI challenge are optional.",
        "Your confirmations: that you are 18 or older, that you accept the Terms of Service and that you have read this policy. We store which version of each document you were shown and when you confirmed.",
        "Emails: if you write to us, we receive your email address and whatever you include in the message.",
      ],
    },
    {
      heading: "Information collected automatically",
      body: [
        "Essential: our hosting provider processes your IP address and basic request details to deliver the site. When you submit the early-access form we also store your IP address with a counter, to limit abuse, and the page you registered from.",
        "Optional: analytics and session replay, described below. Both are off unless you turn them on.",
      ],
    },
    {
      heading: "Analytics (optional)",
      body: [
        "If you allow analytics, we use Google Analytics, loaded through Google Tag Manager, and our own usage records. They cover the pages you view, how far you scroll, buttons and links you use, form steps you start or complete, the site that referred you, campaign labels in the link you followed, your device type, browser and operating system, and your approximate location (country and city).",
        "Our own records are linked by a random visitor ID and a session ID stored in your browser. Google Analytics uses its own identifier, stored in cookies whose names start with _ga.",
        "We use this to understand which pages are useful and to improve the site. We don't turn on advertising storage or ad personalization for Google's tools.",
        "If you register while analytics is allowed, the campaign labels are saved with your registration.",
      ],
    },
    {
      heading: "Session replay and heatmaps (optional)",
      body: [
        "If you allow session replay, we use Microsoft Clarity. It records how visitors use our pages (clicks, taps, scrolling, mouse movement and the page content shown) so we can replay a visit and see heatmaps of where people click and scroll. It also receives your device, browser and approximate location.",
        "What you type into form fields is hidden before it reaches Clarity. We also mask the whole early-access form, and remove email addresses and similar personal details from the page address.",
        "Clarity sets cookies on our site (_clck and _clsk) and on Microsoft's own domains, including clarity.ms and bing.com. Microsoft explains its own use of data in the Microsoft Privacy Statement.",
      ],
    },
    {
      heading: "Your choices and how to withdraw consent",
      body: [
        "On your first visit we ask whether you want to accept all optional tools, reject them, or choose each one separately. Rejecting them doesn't limit what you can do on the site.",
        "You can change or withdraw your choice at any time with the Privacy settings link at the bottom of every page. When you turn an option off, we stop using it from then on and remove its identifiers from our site in your browser. Cookies on Google's or Microsoft's own domains can only be cleared in your browser's settings.",
        "Withdrawing doesn't erase information already collected. To ask for deletion, email hello@treqlio.com.",
        "We store your choice, the date and the version of the notice in your browser. It isn't linked to a visitor ID. We ask again if the optional tools or their purposes change.",
      ],
    },
    {
      heading: "What we store in your browser",
      body: [
        "Essential: treqlio_consent (your privacy choice, kept until you clear it).",
        "Analytics, only if allowed: treqlio_visitor_id and treqlio_last_active (kept until you withdraw or clear them), treqlio_session_id and treqlio_utm (removed when the tab closes), and Google's _ga cookies (up to two years, or less if your browser limits it).",
        "Session replay, only if allowed: Microsoft's _clck (one year), _clsk (one day) and _cltk (removed when the tab closes).",
      ],
    },
    {
      heading: "How we use information",
      body: [
        "To manage the early-access list: confirming your registration, contacting you about early access and launch, and understanding which teams Treqlio could suit.",
        "To answer your messages.",
        "To keep the site secure and prevent abuse.",
        "To understand and improve the site, using the optional tools you allow.",
        "Registering for early access isn't consent to analytics or session replay, and it doesn't sign you up for unrelated marketing.",
      ],
    },
    {
      heading: "Who receives information",
      body: [
        "We do not sell personal information.",
        "Cloudflare hosts the site and the database that holds registrations and our usage records.",
        "Google provides Google Analytics and Tag Manager (if you allow analytics), and the Google Sheets and email services we use to manage registrations and send confirmation emails.",
        "Microsoft provides Clarity (if you allow session replay).",
        "These companies may process information in countries other than your own.",
        "We may disclose information if required by law, or to protect the rights, property, or safety of Treqlio, our users, or the public. If Treqlio is involved in a merger, acquisition, or asset sale, information may be transferred as part of that transaction; we'll notify you before it becomes subject to a different privacy policy.",
      ],
    },
    {
      heading: "How long we keep information",
      body: [
        "Early-access registrations: we intend to keep them until 12 months after Treqlio launches, or until you ask us to delete yours, whichever comes first.",
        "IP addresses stored to limit abuse: 90 days after they were last recorded.",
        "Our own usage records: 14 months.",
        "These two are deleted automatically once a day. Deleted records can remain in our database provider's recovery history for up to 30 days. Registrations are removed by hand. You can ask us to delete information about you at any time.",
        "Google and Microsoft keep analytics and replay data for the periods set in those services.",
      ],
    },
    {
      heading: "Security",
      body: [
        "We use technical and organizational safeguards to protect information, including encrypted connections and restricted access to registrations. No method of transmission or storage is completely secure, and we cannot guarantee absolute security.",
      ],
    },
    {
      heading: "Your rights",
      body: [
        "Depending on where you live, you may have the right to access, correct, export, or delete the personal information we hold about you, to withdraw consent, to object to or restrict certain processing, and to complain to your data protection authority.",
        "To exercise any of these rights, contact us at hello@treqlio.com. We'll respond within a reasonable timeframe and in accordance with applicable law.",
      ],
    },
    {
      heading: "Children",
      body: [
        "Treqlio is a product for businesses and isn't intended for anyone under 18. We ask people to confirm their age when they register, but we don't verify it. If you believe someone under 18 has registered, email us and we'll delete the registration.",
      ],
    },
    {
      heading: "Changes to this policy",
      body: [
        "We may update this policy as Treqlio evolves. The date at the top shows the latest version. If we make material changes, we'll notify registered users by email or on this site before the changes take effect.",
      ],
    },
    {
      heading: "Contact us",
      body: [
        "Questions about this policy or your data can be sent to hello@treqlio.com.",
      ],
    },
  ],
};

export const termsOfService: LegalDocument = {
  title: "Terms of Service",
  lastUpdated: formatDate(termsVersion),
  intro:
    "These terms govern your access to and use of Treqlio. By applying for early access, creating an account, or otherwise using Treqlio, you agree to these terms.",
  sections: [
    {
      heading: "Using Treqlio",
      body: [
        "Treqlio is a KPI management platform. You may use it only in compliance with these terms and all applicable laws.",
        "You're responsible for the accuracy of the data your organization enters into Treqlio, and for maintaining the confidentiality of your account credentials.",
        "You must be at least 18 years old, or the age of legal majority in your jurisdiction, to register for early access or create an account.",
      ],
    },
    {
      heading: "Accounts and organizations",
      body: [
        "An account belongs to the individual who created it and the organization they created it on behalf of. Organization administrators can manage member access within their workspace.",
        "You're responsible for all activity that occurs under your account. Notify us immediately at hello@treqlio.com if you suspect unauthorized access.",
      ],
    },
    {
      heading: "Early access",
      body: [
        "Treqlio is currently in development and offered to a limited group of early-access participants. Features, availability, and pricing may change as the product develops, and we'll communicate material changes to early-access participants in advance where practical.",
        "Early access is provided on an as-is basis without the uptime or support commitments of a general-availability release.",
      ],
    },
    {
      heading: "Acceptable use",
      body: [
        "You agree not to: use Treqlio to store or transmit unlawful, infringing, or harmful content; attempt to gain unauthorized access to any part of the platform or another organization's data; interfere with or disrupt the integrity or performance of the service; or reverse-engineer the platform except as permitted by law.",
      ],
    },
    {
      heading: "Your data",
      body: [
        "You retain ownership of the KPI, goal, and performance data your organization enters into Treqlio. You grant us a license to host, process, and display that data solely for the purpose of providing the service to you.",
        "You're responsible for having the necessary rights to submit any data you enter into Treqlio, including any personal data about your team members.",
      ],
    },
    {
      heading: "Intellectual property",
      body: [
        "Treqlio and its underlying software, design, and branding are owned by us and protected by intellectual property law. These terms don't grant you any rights to our trademarks, logos, or brand assets beyond what's needed to use the service as intended.",
      ],
    },
    {
      heading: "Termination",
      body: [
        "You may stop using Treqlio and request account deletion at any time. We may suspend or terminate accounts that violate these terms, with notice where practical.",
        "On termination, your right to access Treqlio ends; provisions of these terms that by their nature should survive termination will continue to apply.",
      ],
    },
    {
      heading: "Disclaimers and limitation of liability",
      body: [
        'Treqlio is provided "as is" without warranties of any kind, express or implied, to the fullest extent permitted by law.',
        "To the fullest extent permitted by law, Treqlio will not be liable for any indirect, incidental, or consequential damages arising from your use of the service.",
      ],
    },
    {
      heading: "Changes to these terms",
      body: [
        "We may update these terms as Treqlio evolves. If we make material changes, we'll notify users by email or through the product before the changes take effect.",
      ],
    },
    {
      heading: "Governing law",
      body: [
        "These terms are governed by the laws of the jurisdiction in which Treqlio's operating entity is registered, without regard to conflict-of-law principles. This section will be finalized alongside our company's incorporation details.",
      ],
    },
    {
      heading: "Contact us",
      body: ["Questions about these terms can be sent to hello@treqlio.com."],
    },
  ],
};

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

const lastUpdated = "July 2026";

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  lastUpdated,
  intro:
    "This policy explains what information Treqlio collects, how it's used, and the choices you have. It applies to treqlio.com and the Treqlio application once you have an account.",
  sections: [
    {
      heading: "Information we collect",
      body: [
        "Account information: name, work email address, and organization details you provide when you apply for early access or create an account.",
        "Product data: the KPIs, goals, and performance data you or your organization enter into Treqlio in order to use the platform.",
        "Usage data: how you interact with Treqlio (pages visited, features used, and general device and browser information), collected to keep the product reliable and to understand what's actually being used.",
      ],
    },
    {
      heading: "How we use information",
      body: [
        "To provide, maintain, and improve the Treqlio platform.",
        "To communicate with you about your account, early-access status, and material changes to the service.",
        "To understand product usage in aggregate, so we can prioritize what to build next.",
        "To detect, investigate, and prevent fraud, abuse, or security incidents.",
      ],
    },
    {
      heading: "How we share information",
      body: [
        "We do not sell personal information.",
        "We share information with service providers who help us operate Treqlio (for example, hosting and email delivery) under agreements that limit their use of it to providing that service.",
        "We may disclose information if required by law, or to protect the rights, property, or safety of Treqlio, our users, or the public.",
        "If Treqlio is involved in a merger, acquisition, or asset sale, information may be transferred as part of that transaction; we'll notify you before it becomes subject to a different privacy policy.",
      ],
    },
    {
      heading: "Data retention",
      body: [
        "We retain account and product data for as long as your account is active, and for a reasonable period afterward in case you reactivate it or as required for legal, accounting, or security purposes.",
        "You can request deletion of your account and associated personal data at any time by contacting us. See Your rights below.",
      ],
    },
    {
      heading: "Security",
      body: [
        "We use industry-standard technical and organizational safeguards to protect information against unauthorized access, alteration, disclosure, or destruction. No method of transmission or storage is completely secure, and we cannot guarantee absolute security.",
      ],
    },
    {
      heading: "Your rights",
      body: [
        "Depending on where you live, you may have the right to access, correct, export, or delete the personal information we hold about you, and to object to or restrict certain processing.",
        "To exercise any of these rights, contact us at hello@treqlio.com. We'll respond within a reasonable timeframe and in accordance with applicable law.",
      ],
    },
    {
      heading: "Cookies",
      body: [
        "We use essential cookies required for the site and application to function, and limited analytics cookies to understand aggregate usage. We do not use cookies for third-party advertising.",
      ],
    },
    {
      heading: "Changes to this policy",
      body: [
        "We may update this policy as Treqlio evolves. If we make material changes, we'll notify users by email or through the product before the changes take effect.",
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
  lastUpdated,
  intro:
    "These terms govern your access to and use of Treqlio. By applying for early access, creating an account, or otherwise using Treqlio, you agree to these terms.",
  sections: [
    {
      heading: "Using Treqlio",
      body: [
        "Treqlio is a KPI and performance management platform. You may use it only in compliance with these terms and all applicable laws.",
        "You're responsible for the accuracy of the data your organization enters into Treqlio, and for maintaining the confidentiality of your account credentials.",
        "You must be at least 18 years old, or the age of legal majority in your jurisdiction, to create an account.",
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

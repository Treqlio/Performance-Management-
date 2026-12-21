# Treqlio

> Market-validation landing page for Treqlio, an HR-focused KPI management system.

## Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 19 |
| Build tool | Vite 6 (multi-page app, no client-side router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| Components | Shadcn/UI + Radix UI |
| Animation | Framer Motion |
| Icons | Lucide React |
| Theming | next-themes |

This is currently a static marketing site only — no backend, database, or
authentication. The dashboard/auth product is a future phase.

## Getting Started

```bash
cp .env.example .env.local
# fill in your values

npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Scripts

| Command | Action |
|---------|--------|
| `npm run dev` | Start dev server |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint errors |
| `npm run type-check` | TypeScript check |
| `npm run format` | Format with Prettier |

After committing a change to page copy in `src/content/`, run `npm run build` and commit `scripts/sitemap-dates.json`: builds with full git history fail while its sitemap dates are out of date.

## Pages

Five real, statically-generated pages — each its own Vite HTML entry point,
no client-side router:

| Route | Entry |
|-------|-------|
| `/` | `index.html` → `src/main.tsx` → `src/App.tsx` |
| `/about/` | `about/index.html` → `src/pages/about/` |
| `/contact/` | `contact/index.html` → `src/pages/contact/` |
| `/privacy/` | `privacy/index.html` → `src/pages/privacy/` |
| `/terms/` | `terms/index.html` → `src/pages/terms/` |
| 404 fallback | `404.html` → `src/pages/not-found/` |

## Privacy and consent

Google Tag Manager/GA4, Treqlio's own usage events and Microsoft Clarity run only after the visitor allows them in the consent banner (`src/components/consent/`). The choice is stored in `localStorage` as `treqlio_consent`.

- `src/utils/consent.ts`: the stored choice. Raise `CONSENT_VERSION` when an optional tool or its purpose changes, so everyone is asked again.
- `src/utils/optional-tags.ts`: loads the tags after consent, and clears their cookies when it's withdrawn. Never add a tracking tag anywhere else, and don't add new tags to the GTM container without updating the banner and privacy policy.
- `src/content/legal.ts`: the policies. Update `termsVersion` / `privacyVersion` with the text: they're stored with each registration.

## Folder Structure

```
index.html, about/, contact/, privacy/, terms/, 404.html   # HTML entries
src/
├── App.tsx, main.tsx      # Landing page entry
├── pages/                 # Secondary pages (about, contact, privacy, terms, not-found)
├── components/
│   ├── ui/                 # Base UI primitives (shadcn-compatible)
│   ├── layout/              # Header, footer, shared marketing layout
│   ├── marketing/            # Landing-page sections, article layout
│   ├── consent/              # Consent banner and privacy settings
│   └── providers/            # React context providers
├── config/                # Site config, navigation definitions
├── content/                # Page copy, structured as plain data
├── hooks/                  # Reusable React hooks
├── services/                # Mocked submission services (no backend yet)
├── styles/                  # Global CSS, design tokens, font bootstrap
├── types/                   # Domain type definitions (future product phase)
├── utils/                   # Helpers (cn, format, animations, analytics)
└── validations/              # Zod schemas
```

## Design Language

Primary color: Deep teal — brand anchor `#194a50` (`--color-teal-900`), sampled from the Treqlio logo; buttons and links use `#266f78` (`--color-primary`, `teal-700`). See `DESIGN_SYSTEM.md`.
Signal amber = achievement states AND the at-risk status ("Needs attention"); nothing else.
All design tokens are CSS custom properties, enabling runtime theming.

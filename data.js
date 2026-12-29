window.FLOWSHELF_CATEGORIES = [
  "All",
  "Lead Gen",
  "Content Ops",
  "Customer Support",
  "Coding & Dev",
  "Finance & Ops",
  "Study & Research"
];

window.FLOWSHELF_TOOLS = [
  {
    id: "make",
    name: "Make.com",
    category: "No-Code Automation",
    commission: "20–35% recurring (typical partner tier)",
    pricing: "Free tier available",
    summary: "Visual drag-and-drop scenarios connecting email, CRMs, spreadsheets, and LLM APIs.",
    urlKey: "make"
  },
  {
    id: "n8n",
    name: "n8n",
    category: "Open-Source Workflows",
    commission: "Partner / self-host community leads",
    pricing: "Free self-hosted",
    summary: "Node-based automation with AI agents, webhooks, and custom JavaScript/Python steps.",
    urlKey: "n8n"
  },
  {
    id: "supabase",
    name: "Supabase",
    category: "Database & Auth",
    commission: "Free tier for launch",
    pricing: "$0/mo commercial allowed",
    summary: "Postgres database, user auth, file storage, and Row Level Security for indie apps.",
    urlKey: "supabase"
  },
  {
    id: "cloudflare",
    name: "Cloudflare Pages",
    category: "Hosting & Edge",
    commission: "Free tier for launch",
    pricing: "$0/mo commercial allowed",
    summary: "Unlimited static bandwidth, HTTPS, global CDN, and free *.pages.dev URL.",
    urlKey: "cloudflare"
  },
  {
    id: "zapier",
    name: "Zapier",
    category: "App Connectors",
    commission: "Affiliate program eligible",
    pricing: "Free tier available",
    summary: "Fastest connector library for solo operators automating Gmail, Slack, and Sheets.",
    urlKey: "zapier"
  },
  {
    id: "notion",
    name: "Notion",
    category: "Knowledge & Docs",
    commission: "Up to 50% first-year affiliate",
    pricing: "Free personal tier",
    summary: "Organize SOPs, workflow libraries, prompt trackers, and content calendars in one hub.",
    urlKey: "notion"
  },
  {
    id: "gemini",
    name: "Gemini API",
    category: "AI Models",
    commission: "Pay-as-you-grow / free quota",
    pricing: "Free tier quota available",
    summary: "Fast multimodal inference for summarizing docs, classifying tickets, and extracting JSON.",
    urlKey: "gemini"
  }
];

window.FLOWSHELF_SEED_WORKFLOWS = [
  {
    id: "wf-lead-speed",
    title: "60-Second Inbound Lead Qualifier & CRM Router",
    summary:
      "Automatically score every website form inquiry, draft a tailored reply, tag urgency, and route hot leads to Slack or email before they cool off.",
    category: "Lead Gen",
    difficulty: "Beginner",
    timeSaved: "6 hrs/week",
    tier: "free",
    priceLabel: "Free",
    authorName: "Aarav Mehta",
    authorHandle: "@aaravbuilds",
    authorRole: "Automation Builder",
    createdAt: "2026-12-27T09:15:00Z",
    votes: 142,
    saves: 89,
    tools: ["make", "gemini", "notion"],
    steps: [
      "Capture webform submission via webhook (name, company, message, budget).",
      "Send payload to Gemini API with strict JSON rubric (score 1-10, intent, next action).",
      "Save scored record in Notion CRM database and tag Hot / Warm / Low.",
      "Send personalized draft reply for one-click approval (never auto-send cold pricing)."
    ],
    promptTemplate: `You are a B2B inbound lead qualifier.
Given the inquiry below, return ONLY valid JSON:
{
  "score": 1-10,
  "segment": "hot" | "warm" | "low",
  "pain_point": "one concise sentence",
  "recommended_reply": "friendly 3-sentence response asking 1 qualifying question"
}
Inquiry: {{form_message}}
Company: {{company_name}}`,
    affiliateNote: "Uses Make.com free tier + Gemini API free quota + Notion free workspace.",
    reports: 0,
    status: "active",
    comments: [
      {
        id: "c-101",
        author: "Maya Lin",
        handle: "@mayalinhq",
        text: "Adding the one-click approval step saved us from an awkward automated quote on a custom enterprise ask.",
        createdAt: "2026-12-27T14:20:00Z"
      },
      {
        id: "c-102",
        author: "Rohan K.",
        handle: "@rohanops",
        text: "Swapped Notion for Supabase after 1,500 rows—works with the exact same JSON output.",
        createdAt: "2026-12-28T06:05:00Z"
      }
    ]
  },
  {
    id: "wf-content-repurpose",
    title: "1-to-7 Weekly Content Repurposing Engine",
    summary:
      "Turn a single voice note, newsletter, or YouTube transcript into a LinkedIn post, X thread, carousel outline, email teaser, and FAQ snippet.",
    category: "Content Ops",
    difficulty: "Beginner",
    timeSaved: "8 hrs/week",
    tier: "free",
    priceLabel: "Free",
    authorName: "Nadia Kapoor",
    authorHandle: "@nadiacreates",
    authorRole: "Creator Ops",
    createdAt: "2026-12-26T16:40:00Z",
    votes: 198,
    saves: 134,
    tools: ["n8n", "gemini", "notion"],
    steps: [
      "Drop raw audio transcript or rough draft into a Notion 'Inbox' page.",
      "Trigger n8n workflow when status changes to 'Repurpose'.",
      "Run structured extraction prompt to pull 3 contrarian insights, 1 story, and 1 checklist.",
      "Generate platform-native drafts without corporate filler and queue in a review table."
    ],
    promptTemplate: `Convert the source transcript into practical, zero-fluff assets:
1) 1 LinkedIn post (max 150 words, hook + 3 bullets + specific question)
2) 1 5-post thread outline
3) 3 short-form video hooks (under 10 words each)
4) 1 searchable FAQ Q&A pair
Keep the author's tone direct and concrete. Avoid hype words.
Source: {{transcript}}`,
    affiliateNote: "Self-hosted n8n or free Notion template workflow.",
    reports: 0,
    status: "active",
    comments: [
      {
        id: "c-201",
        author: "Dev Patel",
        handle: "@devp_ai",
        text: "The 'avoid hype words' constraint makes a massive difference in output readability.",
        createdAt: "2026-12-27T08:11:00Z"
      }
    ]
  },
  {
    id: "wf-support-triage",
    title: "Zero-Cost Support Ticket Triage & Macro Drafter",
    summary:
      "Classify incoming emails by billing, bug, or feature request, attach matching help-doc links, and pre-draft calm, accurate responses.",
    category: "Customer Support",
    difficulty: "Intermediate",
    timeSaved: "5 hrs/week",
    tier: "pro",
    priceLabel: "$9/mo Pro",
    authorName: "Elena Torres",
    authorHandle: "@elenasupport",
    authorRole: "Head of Ops",
    createdAt: "2026-12-25T11:10:00Z",
    votes: 116,
    saves: 77,
    tools: ["zapier", "gemini", "supabase"],
    steps: [
      "Watch shared support inbox label using Gmail + Zapier free tier.",
      "Match ticket text against your top 15 FAQ snippets stored in Supabase.",
      "Return category, priority (P1/P2/P3), refund risk boolean, and suggested draft.",
      "Auto-create draft reply in Gmail so a human approves refunds and edge cases."
    ],
    promptTemplate: `Classify this customer message against the FAQ snippets provided.
Return JSON: {"category":"billing|bug|feature|other","priority":"P1|P2|P3","refund_risk":bool,"draft":"empathetic reply grounded ONLY in provided FAQs; say you are escalating if unsure"}.
Message: {{email_body}}
FAQs: {{matched_faqs}}`,
    affiliateNote: "Pro blueprint includes SQL FAQ matcher & Gmail draft formatting guide.",
    reports: 0,
    status: "active",
    comments: []
  },
  {
    id: "wf-pr-reviewer",
    title: "Automated Pull Request Summary & Risk Checklist",
    summary:
      "Run a free GitHub Action on every PR to summarize changed modules, flag missing tests or exposed secrets, and post a crisp reviewer checklist.",
    category: "Coding & Dev",
    difficulty: "Intermediate",
    timeSaved: "4 hrs/week",
    tier: "free",
    priceLabel: "Free",
    authorName: "Karthik Nair",
    authorHandle: "@karthikships",
    authorRole: "Indie Engineer",
    createdAt: "2026-12-28T07:30:00Z",
    votes: 164,
    saves: 112,
    tools: ["cloudflare", "supabase", "gemini"],
    steps: [
      "Trigger GitHub Actions on pull_request (opened, synchronize) using free repo minutes.",
      "Extract git diff stat + changed file list (cap diff tokens to stay inside free quota).",
      "Ask Gemini API to highlight auth/RLS changes, hardcoded keys, and missing edge tests.",
      "Post a single updated PR comment with a pass/review checklist."
    ],
    promptTemplate: `Review this git diff for a production web app:
- Flag any hardcoded secrets, missing input escaping (XSS), or missing auth/RLS checks.
- List the 3 highest-value manual tests a reviewer should run.
- Output concise markdown bullets under 180 words.
Diff: {{git_diff}}`,
    affiliateNote: "Runs completely on GitHub Actions free minutes.",
    reports: 0,
    status: "active",
    comments: [
      {
        id: "c-301",
        author: "Samira V.",
        handle: "@samiracodes",
        text: "Pairing this with Cloudflare Pages preview URLs makes solo QA super fast.",
        createdAt: "2026-12-28T13:45:00Z"
      }
    ]
  },
  {
    id: "wf-invoice-extract",
    title: "Receipt & Invoice PDF-to-Spreadsheet Tracker",
    summary:
      "Drop vendor PDFs or phone photos into one folder, extract date, vendor, tax amount, and total into clean CSV rows for monthly bookkeeping.",
    category: "Finance & Ops",
    difficulty: "Beginner",
    timeSaved: "3.5 hrs/week",
    tier: "pro",
    priceLabel: "$9/mo Pro",
    authorName: "David Okafor",
    authorHandle: "@davidops",
    authorRole: "Fractional COO",
    createdAt: "2026-12-24T19:00:00Z",
    votes: 95,
    saves: 68,
    tools: ["make", "gemini", "notion"],
    steps: [
      "Watch a dedicated cloud drive folder for new PDF/JPG receipts.",
      "Send file to a multimodal LLM prompt extracting structured tax/line-item fields.",
      "Append verified row to Notion expense tracker or Google Sheet; flag unreadable scans.",
      "Email a weekly Friday reconciliation digest with total spend by category."
    ],
    promptTemplate: `Extract receipt fields as strict JSON. Use null if unreadable—never guess numbers.
{
  "vendor": string,
  "invoice_date": "YYYY-MM-DD",
  "currency": string,
  "subtotal": number,
  "tax": number,
  "total": number,
  "confidence": "high|medium|low"
}`,
    affiliateNote: "Pro tier adds GST/VAT anomaly flagging rules and monthly export script.",
    reports: 0,
    status: "active",
    comments: []
  },
  {
    id: "wf-study-digest",
    title: "PDF Lecture & Textbook to Exam Flashcard Pack",
    summary:
      "Convert dense university slide decks or PDFs into unit-wise formula sheets, worked numericals checklist, and spaced-repetition Q&A cards.",
    category: "Study & Research",
    difficulty: "Beginner",
    timeSaved: "5 hrs/week",
    tier: "free",
    priceLabel: "Free",
    authorName: "Priya Sharma",
    authorHandle: "@priyastudies",
    authorRole: "MBA Student",
    createdAt: "2026-12-29T04:10:00Z",
    votes: 221,
    saves: 173,
    tools: ["gemini", "notion"],
    steps: [
      "Group slides cleanly by unit (Unit 1 through Unit 5) before summarizing.",
      "Extract key definitions (2-mark style), frameworks (10-mark), and numerical formulas.",
      "Flag any topic appearing in past odd/even question papers with priority stars.",
      "Export clean markdown table directly into Notion or Anki."
    ],
    promptTemplate: `Turn this lecture unit into exam-ready study notes:
1) 10 concise 2-mark definitions (under 25 words each)
2) 3 structured 10-mark outlines with real examples
3) Every formula + variable meaning + unit
4) 5 likely numerical practice traps
Source: {{unit_text}}`,
    affiliateNote: "Built for students on 100% free tiers (Gemini + Notion).",
    reports: 0,
    status: "active",
    comments: [
      {
        id: "c-401",
        author: "Aarav Mehta",
        handle: "@aaravbuilds",
        text: "Splitting 2-mark definitions from 10-mark frameworks is actually genius for exam prep.",
        createdAt: "2026-12-29T06:50:00Z"
      }
    ]
  },
  {
    id: "wf-keepalive-ops",
    title: "Zero-Downtime Supabase Free-Tier Keepalive & Backup",
    summary:
      "Prevent Supabase free-tier projects from pausing after 7 days of inactivity and save a weekly JSON snapshot to GitHub artifacts automatically.",
    category: "Coding & Dev",
    difficulty: "Beginner",
    timeSaved: "2 hrs/month",
    tier: "free",
    priceLabel: "Free",
    authorName: "Tomasz Kowalski",
    authorHandle: "@tomaszdev",
    authorRole: "Solo Founder",
    createdAt: "2026-12-23T12:00:00Z",
    votes: 179,
    saves: 146,
    tools: ["supabase", "cloudflare"],
    steps: [
      "Add GitHub repository secrets for SUPABASE_URL and SUPABASE_ANON_KEY.",
      "Schedule a lightweight cron workflow every 3 days querying /rest/v1/workflows?select=id&limit=1.",
      "Log HTTP status code so failed pings notify you before the 7-day pause window.",
      "Included directly in this repository inside .github/workflows/supabase-keepalive.yml."
    ],
    promptTemplate: `name: Supabase Keepalive
on:
  schedule:
    - cron: "0 6 */3 * *"
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Query public read endpoint
        run: |
          curl --fail -sS "$SUPABASE_URL/rest/v1/workflows?select=id&limit=1" \\
            -H "apikey: $SUPABASE_ANON_KEY"`,
    affiliateNote: "Zero cost—runs inside GitHub Actions free allowance.",
    reports: 0,
    status: "active",
    comments: []
  },
  {
    id: "wf-sponsor-crm",
    title: "Automated Affiliate Link Health & Disclosure Checker",
    summary:
      "Check weekly that every recommended SaaS affiliate link returns HTTP 200, track top-clicked tools, and verify FTC affiliate disclosure visibility.",
    category: "Finance & Ops",
    difficulty: "Intermediate",
    timeSaved: "3 hrs/month",
    tier: "free",
    priceLabel: "Free",
    authorName: "Hannah Brooks",
    authorHandle: "@hannahgrowth",
    authorRole: "Indie Publisher",
    createdAt: "2026-12-22T15:30:00Z",
    votes: 88,
    saves: 61,
    tools: ["cloudflare", "make"],
    steps: [
      "Keep every affiliate destination centralized in config.js instead of scattered links.",
      "Run a weekly HTTP HEAD check to detect broken redirects or expired programs.",
      "Log outbound click events locally or in Supabase to spot highest-intent tools.",
      "Keep transparent disclosure visible alongside every monetized tool card."
    ],
    promptTemplate: `Audit these outbound tool URLs and report:
- Broken/404 links
- Redirect chains longer than 2 hops
- Missing affiliate disclosure text near commercial cards
URLs: {{url_list}}`,
    affiliateNote: "Helps protect recurring SaaS affiliate revenue with zero paid monitoring.",
    reports: 0,
    status: "active",
    comments: []
  }
];

window.FLOWSHELF_REVENUE_CHECKLIST = [
  {
    id: "chk-github",
    title: "Push code to a free GitHub repository",
    detail: "Version control + free GitHub Actions CI/CD and scheduled keepalive cron.",
    cost: "$0"
  },
  {
    id: "chk-cloudflare",
    title: "Connect repo to Cloudflare Pages",
    detail: "Commercial use allowed on $0 tier. Includes HTTPS and a free *.pages.dev URL.",
    cost: "$0"
  },
  {
    id: "chk-supabase",
    title: "Create free Supabase project & run schema.sql",
    detail: "Commercial use allowed (500 MB DB, 50k MAUs). Paste URL + anon key into config.js.",
    cost: "$0"
  },
  {
    id: "chk-affiliate",
    title: "Apply to 2–3 recurring SaaS affiliate programs",
    detail: "Start with tools your workflows genuinely use (Make, Notion, Zapier, etc.) and update config.js.",
    cost: "$0"
  },
  {
    id: "chk-payout",
    title: "Attach Ko-fi, Stripe Payment Link, or Lemon Squeezy",
    detail: "No monthly fee—only a per-transaction cut when users tip or unlock Pro blueprints.",
    cost: "$0 upfront"
  },
  {
    id: "chk-legal",
    title: "Publish Terms, Privacy Policy & affiliate disclosure",
    detail: "Required before collecting user emails, payments, or running affiliate links.",
    cost: "$0"
  }
];

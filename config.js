/**
 * FlowShelf configuration (strictly $0/month stack: Cloudflare Pages + Supabase).
 *
 * Out of the box, the app runs in local Demo Mode using localStorage so you can
 * test everything immediately with zero accounts or API keys.
 *
 * To go live with real multi-user accounts and database persistence:
 * 1. Create a free Supabase project at https://supabase.com
 * 2. Run supabase/schema.sql inside Supabase SQL Editor
 * 3. Paste your Project URL and Publishable/Anon Key below (both are public client values)
 */
window.FLOWSHELF_CONFIG = {
  brandName: "FlowShelf",
  tagline: "Practical AI Workflows & Automation",
  siteUrl: "", // e.g. "https://flowshelf.pages.dev"

  // Leave blank to run in local Demo Mode
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Zero-upfront monetization links (leave blank to show setup placeholders)
  monetization: {
    tipJarUrl: "", // e.g. "https://ko-fi.com/yourhandle"
    proMembershipUrl: "", // e.g. "https://yourstore.lemonsqueezy.com/checkout/..."
    proPriceLabel: "$9/mo",
    marketplaceFeePercent: 10,
    disclosureText:
      "Some tool links are affiliate referrals. Using them costs you nothing extra and helps keep FlowShelf free."
  },

  // Configurable affiliate destination URLs for the Tools directory
  affiliateLinks: {
    make: "https://www.make.com/",
    n8n: "https://n8n.io/",
    supabase: "https://supabase.com/",
    cloudflare: "https://www.cloudflare.com/pages/",
    zapier: "https://zapier.com/",
    notion: "https://www.notion.so/",
    gemini: "https://ai.google.dev/"
  }
};

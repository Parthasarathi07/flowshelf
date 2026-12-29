/**
 * FlowShelf configuration (strictly $0/month stack: Cloudflare Pages + Supabase).
 *
 * Connected to your live Supabase project (ap-south-1).
 * The publishable key below is intentionally public for browser clients;
 * all write permissions are enforced by Postgres Row Level Security (RLS).
 * NEVER put your service_role or sb_secret_ key in client code.
 */
window.FLOWSHELF_CONFIG = {
  brandName: "FlowShelf",
  tagline: "Practical AI Workflows & Automation",
  siteUrl: "https://flowshelf-c7m.pages.dev",

  // Live Supabase project (flowshelf, ap-south-1)
  supabaseUrl: "https://jhdmcqwmncdihnttgsbh.supabase.co",
  supabaseAnonKey: "sb_publishable_3p3vewPH9n5ARSUL2Dg6aQ_D6or2npw",

  // Zero-upfront monetization links (paste free referral/checkout URLs anytime)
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
    make: "https://www.make.com/en/register?pc=vipeakin",
    n8n: "https://n8n.io/",
    supabase: "https://supabase.com/",
    cloudflare: "https://www.cloudflare.com/pages/",
    zapier: "https://zapier.com/",
    notion: "https://www.notion.so/",
    gemini: "https://ai.google.dev/"
  }
};

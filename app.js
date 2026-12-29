(function () {
  "use strict";

  const CFG = window.FLOWSHELF_CONFIG || {};
  const CATEGORIES = window.FLOWSHELF_CATEGORIES || ["All"];
  const TOOLS = window.FLOWSHELF_TOOLS || [];
  const SEED = window.FLOWSHELF_SEED_WORKFLOWS || [];
  const CHECKLIST = window.FLOWSHELF_REVENUE_CHECKLIST || [];
  const STORAGE_KEY = "flowshelf_state_v2";

  const SUPA_URL = String(CFG.supabaseUrl || "").trim().replace(/\/+$/, "");
  const SUPA_KEY = String(CFG.supabaseAnonKey || "").trim();
  const isLiveSupabase = Boolean(SUPA_URL && SUPA_KEY && /^https:\/\/.+/.test(SUPA_URL));

  function safeUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRelative(iso) {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "recently";
    const diffHours = Math.round((Date.now() - dt.getTime()) / 36e5);
    if (diffHours < 1) return "just now";
    if (diffHours < 24) return diffHours + "h ago";
    const days = Math.round(diffHours / 24);
    return days + "d ago";
  }

  function initials(name) {
    return String(name || "B")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("");
  }

  function loadState() {
    const fallback = {
      workflows: JSON.parse(JSON.stringify(SEED)),
      votedIds: [],
      savedIds: [],
      followedHandles: ["@aaravbuilds"],
      checklistDone: ["chk-github", "chk-cloudflare", "chk-supabase"],
      newsletterEmails: [],
      theme: "light",
      user: { name: "Guest Builder", handle: "@guest", role: "Explorer" },
      session: null
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        workflows: Array.isArray(parsed.workflows) && parsed.workflows.length ? parsed.workflows : fallback.workflows,
        user: parsed.user || fallback.user,
        session: parsed.session || null
      };
    } catch {
      return fallback;
    }
  }

  let state = loadState();
  let ui = {
    view: "feed",
    category: "All",
    sort: "trending",
    query: "",
    syncStatus: isLiveSupabase ? "connecting" : "demo",
    authTab: "signin"
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function showToast(msg) {
    const stack = document.getElementById("toastStack");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function isSignedIn() {
    return Boolean(state.session && state.session.access_token && state.session.user && state.session.user.id);
  }

  function supaHeaders(useUserToken) {
    const h = {
      apikey: SUPA_KEY,
      "Content-Type": "application/json"
    };
    if (useUserToken && isSignedIn()) {
      h.Authorization = "Bearer " + state.session.access_token;
    } else {
      h.Authorization = "Bearer " + SUPA_KEY;
    }
    return h;
  }

  async function supaFetch(path, opts) {
    const options = opts || {};
    const res = await fetch(SUPA_URL + path, {
      ...options,
      headers: {
        ...supaHeaders(Boolean(options.auth)),
        ...(options.headers || {})
      }
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || ("HTTP " + res.status);
      const err = new Error(String(msg));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function refreshSessionIfNeeded() {
    if (!isLiveSupabase || !state.session || !state.session.refresh_token) return;
    const expiresAt = Number(state.session.expires_at || 0);
    if (expiresAt && Date.now() / 1000 < expiresAt - 60) return;
    try {
      const refreshed = await supaFetch("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: state.session.refresh_token })
      });
      state.session = {
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + Number(refreshed.expires_in || 3600),
        user: refreshed.user
      };
      saveState();
    } catch {
      state.session = null;
      state.user = { name: "Guest Builder", handle: "@guest", role: "Explorer" };
      saveState();
    }
  }

  async function loadUserProfileAndFlags() {
    if (!isLiveSupabase || !isSignedIn()) return;
    const uid = state.session.user.id;
    try {
      const profiles = await supaFetch(
        "/rest/v1/profiles?id=eq." + encodeURIComponent(uid) + "&select=id,handle,display_name,role_title",
        { auth: true }
      );
      if (Array.isArray(profiles) && profiles[0]) {
        state.user = {
          name: profiles[0].display_name,
          handle: profiles[0].handle,
          role: profiles[0].role_title || "Builder"
        };
      }
      const [votes, marks] = await Promise.all([
        supaFetch("/rest/v1/workflow_votes?select=workflow_id", { auth: true }),
        supaFetch("/rest/v1/bookmarks?select=workflow_id", { auth: true })
      ]);
      state.votedIds = Array.isArray(votes) ? votes.map((v) => v.workflow_id) : [];
      state.savedIds = Array.isArray(marks) ? marks.map((m) => m.workflow_id) : [];
      saveState();
    } catch {
      // keep existing local state
    }
  }

  async function syncFromSupabase() {
    if (!isLiveSupabase) return;
    await refreshSessionIfNeeded();
    try {
      const [wfRows, cmtRows] = await Promise.all([
        supaFetch("/rest/v1/workflows?select=*&status=eq.active&order=created_at.desc&limit=100"),
        supaFetch("/rest/v1/comments?select=*&order=created_at.asc&limit=500")
      ]);
      const cmtsByWf = new Map();
      if (Array.isArray(cmtRows)) {
        cmtRows.forEach((c) => {
          const arr = cmtsByWf.get(c.workflow_id) || [];
          arr.push({
            id: c.id,
            author: c.author_name,
            handle: c.author_handle,
            text: c.body,
            createdAt: c.created_at
          });
          cmtsByWf.set(c.workflow_id, arr);
        });
      }
      if (Array.isArray(wfRows)) {
        state.workflows = wfRows.map((r) => ({
          id: r.id,
          title: r.title,
          summary: r.summary,
          category: r.category,
          difficulty: r.difficulty || "Beginner",
          timeSaved: r.time_saved || "3 hrs/week",
          tier: r.tier || "free",
          priceLabel: r.price_label || (r.tier === "pro" ? "Pro" : "Free"),
          authorName: r.author_name || "Builder",
          authorHandle: r.author_handle || "@builder",
          authorRole: r.author_role || "Community Builder",
          createdAt: r.created_at,
          votes: Number(r.votes_count || 0),
          saves: Number(r.saves_count || 0),
          tools: Array.isArray(r.tools) ? r.tools : [],
          steps: Array.isArray(r.steps) ? r.steps : [],
          promptTemplate: r.prompt_template || "",
          affiliateNote: r.affiliate_note || "",
          reports: Number(r.reports_count || 0),
          status: r.status || "active",
          comments: cmtsByWf.get(r.id) || []
        }));
      }
      await loadUserProfileAndFlags();
      ui.syncStatus = "live";
      saveState();
      renderAll();
    } catch {
      ui.syncStatus = "offline";
      renderHeaderAndSidebar();
      showToast("Couldn't reach Supabase — showing cached workflows.");
    }
  }

  function ensureSignedInForWrite(actionName) {
    if (!isLiveSupabase || isSignedIn()) return true;
    showToast("Sign in (free) to " + actionName + ".");
    openAuthModal("signin");
    return false;
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme || "light");
    const icon = document.getElementById("themeIcon");
    if (icon) {
      icon.innerHTML =
        state.theme === "dark"
          ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>'
          : '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
    }
  }

  function renderHeaderAndSidebar() {
    document.getElementById("brandName").textContent = CFG.brandName || "FlowShelf";
    const modePill = document.getElementById("modePill");
    const modeLabel = document.getElementById("modeLabel");
    if (isLiveSupabase && ui.syncStatus === "live") {
      modePill.classList.add("live");
      modeLabel.textContent = "Live Database";
      modePill.title = "Connected to live Supabase Postgres (" + SUPA_URL + ")";
    } else if (isLiveSupabase && ui.syncStatus === "connecting") {
      modePill.classList.remove("live");
      modeLabel.textContent = "Connecting...";
    } else {
      modePill.classList.remove("live");
      modeLabel.textContent = isLiveSupabase ? "Cached" : "Demo Mode";
    }

    const acctBtn = document.getElementById("accountBtn");
    if (isLiveSupabase) {
      acctBtn.textContent = isSignedIn() ? state.user.handle : "Sign in";
    } else {
      acctBtn.textContent = state.user && state.user.handle !== "@guest" ? state.user.handle : "Sign in";
    }

    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === ui.view);
    });
    document.getElementById("savedCountBadge").textContent = String(state.savedIds.length);
    const flaggedCount = state.workflows.filter((w) => (w.reports || 0) > 0 || w.status === "hidden").length;
    document.getElementById("flaggedCountBadge").textContent = String(flaggedCount);

    document.getElementById("categoryList").innerHTML = CATEGORIES.map((cat) => {
      const count =
        cat === "All"
          ? state.workflows.filter((w) => w.status === "active").length
          : state.workflows.filter((w) => w.status === "active" && w.category === cat).length;
      const activeClass = ui.view === "feed" && ui.category === cat ? " active" : "";
      return (
        '<button type="button" class="cat-btn' + activeClass + '" data-cat="' + esc(cat) + '"><span>' +
        esc(cat) + "</span><small>" + count + "</small></button>"
      );
    }).join("");
  }

  function filteredWorkflows(options) {
    const opts = options || {};
    let list = state.workflows.slice();
    if (!opts.includeFlagged) list = list.filter((w) => w.status === "active");
    if (opts.onlySaved) list = list.filter((w) => state.savedIds.includes(w.id));
    if (ui.view === "feed" && ui.category !== "All") list = list.filter((w) => w.category === ui.category);
    if (ui.query.trim()) {
      const q = ui.query.trim().toLowerCase();
      list = list.filter((w) =>
        [w.title, w.summary, w.category, w.authorName, w.authorHandle, (w.tools || []).join(" "), w.promptTemplate || ""]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }
    if (ui.sort === "free") list = list.filter((w) => w.tier === "free");
    else if (ui.sort === "pro") list = list.filter((w) => w.tier === "pro");

    if (ui.sort === "newest") list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (ui.sort === "saved") list.sort((a, b) => (b.saves || 0) - (a.saves || 0));
    else list.sort((a, b) => (b.votes || 0) - (a.votes || 0));
    return list;
  }

  function renderWorkflowCard(wf) {
    const voted = state.votedIds.includes(wf.id);
    const saved = state.savedIds.includes(wf.id);
    const toolNames = (wf.tools || []).slice(0, 3).map((tId) => {
      const t = TOOLS.find((x) => x.id === tId);
      return '<span class="chip">' + esc(t ? t.name : tId) + "</span>";
    }).join("");
    const tierChip =
      wf.tier === "pro"
        ? '<span class="chip pro">' + esc(wf.priceLabel || "Pro") + "</span>"
        : '<span class="chip free">Free</span>';
    const flagChip =
      wf.status === "hidden"
        ? '<span class="chip flagged">Auto-hidden (' + (wf.reports || 0) + " reports)</span>"
        : (wf.reports || 0) > 0
        ? '<span class="chip flagged">' + wf.reports + " report(s)</span>"
        : "";

    return (
      '<article class="wf-card" data-wf-id="' + esc(wf.id) + '">' +
      '<div class="vote-col">' +
      '<button type="button" class="vote-btn' + (voted ? " voted" : "") + '" data-action="vote" data-id="' + esc(wf.id) + '" aria-label="Upvote workflow">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5l7 10H5z"/></svg>' +
      "<span>" + esc(wf.votes) + "</span></button></div>" +
      '<div class="wf-content">' +
      '<div class="chip-row"><span class="chip cat">' + esc(wf.category) + "</span>" + tierChip +
      '<span class="chip">Saves ' + esc(wf.timeSaved) + "</span>" + toolNames + flagChip + "</div>" +
      '<h2 class="wf-title" data-action="open" data-id="' + esc(wf.id) + '">' + esc(wf.title) + "</h2>" +
      '<p class="wf-summary">' + esc(wf.summary) + "</p>" +
      '<div class="wf-footer"><div class="author-meta"><span class="avatar">' + esc(initials(wf.authorName)) +
      "</span><span><strong>" + esc(wf.authorName) + "</strong> · " + esc(wf.authorHandle) + " · " + esc(formatRelative(wf.createdAt)) +
      '</span></div><div class="card-actions">' +
      '<button type="button" class="mini-btn" data-action="open" data-id="' + esc(wf.id) + '">💬 ' + (wf.comments || []).length + "</button>" +
      '<button type="button" class="mini-btn' + (saved ? " active" : "") + '" data-action="save" data-id="' + esc(wf.id) + '">' + (saved ? "★ Saved" : "☆ Save") + "</button>" +
      '<button type="button" class="mini-btn" data-action="open" data-id="' + esc(wf.id) + '">Open →</button>' +
      "</div></div></div></article>"
    );
  }

  function renderFeedView(onlySaved) {
    const list = filteredWorkflows({ onlySaved: onlySaved });
    const hero = onlySaved
      ? '<div class="page-head"><h1>Saved Workflows</h1><p>Your bookmarked automation recipes and prompt packs.</p></div>'
      : '<div class="hero-banner"><div><h1>Practical AI Workflows &amp; Automation</h1>' +
        "<p>Discover tested blueprints, copy-ready prompts, and zero-cost automation stacks backed by a live Supabase database.</p></div>" +
        '<div class="hero-cta-group"><button type="button" class="btn btn-primary" id="heroShareBtn">+ Share Workflow</button>' +
        '<button type="button" class="btn btn-outline" data-view-inline="revenue">$0 Revenue Plan</button></div></div>';
    const sortBar =
      '<div class="sort-bar"><div class="tabs">' +
      [["trending","Trending"],["newest","Newest"],["saved","Most Saved"],["free","Free Only"],["pro","Pro Blueprints"]]
        .map(([k, l]) => '<button type="button" class="tab-btn' + (ui.sort === k ? " active" : "") + '" data-sort="' + k + '">' + l + "</button>")
        .join("") +
      '</div><span class="results-meta">' + list.length + " workflow" + (list.length === 1 ? "" : "s") +
      (ui.category !== "All" && !onlySaved ? " in " + esc(ui.category) : "") + "</span></div>";
    const cards = list.length
      ? '<div class="feed-list">' + list.map(renderWorkflowCard).join("") + "</div>"
      : '<div class="empty-state"><h3>No matching workflows</h3><p>Try clearing your search or share the first workflow in this topic.</p></div>';
    return hero + sortBar + cards;
  }

  function renderToolsView() {
    const disclosure = (CFG.monetization && CFG.monetization.disclosureText) || "Some links may be affiliate referrals.";
    const cards = TOOLS.map((tool) => {
      const dest = safeUrl((CFG.affiliateLinks && CFG.affiliateLinks[tool.urlKey]) || "");
      return (
        '<div class="info-card"><div class="chip-row"><span class="chip cat">' + esc(tool.category) +
        '</span><span class="chip free">' + esc(tool.pricing) + "</span></div><h3>" + esc(tool.name) +
        "</h3><p>" + esc(tool.summary) + '</p><div class="info-card-foot"><small style="color:var(--text-muted)">' +
        esc(tool.commission) + "</small>" +
        (dest ? '<a class="btn btn-sm btn-outline" href="' + esc(dest) + '" target="_blank" rel="noopener noreferrer sponsored">Visit →</a>' : "") +
        "</div></div>"
      );
    }).join("");
    return (
      '<div class="page-head"><h1>Recommended Tools &amp; Affiliate Hub</h1>' +
      "<p>Centralize every referral link inside <code>config.js</code> so you earn recurring commissions without adding ads or upfront costs.</p></div>" +
      '<div class="note-box"><strong>Affiliate disclosure:</strong> ' + esc(disclosure) + "</div>" +
      '<div class="cards-grid">' + cards + "</div>"
    );
  }

  function renderRevenueView() {
    const doneSet = new Set(state.checklistDone || []);
    const doneCount = CHECKLIST.filter((item) => doneSet.has(item.id)).length;
    const pct = Math.round((doneCount / Math.max(1, CHECKLIST.length)) * 100);
    const items = CHECKLIST.map((item) => {
      const checked = doneSet.has(item.id);
      return (
        '<label class="check-item' + (checked ? " done" : "") + '"><input type="checkbox" data-check-id="' + esc(item.id) + '"' + (checked ? " checked" : "") + ">" +
        '<div style="flex:1"><strong>' + esc(item.title) + '</strong><div style="font-size:13px;color:var(--text-secondary);margin-top:2px">' + esc(item.detail) + '</div></div>' +
        '<span class="chip free">' + esc(item.cost) + "</span></label>"
      );
    }).join("");
    const tipUrl = safeUrl(CFG.monetization && CFG.monetization.tipJarUrl);
    const proUrl = safeUrl(CFG.monetization && CFG.monetization.proMembershipUrl);
    return (
      '<div class="page-head"><h1>$0/Month Commercial Launch Plan</h1>' +
      "<p>Live on <strong>Cloudflare Pages</strong> + <strong>Supabase Postgres (ap-south-1)</strong> + <strong>GitHub Actions</strong>.</p>" +
      '<div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:' + pct + '%"></div></div>' +
      '<div style="font-size:12px;color:var(--text-muted);margin-top:6px">' + doneCount + " of " + CHECKLIST.length + " completed (" + pct + "%)</div></div>" +
      '<div class="checklist">' + items + "</div>" +
      '<div class="cards-grid">' +
      '<div class="info-card"><h3>1. Recurring SaaS Affiliates</h3><p>Add your referral URLs in <code>config.js</code> under <code>affiliateLinks</code>. Zero monthly cost—earns whenever builders sign up.</p></div>' +
      '<div class="info-card"><h3>2. Tip Jar / Donations</h3><p>Link a free Ko-fi or Buy Me a Coffee page in <code>config.js</code> (<code>monetization.tipJarUrl</code>).</p><div class="info-card-foot"><span class="chip">' + (tipUrl ? "Configured" : "Set in config.js") + "</span></div></div>" +
      '<div class="info-card"><h3>3. Pro Blueprints &amp; Marketplace</h3><p>Attach a Stripe Payment Link or Lemon Squeezy checkout (' + esc((CFG.monetization && CFG.monetization.marketplaceFeePercent) || 10) + '% marketplace cut on creator sales).</p><div class="info-card-foot"><span class="chip pro">' + (proUrl ? "Configured" : "Set in config.js") + "</span></div></div></div>" +
      '<div class="note-box"><strong>Reliability reminder:</strong> Supabase free tier allows commercial use, has no automated daily backups, and pauses after 7 days with zero requests (the repo includes <code>.github/workflows/supabase-keepalive.yml</code>—add <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> secrets in GitHub to keep it active automatically).</div>'
    );
  }

  function renderModerationView() {
    const flagged = state.workflows.filter((w) => (w.reports || 0) > 0 || w.status === "hidden");
    const body = flagged.length
      ? flagged.map((wf) =>
          '<div class="info-card"><div class="chip-row"><span class="chip flagged">' + esc(wf.reports || 0) + ' report(s)</span><span class="chip">' + esc(wf.status) + "</span></div><h3>" + esc(wf.title) + "</h3><p>" + esc(wf.summary) + '</p><div class="info-card-foot"><span class="chip">Review in Supabase Dashboard</span></div></div>'
        ).join("")
      : '<div class="empty-state"><h3>Queue is clean</h3><p>Workflows automatically hide after 3 distinct user reports via the Postgres trigger in <code>private.handle_new_report()</code>.</p></div>';
    return '<div class="page-head"><h1>Automated Moderation Queue</h1><p>Community reports increment flag counts and auto-hide entries at 3 reports until reviewed in Supabase.</p></div><div class="cards-grid">' + body + "</div>";
  }

  function renderMain() {
    const main = document.getElementById("mainContent");
    if (ui.view === "tools") main.innerHTML = renderToolsView();
    else if (ui.view === "revenue") main.innerHTML = renderRevenueView();
    else if (ui.view === "moderation") main.innerHTML = renderModerationView();
    else if (ui.view === "saved") main.innerHTML = renderFeedView(true);
    else main.innerHTML = renderFeedView(false);
  }

  function renderRightRail() {
    const activeWfs = state.workflows.filter((w) => w.status === "active");
    const totalVotes = activeWfs.reduce((s, w) => s + Number(w.votes || 0), 0);
    const proCount = activeWfs.filter((w) => w.tier === "pro").length;
    document.getElementById("statsGrid").innerHTML =
      '<div class="stat-box"><div class="stat-value">' + activeWfs.length + '</div><div class="stat-label">Workflows</div></div>' +
      '<div class="stat-box"><div class="stat-value">' + totalVotes + '</div><div class="stat-label">Upvotes</div></div>' +
      '<div class="stat-box"><div class="stat-value">' + (activeWfs.length - proCount) + '</div><div class="stat-label">Free Guides</div></div>' +
      '<div class="stat-box"><div class="stat-value">' + proCount + '</div><div class="stat-label">Pro Packs</div></div>';

    document.getElementById("railToolsList").innerHTML = TOOLS.slice(0, 4).map((t) => {
      const dest = safeUrl((CFG.affiliateLinks && CFG.affiliateLinks[t.urlKey]) || "");
      return '<div class="rail-tool"><div><strong>' + esc(t.name) + "</strong><small>" + esc(t.pricing) + "</small></div>" +
        (dest ? '<a class="btn btn-sm btn-outline" href="' + esc(dest) + '" target="_blank" rel="noopener noreferrer sponsored">Open</a>' : "") + "</div>";
    }).join("");
    document.getElementById("disclosureText").textContent = (CFG.monetization && CFG.monetization.disclosureText) || "";

    const byAuthor = new Map();
    activeWfs.forEach((w) => {
      const prev = byAuthor.get(w.authorHandle) || { name: w.authorName, handle: w.authorHandle, votes: 0 };
      prev.votes += Number(w.votes || 0);
      byAuthor.set(w.authorHandle, prev);
    });
    document.getElementById("buildersList").innerHTML = Array.from(byAuthor.values())
      .sort((a, b) => b.votes - a.votes).slice(0, 4).map((b) => {
        const following = state.followedHandles.includes(b.handle);
        return '<div class="builder-row"><div class="builder-info"><span class="avatar">' + esc(initials(b.name)) + "</span><div><strong>" + esc(b.name) + "</strong><small>" + esc(b.handle) + " · " + b.votes + ' pts</small></div></div><button type="button" class="btn btn-sm ' + (following ? "btn-primary" : "btn-outline") + '" data-follow="' + esc(b.handle) + '">' + (following ? "Following" : "Follow") + "</button></div>";
      }).join("");
  }

  function renderAll() {
    renderHeaderAndSidebar();
    renderMain();
    renderRightRail();
  }

  function openWorkflowModal(id) {
    const wf = state.workflows.find((w) => w.id === id);
    if (!wf) return;
    document.getElementById("detailMetaTop").innerHTML =
      '<span class="chip cat">' + esc(wf.category) + '</span><span class="chip">' + esc(wf.difficulty) + '</span><span class="chip">Saves ' + esc(wf.timeSaved) + "</span>" +
      (wf.tier === "pro" ? '<span class="chip pro">' + esc(wf.priceLabel || "Pro") + "</span>" : '<span class="chip free">Free</span>');
    document.getElementById("detailTitle").textContent = wf.title;
    const proUrl = safeUrl(CFG.monetization && CFG.monetization.proMembershipUrl);
    const tipUrl = safeUrl(CFG.monetization && CFG.monetization.tipJarUrl);
    const stepsHtml = (wf.steps || []).map((s) => "<li>" + esc(s) + "</li>").join("");
    const promptHtml = wf.promptTemplate
      ? wf.tier === "pro" && !proUrl
        ? '<div class="pro-lock-box"><div><strong>Pro Blueprint Preview</strong><div style="font-size:12.5px;color:var(--text-secondary)">Attach a free Lemon Squeezy or Stripe Payment Link in <code>config.js</code> to sell full templates.</div></div><button type="button" class="btn btn-sm btn-outline" id="copyPromptBtn">Copy Sample</button></div>'
        : '<div class="code-block-wrap"><div class="code-head"><span>Prompt / Blueprint</span><button type="button" class="btn btn-sm btn-outline" id="copyPromptBtn" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(255,255,255,0.2)">Copy</button></div><pre>' + esc(wf.promptTemplate) + "</pre></div>"
      : "";
    const commentsHtml = (wf.comments || []).length
      ? wf.comments.map((c) => '<div class="comment-item"><strong>' + esc(c.author) + '</strong> <small style="color:var(--text-muted)">' + esc(c.handle) + " · " + esc(formatRelative(c.createdAt)) + "</small><p>" + esc(c.text) + "</p></div>").join("")
      : '<p class="muted-sm">No notes yet. Share how you adapted this workflow.</p>';

    document.getElementById("detailBody").innerHTML =
      '<p style="margin:0;color:var(--text-secondary);font-size:14.5px">' + esc(wf.summary) + "</p>" +
      '<div class="chip-row" style="margin-top:12px"><span class="avatar">' + esc(initials(wf.authorName)) + '</span><span style="font-size:13px;color:var(--text-muted)">Built by <strong>' + esc(wf.authorName) + "</strong> (" + esc(wf.authorHandle) + ") · " + esc(formatRelative(wf.createdAt)) + "</span></div>" +
      '<div class="detail-section"><h4>Step-by-Step Recipe</h4><ol class="step-list">' + stepsHtml + "</ol></div>" +
      (promptHtml ? '<div class="detail-section"><h4>Template</h4>' + promptHtml + "</div>" : "") +
      '<div class="detail-section" style="display:flex;gap:8px;flex-wrap:wrap">' +
      (tipUrl ? '<a class="btn btn-sm btn-outline" href="' + esc(tipUrl) + '" target="_blank" rel="noopener noreferrer">Tip Builder</a>' : "") +
      (wf.tier === "pro" && proUrl ? '<a class="btn btn-sm btn-primary" href="' + esc(proUrl) + '" target="_blank" rel="noopener noreferrer">Unlock Pro (' + esc((CFG.monetization && CFG.monetization.proPriceLabel) || "$9/mo") + ")</a>" : "") +
      '<button type="button" class="btn btn-sm btn-danger" id="reportWfBtn">Flag / Report</button></div>' +
      '<div class="detail-section"><h4>Discussion (' + (wf.comments || []).length + ')</h4><form id="commentForm" class="inline-form"><input type="text" id="commentInput" required maxlength="500" placeholder="Add a tip, fix, or adaptation..."><button type="submit" class="btn btn-sm btn-primary">Post</button></form><div class="comment-list">' + commentsHtml + "</div></div>";

    document.getElementById("detailModal").hidden = false;
    const copyBtn = document.getElementById("copyPromptBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(wf.promptTemplate || "")
          .then(() => showToast("Prompt copied to clipboard"))
          .catch(() => showToast("Select and copy the snippet manually"));
      });
    }
    document.getElementById("reportWfBtn").addEventListener("click", async () => {
      if (!ensureSignedInForWrite("report a workflow")) return;
      if (isLiveSupabase) {
        try {
          await supaFetch("/rest/v1/reports", {
            method: "POST",
            auth: true,
            body: JSON.stringify({ workflow_id: wf.id, reporter_id: state.session.user.id, reason: "Spam" })
          });
          showToast("Report submitted.");
          closeModal("detailModal");
          await syncFromSupabase();
        } catch (err) {
          showToast(err.message.includes("duplicate") ? "You already reported this workflow." : err.message);
        }
        return;
      }
      wf.reports = (wf.reports || 0) + 1;
      if (wf.reports >= 3) wf.status = "hidden";
      saveState(); closeModal("detailModal"); renderAll();
      showToast("Reported (" + wf.reports + "/3)");
    });
    document.getElementById("commentForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!ensureSignedInForWrite("post a comment")) return;
      const text = document.getElementById("commentInput").value.trim();
      if (!text) return;
      if (isLiveSupabase) {
        try {
          const inserted = await supaFetch("/rest/v1/comments", {
            method: "POST",
            auth: true,
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              workflow_id: wf.id,
              author_id: state.session.user.id,
              author_name: state.user.name || "Builder",
              author_handle: state.user.handle || "@builder",
              body: text
            })
          });
          const row = Array.isArray(inserted) ? inserted[0] : null;
          wf.comments = wf.comments || [];
          wf.comments.push({
            id: row ? row.id : "c-" + Date.now(),
            author: state.user.name,
            handle: state.user.handle,
            text,
            createdAt: row ? row.created_at : new Date().toISOString()
          });
          saveState();
          openWorkflowModal(wf.id);
          renderRightRail();
          showToast("Comment saved to database");
        } catch (err) {
          showToast("Comment failed: " + err.message);
        }
        return;
      }
      wf.comments = wf.comments || [];
      wf.comments.push({ id: "c-" + Date.now(), author: state.user.name, handle: state.user.handle, text, createdAt: new Date().toISOString() });
      saveState(); openWorkflowModal(wf.id); renderRightRail();
    });
  }

  function openAuthModal(defaultTab) {
    if (defaultTab) ui.authTab = defaultTab;
    const body = document.getElementById("authModalBody");
    const title = document.getElementById("authModalTitle");

    if (isLiveSupabase && isSignedIn()) {
      title.textContent = "Your Builder Account";
      body.innerHTML =
        '<div class="form-stack">' +
        '<div class="note-box">Signed in as <strong>' + esc(state.session.user.email || state.user.handle) + '</strong></div>' +
        '<form id="profileForm" class="form-stack">' +
        '<label class="field"><span>Display Name</span><input id="profName" type="text" required maxlength="60" value="' + esc(state.user.name || "") + '"></label>' +
        '<label class="field"><span>Handle</span><input id="profHandle" type="text" required maxlength="30" value="' + esc(state.user.handle || "") + '"></label>' +
        '<label class="field"><span>Role</span><input id="profRole" type="text" maxlength="40" value="' + esc(state.user.role || "Builder") + '"></label>' +
        '<div class="form-actions"><button type="button" class="btn btn-danger" id="signOutBtn">Sign out</button><button type="submit" class="btn btn-primary">Save Profile</button></div>' +
        "</form></div>";
      document.getElementById("authModal").hidden = false;
      document.getElementById("signOutBtn").addEventListener("click", async () => {
        try { await supaFetch("/auth/v1/logout", { method: "POST", auth: true }); } catch {}
        state.session = null;
        state.votedIds = [];
        state.savedIds = [];
        state.user = { name: "Guest Builder", handle: "@guest", role: "Explorer" };
        saveState(); closeModal("authModal"); renderAll();
        showToast("Signed out");
      });
      document.getElementById("profileForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const rawHandle = document.getElementById("profHandle").value.trim().replace(/\s+/g, "");
        const handle = rawHandle.startsWith("@") ? rawHandle : "@" + rawHandle;
        const name = document.getElementById("profName").value.trim() || "Builder";
        const role = document.getElementById("profRole").value.trim() || "Builder";
        try {
          await supaFetch("/rest/v1/profiles", {
            method: "POST",
            auth: true,
            headers: { Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ id: state.session.user.id, handle, display_name: name, role_title: role })
          });
          state.user = { name, handle, role };
          saveState(); closeModal("authModal"); renderHeaderAndSidebar();
          showToast("Profile saved");
        } catch (err) {
          showToast("Profile update failed: " + err.message);
        }
      });
      return;
    }

    if (isLiveSupabase) {
      title.textContent = ui.authTab === "signup" ? "Create Free Account" : "Sign in to FlowShelf";
      body.innerHTML =
        '<div class="tabs" style="margin-bottom:14px">' +
        '<button type="button" class="tab-btn' + (ui.authTab === "signin" ? " active" : "") + '" id="tabSignIn">Sign in</button>' +
        '<button type="button" class="tab-btn' + (ui.authTab === "signup" ? " active" : "") + '" id="tabSignUp">Create account</button></div>' +
        '<form id="supaAuthForm" class="form-stack">' +
        (ui.authTab === "signup"
          ? '<label class="field"><span>Display Name</span><input id="authName" type="text" required maxlength="60" placeholder="Your name"></label>' +
            '<label class="field"><span>Handle</span><input id="authHandle" type="text" required maxlength="30" placeholder="@yourhandle"></label>'
          : "") +
        '<label class="field"><span>Email</span><input id="authEmail" type="email" required placeholder="you@example.com"></label>' +
        '<label class="field"><span>Password</span><input id="authPass" type="password" required minlength="6" placeholder="At least 6 characters"></label>' +
        '<div class="form-actions"><button type="button" class="btn btn-ghost" data-close-modal="authModal">Cancel</button>' +
        '<button type="submit" class="btn btn-primary">' + (ui.authTab === "signup" ? "Sign up free" : "Sign in") + "</button></div></form>";
      document.getElementById("authModal").hidden = false;
      document.getElementById("tabSignIn").addEventListener("click", () => openAuthModal("signin"));
      document.getElementById("tabSignUp").addEventListener("click", () => openAuthModal("signup"));
      document.getElementById("supaAuthForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("authEmail").value.trim();
        const password = document.getElementById("authPass").value;
        try {
          if (ui.authTab === "signup") {
            const name = document.getElementById("authName").value.trim() || "Builder";
            const rawHandle = document.getElementById("authHandle").value.trim().replace(/\s+/g, "");
            const handle = rawHandle.startsWith("@") ? rawHandle : "@" + rawHandle;
            const res = await supaFetch("/auth/v1/signup", {
              method: "POST",
              body: JSON.stringify({ email, password, data: { display_name: name, handle } })
            });
            if (res && res.access_token) {
              state.session = {
                access_token: res.access_token,
                refresh_token: res.refresh_token,
                expires_at: Math.floor(Date.now() / 1000) + Number(res.expires_in || 3600),
                user: res.user
              };
              await supaFetch("/rest/v1/profiles", {
                method: "POST",
                auth: true,
                headers: { Prefer: "resolution=merge-duplicates" },
                body: JSON.stringify({ id: res.user.id, handle, display_name: name, role_title: "Builder" })
              });
              state.user = { name, handle, role: "Builder" };
              saveState(); closeModal("authModal"); await syncFromSupabase();
              showToast("Account created & signed in!");
            } else {
              closeModal("authModal");
              showToast("Check your email to confirm your account, then sign in.");
            }
          } else {
            const res = await supaFetch("/auth/v1/token?grant_type=password", {
              method: "POST",
              body: JSON.stringify({ email, password })
            });
            state.session = {
              access_token: res.access_token,
              refresh_token: res.refresh_token,
              expires_at: Math.floor(Date.now() / 1000) + Number(res.expires_in || 3600),
              user: res.user
            };
            saveState(); closeModal("authModal"); await syncFromSupabase();
            showToast("Signed in!");
          }
        } catch (err) {
          showToast(err.message);
        }
      });
      return;
    }

    title.textContent = "Builder Profile";
    body.innerHTML =
      '<form id="profileForm" class="form-stack"><div class="note-box">Running in local <strong>Demo Mode</strong>.</div>' +
      '<label class="field"><span>Display Name</span><input id="profName" type="text" required maxlength="60" value="' + esc(state.user.name || "") + '"></label>' +
      '<label class="field"><span>Handle</span><input id="profHandle" type="text" required maxlength="30" value="' + esc(state.user.handle || "@builder") + '"></label>' +
      '<div class="form-actions"><button type="button" class="btn btn-ghost" data-close-modal="authModal">Close</button><button type="submit" class="btn btn-primary">Save</button></div></form>';
    document.getElementById("authModal").hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  function populateSubmitCategories() {
    document.getElementById("wfCategory").innerHTML = CATEGORIES.filter((c) => c !== "All")
      .map((c) => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarBackdrop").classList.remove("show");
  }

  function bindEvents() {
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.add("open");
      document.getElementById("sidebarBackdrop").classList.add("show");
    });
    document.getElementById("sidebarBackdrop").addEventListener("click", closeMobileSidebar);
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme(); saveState();
    });
    document.getElementById("newWorkflowBtn").addEventListener("click", () => {
      if (!ensureSignedInForWrite("publish a workflow")) return;
      document.getElementById("submitModal").hidden = false;
    });
    document.getElementById("accountBtn").addEventListener("click", () => openAuthModal());
    document.getElementById("searchInput").addEventListener("input", (e) => {
      ui.query = e.target.value;
      if (ui.view !== "feed" && ui.view !== "saved") ui.view = "feed";
      renderAll();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        e.preventDefault(); document.getElementById("searchInput").focus();
      } else if (e.key === "Escape") {
        ["detailModal", "submitModal", "authModal"].forEach(closeModal);
      }
    });
    document.body.addEventListener("click", async (e) => {
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) { closeModal(closeBtn.getAttribute("data-close-modal")); return; }
      if (e.target.classList.contains("modal-overlay")) { e.target.hidden = true; return; }
      const navBtn = e.target.closest("[data-view]");
      if (navBtn) { ui.view = navBtn.getAttribute("data-view"); closeMobileSidebar(); renderAll(); return; }
      const inlineView = e.target.closest("[data-view-inline]");
      if (inlineView) { ui.view = inlineView.getAttribute("data-view-inline"); renderAll(); return; }
      if (e.target.closest("#heroShareBtn")) {
        if (!ensureSignedInForWrite("publish a workflow")) return;
        document.getElementById("submitModal").hidden = false;
        return;
      }
      const catBtn = e.target.closest("[data-cat]");
      if (catBtn) { ui.view = "feed"; ui.category = catBtn.getAttribute("data-cat"); closeMobileSidebar(); renderAll(); return; }
      const sortBtn = e.target.closest("[data-sort]");
      if (sortBtn) { ui.sort = sortBtn.getAttribute("data-sort"); renderMain(); return; }
      const followBtn = e.target.closest("[data-follow]");
      if (followBtn) {
        const handle = followBtn.getAttribute("data-follow");
        const idx = state.followedHandles.indexOf(handle);
        if (idx >= 0) state.followedHandles.splice(idx, 1); else state.followedHandles.push(handle);
        saveState(); renderRightRail(); return;
      }
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.getAttribute("data-action");
      const id = actionEl.getAttribute("data-id");
      const wf = state.workflows.find((w) => w.id === id);
      if (!wf) return;

      if (action === "open") { openWorkflowModal(id); return; }

      if (action === "vote") {
        if (!ensureSignedInForWrite("upvote")) return;
        const already = state.votedIds.includes(id);
        if (isLiveSupabase) {
          try {
            if (already) {
              await supaFetch("/rest/v1/workflow_votes?workflow_id=eq." + encodeURIComponent(id) + "&user_id=eq." + encodeURIComponent(state.session.user.id), { method: "DELETE", auth: true });
              state.votedIds = state.votedIds.filter((x) => x !== id);
              wf.votes = Math.max(0, (wf.votes || 0) - 1);
            } else {
              await supaFetch("/rest/v1/workflow_votes", { method: "POST", auth: true, body: JSON.stringify({ workflow_id: id, user_id: state.session.user.id }) });
              state.votedIds.push(id);
              wf.votes = (wf.votes || 0) + 1;
            }
            saveState(); renderAll();
          } catch (err) { showToast(err.message); }
          return;
        }
        if (already) { state.votedIds = state.votedIds.filter((x) => x !== id); wf.votes = Math.max(0, wf.votes - 1); }
        else { state.votedIds.push(id); wf.votes += 1; }
        saveState(); renderAll();
      } else if (action === "save") {
        if (!ensureSignedInForWrite("save workflows")) return;
        const already = state.savedIds.includes(id);
        if (isLiveSupabase) {
          try {
            if (already) {
              await supaFetch("/rest/v1/bookmarks?workflow_id=eq." + encodeURIComponent(id) + "&user_id=eq." + encodeURIComponent(state.session.user.id), { method: "DELETE", auth: true });
              state.savedIds = state.savedIds.filter((x) => x !== id);
              wf.saves = Math.max(0, (wf.saves || 0) - 1);
              showToast("Removed from Saved");
            } else {
              await supaFetch("/rest/v1/bookmarks", { method: "POST", auth: true, body: JSON.stringify({ workflow_id: id, user_id: state.session.user.id }) });
              state.savedIds.push(id);
              wf.saves = (wf.saves || 0) + 1;
              showToast("Saved to your account");
            }
            saveState(); renderAll();
          } catch (err) { showToast(err.message); }
          return;
        }
        if (already) { state.savedIds = state.savedIds.filter((x) => x !== id); wf.saves = Math.max(0, wf.saves - 1); }
        else { state.savedIds.push(id); wf.saves += 1; }
        saveState(); renderAll();
      }
    });
    document.body.addEventListener("change", (e) => {
      const checkId = e.target.getAttribute && e.target.getAttribute("data-check-id");
      if (checkId) {
        const set = new Set(state.checklistDone || []);
        if (e.target.checked) set.add(checkId); else set.delete(checkId);
        state.checklistDone = Array.from(set);
        saveState(); renderMain();
      }
    });
    document.getElementById("submitWorkflowForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!ensureSignedInForWrite("publish a workflow")) return;
      const title = document.getElementById("wfTitle").value.trim();
      const summary = document.getElementById("wfSummary").value.trim();
      const category = document.getElementById("wfCategory").value;
      const difficulty = document.getElementById("wfDifficulty").value;
      const timeSaved = document.getElementById("wfTimeSaved").value.trim() || "3 hrs/week";
      const tier = document.getElementById("wfTier").value;
      const tools = document.getElementById("wfTools").value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      const steps = document.getElementById("wfSteps").value.split("\n").map((s) => s.replace(/^\d+[\).\s-]*/, "").trim()).filter(Boolean);
      const promptTemplate = document.getElementById("wfPrompt").value.trim();
      if (!title || !summary || !steps.length) { showToast("Please fill in title, summary, and at least one step."); return; }

      if (isLiveSupabase) {
        try {
          const rows = await supaFetch("/rest/v1/workflows", {
            method: "POST",
            auth: true,
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              author_id: state.session.user.id,
              author_name: state.user.name || "Builder",
              author_handle: state.user.handle || "@builder",
              author_role: state.user.role || "Builder",
              title, summary, category, difficulty,
              time_saved: timeSaved,
              tier,
              price_label: tier === "pro" ? (CFG.monetization && CFG.monetization.proPriceLabel) || "Pro" : "Free",
              tools, steps,
              prompt_template: promptTemplate
            })
          });
          e.target.reset(); closeModal("submitModal");
          ui.view = "feed"; ui.category = "All"; ui.sort = "newest";
          await syncFromSupabase();
          showToast("Published live to Supabase!");
          return rows;
        } catch (err) {
          showToast("Publish failed: " + err.message);
          return;
        }
      }
      state.workflows.unshift({
        id: "wf-" + Date.now(), title, summary, category, difficulty, timeSaved, tier,
        priceLabel: tier === "pro" ? "Pro" : "Free",
        authorName: state.user.name, authorHandle: state.user.handle, authorRole: state.user.role,
        createdAt: new Date().toISOString(), votes: 1, saves: 0, tools, steps, promptTemplate, reports: 0, status: "active", comments: []
      });
      saveState(); e.target.reset(); closeModal("submitModal");
      ui.view = "feed"; ui.category = "All"; ui.sort = "newest"; renderAll();
      showToast("Workflow published!");
    });
    document.getElementById("newsletterForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("newsletterEmail");
      const email = input.value.trim().toLowerCase();
      if (!email) return;
      if (isLiveSupabase) {
        try {
          await supaFetch("/rest/v1/newsletter_subscribers", {
            method: "POST",
            body: JSON.stringify({ email })
          });
          input.value = "";
          showToast("Subscribed to the weekly digest!");
        } catch (err) {
          showToast(err.message.includes("duplicate") ? "You're already subscribed!" : err.message);
        }
        return;
      }
      if (!state.newsletterEmails.includes(email)) { state.newsletterEmails.push(email); saveState(); }
      input.value = "";
      showToast("Subscribed!");
    });
  }

  populateSubmitCategories();
  applyTheme();
  bindEvents();
  renderAll();
  syncFromSupabase();
})();

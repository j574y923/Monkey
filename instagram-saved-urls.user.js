// ==UserScript==
// @name         Instagram Saved URLs
// @namespace    jesse.ig-saved-urls
// @version      1.0.0
// @description  Collect the URLs of every post in your Instagram Saved section (All posts or a collection).
// @match        https://www.instagram.com/*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==

(function () {
  "use strict";

  const APP_ID = "936619743392459"; // Instagram web app id, sent by instagram.com itself
  const PAGE_DELAY_MS = 900;
  const urls = new Map(); // code -> url, keeps save order
  let running = false;

  const isSavedPage = () => /^\/[^/]+\/saved(\/|$)/.test(location.pathname);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function urlFor(media) {
    const reel = media.product_type === "clips";
    return `https://www.instagram.com/${reel ? "reel" : "p"}/${media.code}/`;
  }

  function add(code, url) {
    if (code && !urls.has(code)) urls.set(code, url);
  }

  // Collection id from /<user>/saved/<name>/<id>/ ; "all-posts" or none = every saved post
  function collectionId() {
    const m = location.pathname.match(/^\/[^/]+\/saved\/[^/]+\/(\d+)/);
    return m ? m[1] : null;
  }

  // Fast path: the same JSON endpoint the Saved page calls, paged with max_id.
  async function viaApi(status) {
    const id = collectionId();
    const base = id
      ? `/api/v1/feed/collection/${id}/posts/`
      : "/api/v1/feed/saved/posts/";
    let maxId = "";
    for (let page = 1; ; page++) {
      const res = await fetch(base + (maxId ? `?max_id=${encodeURIComponent(maxId)}` : ""), {
        credentials: "include",
        headers: { "X-IG-App-ID": APP_ID, "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      for (const it of data.items || []) {
        const m = it.media || it;
        if (m && m.code) add(m.code, urlFor(m));
      }
      status(`API page ${page}: ${urls.size} posts`);
      if (!data.more_available || !data.next_max_id) return;
      maxId = data.next_max_id;
      await sleep(PAGE_DELAY_MS);
    }
  }

  // Fallback: scroll the grid and read links (the grid is virtualized, so read while scrolling).
  function scrape() {
    document.querySelectorAll('main a[href*="/p/"], main a[href*="/reel/"]').forEach((a) => {
      const m = a.getAttribute("href").match(/\/(p|reel)\/([\w-]+)/);
      if (m) add(m[2], `https://www.instagram.com/${m[1]}/${m[2]}/`);
    });
  }

  async function viaScroll(status) {
    let idle = 0;
    let last = -1;
    while (idle < 6) {
      scrape();
      window.scrollTo(0, document.documentElement.scrollHeight);
      await sleep(1500);
      scrape();
      idle = urls.size === last ? idle + 1 : 0;
      last = urls.size;
      status(`Scrolling: ${urls.size} posts`);
    }
  }

  // ---------- UI ----------
  const css = `
    #igsu-btn{position:fixed;right:12px;bottom:80px;z-index:99999;padding:10px 14px;border:0;border-radius:22px;
      background:#0095f6;color:#fff;font:600 14px -apple-system,sans-serif;box-shadow:0 2px 8px #0005}
    #igsu-panel{position:fixed;inset:10% 4%;z-index:100000;background:#fff;color:#000;border-radius:12px;padding:12px;
      display:flex;flex-direction:column;gap:8px;font:14px -apple-system,sans-serif;box-shadow:0 4px 24px #0008}
    #igsu-panel textarea{flex:1;width:100%;font:12px ui-monospace,monospace;box-sizing:border-box}
    #igsu-panel .row{display:flex;gap:6px;flex-wrap:wrap}
    #igsu-panel button{flex:1;padding:9px;border:0;border-radius:8px;background:#efefef;font-weight:600}
    @media (prefers-color-scheme: dark){#igsu-panel{background:#262626;color:#fff}#igsu-panel button{background:#3a3a3a;color:#fff}
      #igsu-panel textarea{background:#121212;color:#fff}}`;

  function ensureUi() {
    if (!document.getElementById("igsu-style")) {
      const s = document.createElement("style");
      s.id = "igsu-style";
      s.textContent = css;
      document.head.appendChild(s);
    }
    let btn = document.getElementById("igsu-btn");
    if (isSavedPage() && !btn) {
      btn = document.createElement("button");
      btn.id = "igsu-btn";
      btn.textContent = "Get saved URLs";
      btn.onclick = start;
      document.body.appendChild(btn);
    } else if (!isSavedPage() && btn && !running) {
      btn.remove();
    }
  }

  function showPanel() {
    document.getElementById("igsu-panel")?.remove();
    const text = [...urls.values()].join("\n");
    const p = document.createElement("div");
    p.id = "igsu-panel";
    p.innerHTML = `<b>${urls.size} saved post URLs</b><textarea readonly></textarea>
      <div class="row"><button data-a="copy">Copy</button><button data-a="share">Share / Save</button>
      <button data-a="dl">Download .txt</button><button data-a="close">Close</button></div>`;
    const ta = p.querySelector("textarea");
    ta.value = text;
    p.onclick = async (e) => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === "copy") {
        try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied ✓"; }
        catch { ta.focus(); ta.setSelectionRange(0, text.length); document.execCommand("copy"); e.target.textContent = "Copied ✓"; }
      } else if (a === "share") {
        const file = new File([text], "instagram-saved.txt", { type: "text/plain" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
        else await navigator.share({ text }).catch(() => {});
      } else if (a === "dl") {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
        link.download = "instagram-saved.txt";
        link.click();
      } else if (a === "close") {
        p.remove();
      }
    };
    document.body.appendChild(p);
  }

  async function start() {
    if (running) return;
    running = true;
    urls.clear();
    const btn = document.getElementById("igsu-btn");
    const status = (t) => { if (btn) btn.textContent = t; };
    try {
      await viaApi(status);
    } catch (err) {
      status(`API failed (${err.message}), scrolling…`);
      await viaScroll(status);
    }
    if (urls.size === 0) {
      status("API returned 0, scrolling…");
      await viaScroll(status);
    }
    running = false;
    status(`Done: ${urls.size} – tap to rerun`);
    showPanel();
  }

  // Instagram is a single-page app: re-check the route periodically.
  ensureUi();
  setInterval(ensureUi, 1000);

  if (typeof module !== "undefined") module.exports = { urlFor, collectionId, isSavedPage };
})();

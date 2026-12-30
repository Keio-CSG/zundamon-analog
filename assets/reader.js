/* ずんだもんと学ぶアナログ回路：共通リーダー UI 拡張（日本語 / English 両対応）
 * HTML 本体を編集せず（別管理の生成パイプライン再出力でも崩れない構成）、
 * サイドバー追従目次・全回ナビ・読了バー・図ライトボックス・トップページカード化を提供する。
 */
(function () {
  "use strict";
  if (window.__zundaReaderInit) return;
  window.__zundaReaderInit = true;

  var EN = (document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  var FONT_KEY = "zunda-font";

  var T = EN ? {
    webTextbook: "Web Textbook",
    menu: "Contents",
    close: "Close",
    tocPage: "This page",
    allEps: "All episodes",
    mainSeries: "Main series",
    sideTopics: "Side topics",
    jpOnly: "JP",
    tocHome: "All Episodes",
    startReading: "Start Episode 1 →",
    seriesStats: "12 Episodes + 2 Side Topics",
    expandAll: "Expand all sections",
    collapseAll: "Collapse all sections",
    showSections: function (n, c) { return c ? ("Show " + n + " sections & " + c + " columns") : ("Show " + n + " sections"); },
    hideSections: function (n, c) { return c ? ("Hide " + n + " sections & " + c + " columns") : ("Hide " + n + " sections"); },
    openVideo: "Watch embedded YouTube video inline",
    openVideoHint: "Show player",
    closeVideoHint: "Hide player",
    zoomHint: "Click to zoom",
    zoomAria: function (label) { return "Zoom " + label; },
    prevFig: "Previous figure (←)",
    nextFig: "Next figure (→)",
    prevEp: "Prev",
    nextEp: "Next",
    backToTop: "Back to top",
    fontSize: "Text size",
    fontSm: "Smaller text",
    fontMd: "Default text size",
    fontLg: "Larger text",
    copyLink: "Copy link to section",
    copied: "Section link copied",
    progressOf: function (cur, total) { return cur + " / " + total; },
    readBtn: "Read →",
    tocInlineToggle: function (n) { return "Jump to section (" + n + " sections)"; }
  } : {
    webTextbook: "ウェブ教科書",
    menu: "目次",
    close: "閉じる",
    tocPage: "この回の目次",
    allEps: "全回一覧",
    mainSeries: "本編（全12回）",
    sideTopics: "余談",
    jpOnly: "日本語",
    tocHome: "全回目次",
    startReading: "第1回から読み始める →",
    seriesStats: "全12回 ＋ 余談2回",
    expandAll: "全回の節をすべて開く",
    collapseAll: "すべて折りたたむ",
    showSections: function (n, c) { return c ? ("全 " + n + " 節・コラム " + c + " 本の目次を見る") : ("全 " + n + " 節の目次を見る"); },
    hideSections: function (n, c) { return c ? ("全 " + n + " 節・コラム " + c + " 本を閉じる") : ("全 " + n + " 節を閉じる"); },
    openVideo: "解説動画をこのページで再生する（YouTube 埋め込み）",
    openVideoHint: "開く",
    closeVideoHint: "閉じる",
    zoomHint: "クリックで拡大",
    zoomAria: function (label) { return label + " を拡大表示"; },
    prevFig: "前の図（←）",
    nextFig: "次の図（→）",
    prevEp: "前の回",
    nextEp: "次の回",
    backToTop: "ページ先頭へ戻る",
    fontSize: "文字サイズ",
    fontSm: "文字を小さく",
    fontMd: "標準の文字サイズ",
    fontLg: "文字を大きく",
    copyLink: "この節へのリンクをコピー",
    copied: "節リンクをコピーしました",
    progressOf: function (cur, total) { return cur + " / " + total + " 節"; },
    readBtn: "読む →",
    tocInlineToggle: function (n) { return "この回の目次（全 " + n + " 節）"; }
  };

  var EPISODES = [
    { id: "ep01", noJa: "第1回",  noEn: "Ep. 1",  ja: "トランジスタのしくみ", en: "How Transistors Work: MOSFET vs BJT and CMOS", hasEn: true },
    { id: "ep02", noJa: "第2回",  noEn: "Ep. 2",  ja: "チャネル長変調・出力抵抗と基板バイアス効果", en: "Channel-Length Modulation, Output Resistance and Body Effect", hasEn: true },
    { id: "ep03", noJa: "第3回",  noEn: "Ep. 3",  ja: "gmとソース接地増幅回路", en: "Transconductance and the Common-Source Amplifier", hasEn: true },
    { id: "ep04", noJa: "第4回",  noEn: "Ep. 4",  ja: "カレントミラーと能動負荷", en: "Current Mirrors and Active Loads", hasEn: true },
    { id: "ep05", noJa: "第5回",  noEn: "Ep. 5",  ja: "ソースフォロワとゲート接地：3つの基本増幅回路", en: "Source Followers and Common-Gate Amplifiers", hasEn: true },
    { id: "ep06", noJa: "第6回",  noEn: "Ep. 6",  ja: "カスコード：出力抵抗を大きくする", en: "Cascodes: Raising Output Resistance", hasEn: true },
    { id: "ep07", noJa: "第7回",  noEn: "Ep. 7",  ja: "差動対", en: "Differential Pairs and Active Loads", hasEn: true },
    { id: "ep08", noJa: "第8回",  noEn: "Ep. 8",  ja: "オペアンプ入門：2つのルールで増幅回路と積分回路を解く", en: "Op-Amps: Two Rules for Amplifiers and Integrators", hasEn: true },
    { id: "ep09", noJa: "第9回",  noEn: "Ep. 9",  ja: "雑音の基礎：小さな信号は何に埋もれる？", en: "雑音の基礎：小さな信号は何に埋もれる？", hasEn: false },
    { id: "ep10", noJa: "第10回", noEn: "Ep. 10", ja: "周波数特性①：MOSFETの容量とミラー効果", en: "周波数特性①：MOSFETの容量とミラー効果", hasEn: false },
    { id: "ep11", noJa: "第11回", noEn: "Ep. 11", ja: "周波数特性②：極・零点と多段回路", en: "周波数特性②：極・零点と多段回路", hasEn: false },
    { id: "ep12", noJa: "第12回", noEn: "Ep. 12", ja: "設計：SKY130で2段CMOSオペアンプを作る", en: "設計：SKY130で2段CMOSオペアンプを作る", hasEn: false },
    { id: "ex01", noJa: "余談 #1", noEn: "Side #1", ja: "FinFETからGAAへ：2 nmの中で何が変わった？", en: "FinFETからGAAへ：2 nmの中で何が変わった？", hasEn: false, extra: true },
    { id: "ex02", noJa: "余談 #2", noEn: "Side #2", ja: "AI半導体なのにメモリ会社が大儲け？ メモリウォールとHBM", en: "AI半導体なのにメモリ会社が大儲け？ メモリウォールとHBM", hasEn: false, extra: true },
    { id: "ex03", noJa: "余談 #3", noEn: "Side #3", ja: "EUVなしで1.4 nm相当？ タウスケーリング則と3D接合革命", en: "EUVなしで1.4 nm相当？ タウスケーリング則と3D接合革命", hasEn: false, extra: true }
  ];

  function el(tag, cls, attrs) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, String(attrs[k]));
      });
    }
    return node;
  }

  function currentFileBase() {
    var path = window.location.pathname || "";
    var file = path.split("/").pop() || "index.html";
    return file.replace(/(_en)?\.html$/i, "").toLowerCase();
  }

  function getSavedFont() {
    try {
      var v = window.localStorage.getItem(FONT_KEY);
      if (v === "sm" || v === "md" || v === "lg") return v;
    } catch (e) {}
    return "md";
  }

  function setFontScale(scale) {
    document.documentElement.setAttribute("data-font", scale);
    try { window.localStorage.setItem(FONT_KEY, scale); } catch (e) {}
    document.querySelectorAll(".z-font-btn").forEach(function (b) {
      var active = b.getAttribute("data-scale") === scale;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function showToast(msg) {
    var toast = document.getElementById("z-toast");
    if (!toast) {
      toast = el("div", "z-toast", { id: "z-toast", role: "status", "aria-live": "polite" });
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add("is-show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { toast.classList.remove("is-show"); }, 1800);
  }

  /* ---- 1. Reading Progress Bar & Back-to-Top ---- */
  function setupProgressAndTop() {
    var bar = el("div", "z-progress", { id: "z-progress", "aria-hidden": "true" });
    document.body.insertBefore(bar, document.body.firstChild);

    var topBtn = el("button", "z-top-btn", { type: "button", "aria-label": T.backToTop, title: T.backToTop });
    topBtn.innerHTML = '<span aria-hidden="true">↑</span>';
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.body.appendChild(topBtn);

    var ticking = false;
    function update() {
      ticking = false;
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var y = window.scrollY || doc.scrollTop || 0;
      var pct = Math.min(100, Math.max(0, (y / max) * 100));
      bar.style.width = pct.toFixed(2) + "%";
      topBtn.classList.toggle("is-show", y > 480);
    }
    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  /* ---- 2. Topbar Enhancement ---- */
  function setupTopbar(isEpisode) {
    var topbar = document.querySelector(".topbar");
    if (!topbar) return null;

    var brandLink = topbar.querySelector("a");
    var langTabs = topbar.querySelector(".language-tabs");

    var left = el("div", "z-topbar-left");
    var right = el("div", "z-topbar-right");

    var menuBtn = null;
    if (isEpisode) {
      menuBtn = el("button", "z-menu-btn", {
        type: "button",
        "aria-expanded": "false",
        "aria-controls": "z-sidebar"
      });
      menuBtn.innerHTML = '<span class="z-menu-ic" aria-hidden="true">☰</span><span>' + T.menu + "</span>";
      left.appendChild(menuBtn);
    }

    if (brandLink) {
      brandLink.classList.add("z-brand-link");
      left.appendChild(brandLink);
    }

    var badgeText = T.webTextbook;
    if (isEpisode) {
      var kicker = document.querySelector(".ep-head .kicker");
      if (kicker && kicker.textContent.trim()) badgeText = kicker.textContent.trim();
    }
    var badge = el("span", "z-top-pill");
    badge.textContent = badgeText;
    left.appendChild(badge);

    // Font scale group
    var fontGrp = el("div", "z-font-group", { role: "group", "aria-label": T.fontSize });
    var scales = [
      { id: "sm", label: "A-", title: T.fontSm },
      { id: "md", label: "A",  title: T.fontMd },
      { id: "lg", label: "A+", title: T.fontLg }
    ];
    scales.forEach(function (sc) {
      var btn = el("button", "z-font-btn", {
        type: "button",
        "data-scale": sc.id,
        title: sc.title,
        "aria-label": sc.title,
        "aria-pressed": "false"
      });
      btn.textContent = sc.label;
      btn.addEventListener("click", function () { setFontScale(sc.id); });
      fontGrp.appendChild(btn);
    });
    right.appendChild(fontGrp);

    if (isEpisode && !langTabs) {
      var homeLink = el("a", "z-home-pill", { href: EN ? "index_en.html" : "index.html" });
      homeLink.textContent = T.tocHome;
      right.appendChild(homeLink);
    }
    if (langTabs) {
      right.appendChild(langTabs);
    }

    topbar.innerHTML = "";
    topbar.appendChild(left);
    topbar.appendChild(right);

    setFontScale(getSavedFont());
    return menuBtn;
  }

  /* ---- 3. Episode Page: Sticky Sidebar, Scrollspy, Collapsible Video & TOC ---- */
  function setupEpisodePage(article, menuBtn) {
    document.body.classList.add("is-episode", "has-sidebar");

    var main = article.parentNode;
    var shell = el("div", "z-shell");
    var sidebar = el("aside", "z-sidebar", { id: "z-sidebar", "aria-label": T.menu });
    var backdrop = el("div", "z-backdrop", { "aria-hidden": "true" });

    main.insertBefore(shell, article);
    shell.appendChild(sidebar);
    shell.appendChild(article);
    document.body.appendChild(backdrop);

    // Sidebar header + tabs
    var sbHead = el("div", "z-sb-head");
    var tabs = el("div", "z-sb-tabs", { role: "tablist" });
    var tabToc = el("button", "z-sb-tab is-active", { type: "button", role: "tab", "aria-selected": "true" });
    tabToc.textContent = T.tocPage;
    var tabEps = el("button", "z-sb-tab", { type: "button", role: "tab", "aria-selected": "false" });
    tabEps.textContent = T.allEps;
    tabs.appendChild(tabToc);
    tabs.appendChild(tabEps);

    var closeBtn = el("button", "z-sb-close", { type: "button", "aria-label": T.close });
    closeBtn.textContent = "×";
    sbHead.appendChild(tabs);
    sbHead.appendChild(closeBtn);
    sidebar.appendChild(sbHead);

    // Progress pill bar inside sidebar
    var sbMeta = el("div", "z-sb-meta");
    var sbProg = el("span", "z-sb-prog");
    sbMeta.appendChild(sbProg);
    sidebar.appendChild(sbMeta);

    // Panel 1: Current Episode TOC
    var panelToc = el("nav", "z-sb-panel is-active", { "aria-label": T.tocPage });
    var inlineToc = article.querySelector(".ep-head nav.toc");
    var sections = Array.prototype.slice.call(article.querySelectorAll("section.sec[id]"));
    var tocLinks = [];

    if (inlineToc) {
      var topLis = inlineToc.querySelectorAll("ol > li");
      var list = el("ol", "z-toc-list");
      topLis.forEach(function (srcLi, idx) {
        var a = srcLi.querySelector(":scope > a") || srcLi.querySelector("a");
        if (!a) return;
        var li = el("li");
        var link = el("a", "z-toc-link", { href: a.getAttribute("href") });
        var num = el("span", "z-toc-no");
        num.textContent = String(idx + 1).padStart(2, "0");
        var label = el("span", "z-toc-txt");
        label.innerHTML = a.innerHTML;
        link.appendChild(num);
        link.appendChild(label);
        li.appendChild(link);
        list.appendChild(li);
        tocLinks.push({ id: (a.getAttribute("href") || "").split("#")[1] || "", el: link, idx: idx + 1 });

        var subCols = srcLi.querySelectorAll(".z-toc-subcol > a");
        subCols.forEach(function (ca) {
          var cli = el("li", "z-toc-hist-item");
          var clink = el("a", "z-toc-link z-toc-hist", { href: ca.getAttribute("href") });
          var ico = el("span", "z-toc-hist-ico", { "aria-hidden": "true" });
          ico.textContent = "📜";
          var clabel = el("span", "z-toc-txt");
          var clone = ca.cloneNode(true);
          var pill = clone.querySelector(".z-toc-hist-pill");
          if (pill) pill.parentNode.removeChild(pill);
          clabel.textContent = (clone.textContent || "").trim();
          clink.appendChild(ico);
          clink.appendChild(clabel);
          cli.appendChild(clink);
          list.appendChild(cli);
          tocLinks.push({ id: (ca.getAttribute("href") || "").split("#")[1] || "", el: clink, idx: idx + 1, isCol: true });
        });
      });
      panelToc.appendChild(list);

      if (topLis.length > 0) {
        var tocFold = el("details", "z-toc-fold");
        var tocSum = el("summary", "z-toc-fold-sum");
        tocSum.textContent = T.tocInlineToggle(topLis.length);
        tocFold.appendChild(tocSum);
        inlineToc.parentNode.insertBefore(tocFold, inlineToc);
        tocFold.appendChild(inlineToc);
      }
    }
    sidebar.appendChild(panelToc);

    // Panel 2: All Episodes Navigator
    var panelEps = el("nav", "z-sb-panel", { "aria-label": T.allEps });
    var curBase = currentFileBase();
    var knownIds = EPISODES.map(function (e) { return e.id; });
    var epsList = EPISODES.slice();

    // Forward-compatibility: if a future generated page (e.g. ep13.html) is opened, append it cleanly.
    if (curBase && curBase !== "index" && knownIds.indexOf(curBase) === -1) {
      var curK = (document.querySelector(".ep-head .kicker") || {}).textContent || curBase.toUpperCase();
      var curH = (document.querySelector(".ep-head h1") || {}).textContent || curBase;
      epsList.push({ id: curBase, noJa: curK.trim(), noEn: curK.trim(), ja: curH.trim(), en: curH.trim(), hasEn: EN });
    }

    function appendEpGroup(titleText, items) {
      if (!items.length) return;
      var h = el("div", "z-sb-group-h");
      h.textContent = titleText;
      panelEps.appendChild(h);
      var ul = el("ul", "z-ep-nav");
      items.forEach(function (ep) {
        var li = el("li");
        var href;
        if (EN) {
          href = ep.hasEn ? (ep.id + "_en.html") : (ep.id + ".html?lang=ja");
        } else {
          href = ep.id + ".html";
        }
        var a = el("a", "z-ep-link" + (ep.id === curBase ? " is-current" : ""), { href: href });
        if (ep.id === curBase) a.setAttribute("aria-current", "page");
        var no = el("span", "z-ep-no");
        no.textContent = EN ? ep.noEn : ep.noJa;
        var title = el("span", "z-ep-name");
        title.textContent = EN ? ep.en : ep.ja;
        a.appendChild(no);
        a.appendChild(title);
        if (EN && !ep.hasEn) {
          var jp = el("span", "z-ep-jp");
          jp.textContent = T.jpOnly;
          a.appendChild(jp);
        }
        li.appendChild(a);
        ul.appendChild(li);
      });
      panelEps.appendChild(ul);
    }

    appendEpGroup(T.mainSeries, epsList.filter(function (e) { return !e.extra; }));
    appendEpGroup(T.sideTopics, epsList.filter(function (e) { return e.extra; }));
    sidebar.appendChild(panelEps);

    // Sidebar bottom prev/next quick links
    var pagerPrev = article.querySelector(".pager a.pg.prev");
    var pagerNext = article.querySelector(".pager a.pg.next");
    if (pagerPrev || pagerNext) {
      var sbFoot = el("div", "z-sb-foot");
      if (pagerPrev) {
        var pBtn = el("a", "z-sb-navbtn", { href: pagerPrev.getAttribute("href") });
        pBtn.textContent = "← " + T.prevEp;
        sbFoot.appendChild(pBtn);
      } else {
        sbFoot.appendChild(el("span"));
      }
      if (pagerNext) {
        var nBtn = el("a", "z-sb-navbtn z-sb-navbtn-next", { href: pagerNext.getAttribute("href") });
        nBtn.textContent = T.nextEp + " →";
        sbFoot.appendChild(nBtn);
      }
      sidebar.appendChild(sbFoot);
    }

    // Tab switching
    function selectTab(which) {
      var isToc = which === "toc";
      tabToc.classList.toggle("is-active", isToc);
      tabToc.setAttribute("aria-selected", isToc ? "true" : "false");
      tabEps.classList.toggle("is-active", !isToc);
      tabEps.setAttribute("aria-selected", !isToc ? "true" : "false");
      panelToc.classList.toggle("is-active", isToc);
      panelEps.classList.toggle("is-active", !isToc);
      sbMeta.style.display = isToc ? "" : "none";
    }
    tabToc.addEventListener("click", function () { selectTab("toc"); });
    tabEps.addEventListener("click", function () { selectTab("eps"); });

    // Mobile drawer open/close
    function setDrawer(open) {
      sidebar.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      document.body.classList.toggle("z-drawer-open", open);
      if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (menuBtn) menuBtn.addEventListener("click", function () { setDrawer(!sidebar.classList.contains("is-open")); });
    closeBtn.addEventListener("click", function () { setDrawer(false); });
    backdrop.addEventListener("click", function () { setDrawer(false); });
    panelToc.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) setDrawer(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sidebar.classList.contains("is-open")) setDrawer(false);
    });

    // Scrollspy for sections & history columns in DOM order
    var spyTargets = Array.prototype.slice.call(article.querySelectorAll("section.sec[id], aside.z-history-card[id]"));
    var totalSecs = sections.length;
    var activeId = "";
    function setActiveSection(id) {
      if (!id || id === activeId) return;
      activeId = id;
      var activeIdx = 1;
      tocLinks.forEach(function (item) {
        var hit = item.id === id;
        item.el.classList.toggle("is-active", hit);
        if (hit) {
          activeIdx = item.idx;
          if (item.el.scrollIntoView && panelToc.classList.contains("is-active")) {
            var pr = panelToc.getBoundingClientRect();
            var lr = item.el.getBoundingClientRect();
            if (lr.top < pr.top + 12 || lr.bottom > pr.bottom - 12) {
              item.el.scrollIntoView({ block: "nearest" });
            }
          }
        }
      });
      if (totalSecs > 0) sbProg.textContent = T.progressOf(activeIdx, totalSecs);
    }

    if (spyTargets.length > 0) {
      sbProg.textContent = T.progressOf(1, totalSecs);
      var spyTick = false;
      function updateSpy() {
        spyTick = false;
        var threshold = Math.max(120, window.innerHeight * 0.28);
        var current = spyTargets[0];
        for (var i = 0; i < spyTargets.length; i++) {
          if (spyTargets[i].getBoundingClientRect().top <= threshold) {
            current = spyTargets[i];
          } else {
            break;
          }
        }
        if (current) setActiveSection(current.id);
      }
      window.addEventListener("scroll", function () {
        if (!spyTick) {
          spyTick = true;
          window.requestAnimationFrame(updateSpy);
        }
      }, { passive: true });
      updateSpy();
    }

    // Wrap embedded YouTube box on episode pages into a clean collapsible card
    var yt = article.querySelector(".ep-head > .yt");
    if (yt) {
      var fold = el("details", "z-yt-fold");
      var sum = el("summary", "z-yt-sum");
      var leftSpan = el("span", "z-yt-sum-l");
      leftSpan.innerHTML = '<span class="z-yt-badge" aria-hidden="true">▶</span><span>' + T.openVideo + "</span>";
      var cta = el("span", "z-yt-cta");
      cta.textContent = T.openVideoHint + " ▾";
      sum.appendChild(leftSpan);
      sum.appendChild(cta);
      fold.appendChild(sum);
      yt.parentNode.insertBefore(fold, yt);
      fold.appendChild(yt);
      fold.addEventListener("toggle", function () {
        cta.textContent = fold.open ? (T.closeVideoHint + " ▴") : (T.openVideoHint + " ▾");
      });
    }

    // Add subtle copy-link anchor buttons to section headings
    sections.forEach(function (sec) {
      var h2 = sec.querySelector(":scope > h2") || sec.querySelector("h2");
      if (!h2 || !sec.id) return;
      var anchor = el("button", "z-sec-anchor", {
        type: "button",
        "aria-label": T.copyLink,
        title: T.copyLink
      });
      anchor.textContent = "#";
      anchor.addEventListener("click", function () {
        var url = window.location.href.split("#")[0] + "#" + sec.id;
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#" + sec.id);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { showToast(T.copied); }).catch(function () {});
        } else {
          showToast(T.copied);
        }
      });
      h2.appendChild(anchor);
    });
  }

  /* ---- 4. Smart Figure Sizing (Banners) & Slide-Deck Lightbox ---- */
  function setupFiguresAndLightbox() {
    var figs = Array.prototype.slice.call(document.querySelectorAll("figure.screen.fig, figure.z-razavi-fig"));
    if (!figs.length) return;

    var gallery = [];
    figs.forEach(function (fig, idx) {
      var img = fig.querySelector("img");
      if (!img) return;
      var isRazavi = fig.classList.contains("z-razavi-fig");
      var w = parseInt(img.getAttribute("width"), 10) || img.naturalWidth || 1600;
      var h = parseInt(img.getAttribute("height"), 10) || img.naturalHeight || 900;
      if (!isRazavi && w > 0 && h > 0 && (h / w) < 0.16) {
        fig.classList.add("is-banner");
      }

      var cap = fig.querySelector("figcaption");
      var tc = cap ? cap.querySelector(".tc") : null;
      var figLabel = tc ? tc.textContent.trim() : (isRazavi ? (EN ? "Razavi Schematic" : "Razavi 回路図") : ((EN ? "Fig. " : "図 ") + (idx + 1)));

      if (cap && !cap.querySelector(".z-zoom-pill")) {
        var pill = el("span", "z-zoom-pill");
        pill.textContent = T.zoomHint;
        cap.insertBefore(pill, cap.firstChild);
      }

      fig.setAttribute("tabindex", "0");
      fig.setAttribute("role", "button");
      fig.setAttribute("aria-label", T.zoomAria(figLabel));

      var entry = {
        idx: gallery.length,
        src: img.getAttribute("src"),
        alt: img.getAttribute("alt") || figLabel,
        label: figLabel,
        isRazavi: isRazavi,
        trigger: fig
      };
      gallery.push(entry);

      fig.addEventListener("click", function () { openLightbox(entry.idx); });
      fig.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openLightbox(entry.idx);
        }
      });
    });

    // Build lightbox DOM once
    var lb = el("div", "z-lightbox", { role: "dialog", "aria-modal": "true", "aria-hidden": "true" });
    lb.innerHTML =
      '<div class="z-lb-inner">' +
        '<div class="z-lb-bar">' +
          '<span class="z-lb-counter"></span>' +
          '<div class="z-lb-actions">' +
            '<button type="button" class="z-lb-btn z-lb-prev" aria-label="' + T.prevFig + '" title="' + T.prevFig + '">←</button>' +
            '<button type="button" class="z-lb-btn z-lb-next" aria-label="' + T.nextFig + '" title="' + T.nextFig + '">→</button>' +
            '<button type="button" class="z-lb-btn z-lb-close" aria-label="' + T.close + '" title="' + T.close + '">×</button>' +
          "</div>" +
        "</div>" +
        '<div class="z-lb-stage"><img class="z-lb-img" alt=""></div>' +
        '<p class="z-lb-cap"></p>' +
      "</div>";
    document.body.appendChild(lb);

    var lbImg = lb.querySelector(".z-lb-img");
    var lbStage = lb.querySelector(".z-lb-stage");
    var lbCounter = lb.querySelector(".z-lb-counter");
    var lbCap = lb.querySelector(".z-lb-cap");
    var lbPrev = lb.querySelector(".z-lb-prev");
    var lbNext = lb.querySelector(".z-lb-next");
    var lbClose = lb.querySelector(".z-lb-close");
    var curIdx = -1;
    var lastTrigger = null;

    function renderLightbox(index) {
      if (index < 0 || index >= gallery.length) return;
      curIdx = index;
      var item = gallery[curIdx];
      lbImg.src = item.src;
      lbImg.alt = item.alt;
      lbStage.classList.toggle("is-paper", Boolean(item.isRazavi));
      lbCounter.textContent = item.label + "  (" + (curIdx + 1) + " / " + gallery.length + ")";
      // Show concise context from alt if it contains Japanese/English quote
      var cleanAlt = item.alt
        .replace(/^動画の画面（/, "").replace(/の場面）$/, "")
        .replace(/^Video frame\s*\(/i, "").replace(/\)$/, "");
      lbCap.textContent = cleanAlt;
      lbPrev.disabled = (curIdx === 0);
      lbNext.disabled = (curIdx === gallery.length - 1);
    }

    function openLightbox(index) {
      lastTrigger = gallery[index] ? gallery[index].trigger : null;
      renderLightbox(index);
      lb.classList.add("is-open");
      lb.setAttribute("aria-hidden", "false");
      document.body.classList.add("z-lb-open");
      lbClose.focus();
    }

    function closeLightbox() {
      if (!lb.classList.contains("is-open")) return;
      lb.classList.remove("is-open");
      lb.setAttribute("aria-hidden", "true");
      document.body.classList.remove("z-lb-open");
      if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
    }

    lbPrev.addEventListener("click", function () { renderLightbox(curIdx - 1); });
    lbNext.addEventListener("click", function () { renderLightbox(curIdx + 1); });
    lbClose.addEventListener("click", closeLightbox);
    lb.addEventListener("click", function (e) {
      if (e.target === lb || e.target.classList.contains("z-lb-stage")) closeLightbox();
    });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") renderLightbox(curIdx - 1);
      else if (e.key === "ArrowRight") renderLightbox(curIdx + 1);
    });
  }

  /* ---- 5. Index Page: Editorial Hero + Episode Card Grid + Collapsible Chapters ---- */
  function setupIndexPage(indexSection) {
    document.body.classList.add("is-index");

    var head = indexSection.querySelector(".idx-head");
    var yt = indexSection.querySelector(":scope > .yt") || indexSection.querySelector(".yt");
    var ytLinkP = null;
    if (yt && yt.previousElementSibling && yt.previousElementSibling.classList.contains("lead-1")) {
      ytLinkP = yt.previousElementSibling;
    }

    if (head) {
      var hero = el("div", "z-hero");
      var heroMain = el("div", "z-hero-main");
      var heroMedia = el("div", "z-hero-media");

      // Add primary CTA + series badge inside hero head
      var actions = el("div", "z-hero-actions");
      var startHref = EN ? "ep01_en.html" : "ep01.html";
      var startBtn = el("a", "z-cta-primary", { href: startHref });
      startBtn.textContent = T.startReading;
      var statsPill = el("span", "z-stats-pill");
      statsPill.textContent = T.seriesStats;
      actions.appendChild(startBtn);
      actions.appendChild(statsPill);
      head.appendChild(actions);

      head.parentNode.insertBefore(hero, head);
      heroMain.appendChild(head);
      hero.appendChild(heroMain);

      if (yt) {
        if (ytLinkP) heroMedia.appendChild(ytLinkP);
        heroMedia.appendChild(yt);
        hero.appendChild(heroMedia);
      }
    }

    // Wrap each episode's section list (<ol class="chs">) into a tidy <details>
    var allFolds = [];
    indexSection.querySelectorAll(".ep-item").forEach(function (item) {
      var chs = item.querySelector("ol.chs");
      if (chs) {
        var count = chs.querySelectorAll("li").length;
        var colCount = chs.querySelectorAll(".z-toc-subcol").length;
        var det = el("details", "z-chs-fold");
        var sum = el("summary", "z-chs-sum");
        sum.textContent = T.showSections(count, colCount);
        det.appendChild(sum);
        chs.parentNode.insertBefore(det, chs);
        det.appendChild(chs);
        det.addEventListener("toggle", function () {
          sum.textContent = det.open ? T.hideSections(count, colCount) : T.showSections(count, colCount);
        });
        allFolds.push(det);
      }

      // Add subtle "読む →" indicator on ready items with an href
      var h3Link = item.querySelector(".ep-main > h3 > a");
      if (h3Link && item.classList.contains("ready")) {
        var footRow = el("div", "z-ep-card-foot");
        var readLink = el("a", "z-card-read", { href: h3Link.getAttribute("href") });
        readLink.textContent = T.readBtn;
        footRow.appendChild(readLink);
        item.querySelector(".ep-main").appendChild(footRow);
      }
    });

    // Add "Expand / Collapse all sections" button next to the first idx-h
    var firstIdxH = indexSection.querySelector("h2.idx-h");
    if (firstIdxH && allFolds.length > 0) {
      var row = el("div", "z-idx-h-row");
      firstIdxH.parentNode.insertBefore(row, firstIdxH);
      row.appendChild(firstIdxH);

      var toggleBtn = el("button", "z-toggle-all", { type: "button" });
      toggleBtn.textContent = T.expandAll;
      var expanded = false;
      toggleBtn.addEventListener("click", function () {
        expanded = !expanded;
        allFolds.forEach(function (d) { d.open = expanded; });
        toggleBtn.textContent = expanded ? T.collapseAll : T.expandAll;
      });
      row.appendChild(toggleBtn);
    }
  }

  function setupDeepCards() {
    function openFromHash() {
      var hash = (window.location.hash || "").replace(/^#/, "");
      if (!hash) return;
      var target = document.getElementById(hash);
      if (target && target.matches && target.matches("details.z-deep-card")) {
        target.open = true;
      }
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
  }

  function boot() {
    var article = document.querySelector("article.episode");
    var indexSection = document.querySelector("section.index");
    var isEpisode = Boolean(article);

    setupProgressAndTop();
    var menuBtn = setupTopbar(isEpisode);

    if (article) {
      setupEpisodePage(article, menuBtn);
      setupFiguresAndLightbox();
      setupDeepCards();
    } else if (indexSection) {
      setupIndexPage(indexSection);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}());

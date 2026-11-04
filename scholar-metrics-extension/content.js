/* Scholar Metrics — content script for Google Scholar profile pages. */
(() => {
  'use strict';

  const SM = globalThis.ScholarMetrics;
  const params = new URLSearchParams(location.search);
  const userId = params.get('user');
  const viewOp = params.get('view_op');
  if (!SM || !userId || (viewOp && viewOp !== 'list_works')) return;
  const nameEl = document.getElementById('gsc_prf_in');
  if (!nameEl) return;
  if (document.getElementById('smx-panel')) return;

  const profileName = nameEl.textContent.trim();
  const CACHE_KEY = 'smx:' + userId;
  const COLLAPSE_KEY = 'smx:collapsed';
  const SELECT =
    'id,doi,display_name,publication_year,cited_by_count,citation_normalized_percentile,' +
    'authorships,type,fwci,corresponding_author_ids';

  let settings = SM.mergeSettings({});
  let data = null; // cached result for this profile
  let running = false;
  let panel = null;
  let rowObserver = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmtInt = (n) => (n == null ? '–' : Math.round(n).toLocaleString('ja-JP'));
  const fmtPct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '–');

  function storageGet(key, area = 'local') {
    return new Promise((res) => chrome.storage[area].get(key, (v) => res(key == null ? v : v[key])));
  }
  function storageSet(obj, area = 'local') {
    return new Promise((res) => chrome.storage[area].set(obj, res));
  }

  async function loadSettings() {
    const stored = await storageGet(null, 'sync');
    settings = SM.mergeSettings(stored);
  }

  // ------------------------------------------------------------------ Scholar parsing

  function parseRow(tr) {
    const a = tr.querySelector('a.gsc_a_at');
    if (!a) return null;
    const href = a.getAttribute('data-href') || a.getAttribute('href') || '';
    const m = /citation_for_view=([^&#]+)/.exec(href);
    const title = a.textContent.trim();
    const grays = tr.querySelectorAll('.gsc_a_t .gs_gray');
    const authors = grays[0] ? grays[0].textContent.trim() : '';
    let venue = grays[1] ? grays[1].textContent.trim() : '';
    venue = venue.replace(/,\s*\d{4}\s*$/, '');
    const citeEl = tr.querySelector('.gsc_a_ac');
    const cites = parseInt(((citeEl && citeEl.textContent) || '').replace(/[^\d]/g, ''), 10) || 0;
    const yearEl = tr.querySelector('.gsc_a_y .gsc_a_h') || tr.querySelector('.gsc_a_y span') || tr.querySelector('.gsc_a_y');
    const year = parseInt(((yearEl && yearEl.textContent) || '').replace(/[^\d]/g, ''), 10) || null;
    const key = m ? decodeURIComponent(m[1]) : 't:' + SM.normTitle(title);
    return { key, title, authors, venue, cites, year };
  }

  async function fetchScholarPubs(onProgress) {
    const out = [];
    const seen = new Set();
    for (let cstart = 0; cstart < settings.maxPapers; cstart += 100) {
      const url =
        `${location.origin}/citations?user=${encodeURIComponent(userId)}` +
        `&hl=en&cstart=${cstart}&pagesize=100`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error(`Google Scholar の論文リスト取得に失敗しました (HTTP ${res.status})`);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const body = doc.getElementById('gsc_a_b');
      if (!body) {
        if (cstart === 0) {
          throw new Error('論文リストを読み取れませんでした（CAPTCHA などでアクセスが制限されている可能性があります）');
        }
        break;
      }
      const rows = [...body.querySelectorAll('tr.gsc_a_tr')].map(parseRow).filter(Boolean);
      for (const r of rows) {
        if (seen.has(r.key)) continue;
        seen.add(r.key);
        out.push(r);
      }
      onProgress(out.length);
      if (rows.length < 100) break;
      await sleep(800); // be gentle with Scholar
    }
    return out.slice(0, settings.maxPapers);
  }

  // ------------------------------------------------------------------ OpenAlex

  function oa(path, query) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'openalex', path, query }, (resp) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!resp || resp.error) return reject(new Error((resp && resp.error) || 'OpenAlex error'));
        resolve(resp.data);
      });
    });
  }

  async function pool(items, n, fn) {
    let i = 0;
    const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        await fn(items[idx], idx);
      }
    });
    await Promise.all(workers);
  }

  function ownerIndex(work, variants, ownerIds) {
    const as = work.authorships || [];
    let idx = as.findIndex((a) => a.author && ownerIds.has(SM.shortId(a.author.id)));
    if (idx >= 0) return idx;
    idx = as.findIndex(
      (a) => SM.nameMatches(variants, a.raw_author_name) || SM.nameMatches(variants, a.author && a.author.display_name)
    );
    return idx;
  }

  const isPreprint = (w) => w.type === 'preprint' || w.type === 'posted-content';

  // Choose the best OpenAlex work for a Scholar entry among candidates.
  function pickBest(pub, candidates, variants, ownerIds, minSim) {
    const pn = pub._norm || (pub._norm = SM.normTitle(pub.title));
    const pbg = pub._bg || (pub._bg = SM.bigrams(pn));
    let best = null;
    let bestScore = -Infinity;
    for (const w of candidates) {
      const wn = w._norm || (w._norm = SM.normTitle(w.display_name || w.title));
      const sim = SM.titleSim(pn, wn, pbg, w._bg || (w._bg = SM.bigrams(wn)));
      if (sim < minSim) continue;
      if (sim < 1 && SM.titleNumbers(pn) !== SM.titleNumbers(wn)) continue;
      const yd = pub.year && w.publication_year ? Math.abs(pub.year - w.publication_year) : 0;
      if (yd > 5 && sim < 1) continue;
      const owner = ownerIndex(w, variants, ownerIds) >= 0;
      // Without an author match we only trust (near) identical, reasonably long titles from the right year.
      if (!owner && !(sim >= 0.97 && yd <= 1 && pn.length >= 25)) continue;
      const score =
        sim * 10 + (owner ? 3 : 0) - Math.min(yd, 5) * 0.4 - (isPreprint(w) ? 1 : 0) +
        Math.log10(1 + (w.cited_by_count || 0)) * 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = w;
      }
    }
    return best;
  }

  async function searchTitle(pub, variants, ownerIds) {
    const q = SM.normTitle(pub.title);
    if (q.replace(/ /g, '').length < 6) return null;
    const d = await oa('/works', {
      filter: `title.search:${q.slice(0, 300)}`,
      per_page: 10,
      select: SELECT
    });
    return pickBest(pub, (d && d.results) || [], variants, ownerIds, 0.9);
  }

  async function fetchWorksByAuthors(ids, onPage) {
    const all = [];
    let cursor = '*';
    for (let page = 0; page < 15 && cursor; page++) {
      const d = await oa('/works', {
        filter: `author.id:${ids.join('|')}`,
        per_page: 200,
        cursor,
        select: SELECT
      });
      const rs = (d && d.results) || [];
      all.push(...rs);
      onPage(all.length);
      cursor = d && d.meta && d.meta.next_cursor;
      if (!rs.length) break;
    }
    return all;
  }

  function findInWorks(pub, works, byTitle, variants, ownerIds) {
    const pn = (pub._norm = SM.normTitle(pub.title));
    const exact = byTitle.get(pn);
    if (exact) {
      const w = pickBest(pub, exact, variants, ownerIds, 1);
      if (w) return w;
    }
    const len = pn.replace(/ /g, '').length;
    if (len < 6) return null;
    const cands = works.filter((w) => {
      const l = w._len;
      return l >= len * 0.75 && l <= len * 1.33;
    });
    return pickBest(pub, cands, variants, ownerIds, 0.9);
  }

  function collectOwnerIds(work, variants, counts) {
    const hits = (work.authorships || []).filter(
      (a) => a.author && a.author.id &&
        (SM.nameMatches(variants, a.raw_author_name) || SM.nameMatches(variants, a.author.display_name))
    );
    if (hits.length !== 1) return; // ambiguous (namesake co-author) or absent
    const id = SM.shortId(hits[0].author.id);
    counts.set(id, (counts.get(id) || 0) + 1);
  }

  async function matchOpenAlex(pubs, variants, progress) {
    const manualIds = SM.parseAuthorIds(settings.openalexAuthorIds);
    const ownerIds = new Set(manualIds);
    const matches = new Map();
    const idCounts = new Map();
    let errors = 0;

    // Phase A: locate the owner's OpenAlex author IDs through their most-cited papers.
    if (!manualIds.length) {
      const seeds = [...pubs].sort((a, b) => b.cites - a.cites).slice(0, 15);
      let done = 0;
      await pool(seeds, 4, async (p) => {
        try {
          const w = await searchTitle(p, variants, ownerIds);
          if (w) {
            matches.set(p.key, w);
            collectOwnerIds(w, variants, idCounts);
          }
        } catch (e) {
          errors++;
        }
        progress(`OpenAlex で著者を特定中… (${++done}/${seeds.length})`);
      });
      for (const [id] of [...idCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) ownerIds.add(id);
    }

    // Phase B: pull every work of those author IDs and match titles locally.
    if (ownerIds.size) {
      let works = [];
      try {
        works = await fetchWorksByAuthors([...ownerIds], (n) => progress(`OpenAlex から著作を取得中… (${n} 件)`));
      } catch (e) {
        errors++;
      }
      const byTitle = new Map();
      for (const w of works) {
        w._norm = SM.normTitle(w.display_name || w.title);
        w._len = w._norm.replace(/ /g, '').length;
        if (!byTitle.has(w._norm)) byTitle.set(w._norm, []);
        byTitle.get(w._norm).push(w);
      }
      for (const p of pubs) {
        if (matches.has(p.key)) continue;
        const w = findInWorks(p, works, byTitle, variants, ownerIds);
        if (w) matches.set(p.key, w);
      }
    }

    // Phase C: title search for anything still unmatched.
    const rest = pubs.filter((p) => !matches.has(p.key));
    let done = 0;
    await pool(rest, 4, async (p) => {
      try {
        const w = await searchTitle(p, variants, ownerIds);
        if (w) matches.set(p.key, w);
      } catch (e) {
        errors++;
      }
      done++;
      if (done % 3 === 0 || done === rest.length) progress(`OpenAlex でタイトル検索中… (${done}/${rest.length})`);
    });

    return { matches, ownerIds: [...ownerIds], errors };
  }

  function buildPaper(pub, w, variants, ownerIds) {
    const sa = SM.parseScholarAuthors(pub.authors);
    const p = {
      key: pub.key,
      title: pub.title,
      year: pub.year,
      venue: pub.venue,
      cites: pub.cites,
      authors: pub.authors,
      position: 'unknown',
      positionSource: '',
      corresponding: false,
      nAuthors: Math.max(1, sa.names.length + (sa.truncated ? 1 : 0)),
      nAuthorsExact: !sa.truncated,
      oa: null
    };
    if (w) {
      const as = w.authorships || [];
      const cnp = w.citation_normalized_percentile;
      p.oa = {
        id: SM.shortId(w.id),
        doi: w.doi || '',
        title: w.display_name || w.title || '',
        year: w.publication_year || null,
        cites: w.cited_by_count || 0,
        type: w.type || '',
        fwci: w.fwci == null ? null : Number(w.fwci),
        pct: cnp && cnp.value != null ? Number(cnp.value) : null,
        top10: cnp ? !!cnp.is_in_top_10_percent : null,
        top1: cnp ? !!cnp.is_in_top_1_percent : null
      };
      if (as.length) {
        p.nAuthors = as.length;
        p.nAuthorsExact = !w.is_authors_truncated && as.length < 100;
      }
      const idx = ownerIndex(w, variants, ownerIds);
      if (idx >= 0) {
        const a = as[idx];
        if (as.length === 1) p.position = 'single';
        else if (idx === 0 || a.author_position === 'first') p.position = 'first';
        else if (a.author_position === 'last' || (idx === as.length - 1 && p.nAuthorsExact)) p.position = 'last';
        else p.position = 'middle';
        p.positionSource = 'openalex';
        const cids = (w.corresponding_author_ids || []).map(SM.shortId);
        p.corresponding = a.is_corresponding === true || !!(a.author && cids.includes(SM.shortId(a.author.id)));
      }
    }
    if (p.position === 'unknown') {
      const i = sa.names.findIndex((n) => SM.nameMatches(variants, n));
      if (i >= 0) {
        const n = sa.names.length;
        if (n === 1 && !sa.truncated) p.position = 'single';
        else if (i === 0) p.position = 'first';
        else if (!sa.truncated && i === n - 1) p.position = 'last';
        else p.position = 'middle';
        p.positionSource = 'scholar';
      }
    }
    return p;
  }

  async function run() {
    if (running) return;
    running = true;
    renderBusy('Google Scholar から論文リストを取得中…');
    try {
      await loadSettings();
      const pubs = await fetchScholarPubs((n) => renderBusy(`Google Scholar から論文リストを取得中… (${n} 件)`));
      if (!pubs.length) throw new Error('このプロフィールには論文がありません。');
      const variants = SM.ownerVariants(profileName, settings.nameAliases);
      const { matches, ownerIds, errors } = await matchOpenAlex(pubs, variants, renderBusy);
      const idSet = new Set(ownerIds);
      const papers = pubs.map((p) => buildPaper(p, matches.get(p.key) || null, variants, idSet));
      data = { v: SM.VERSION, ts: Date.now(), userId, profileName, ownerIds, errors, papers };
      try {
        await storageSet({ [CACHE_KEY]: data });
      } catch (e) {
        /* quota — keep in memory only */
      }
      render();
    } catch (e) {
      renderError(e);
    } finally {
      running = false;
    }
  }

  // ------------------------------------------------------------------ UI

  function buildPanel() {
    const el = document.createElement('section');
    el.id = 'smx-panel';
    el.innerHTML = `
      <div class="smx-head">
        <button type="button" class="smx-toggle" title="折りたたみ"><span class="smx-caret">▾</span>
          <span class="smx-title">Scholar Metrics</span></button>
        <span class="smx-sub"></span>
        <span class="smx-actions">
          <button type="button" class="smx-btn" data-act="run">再計算</button>
          <button type="button" class="smx-btn" data-act="csv">CSV</button>
          <button type="button" class="smx-btn" data-act="opts">設定</button>
        </span>
      </div>
      <div class="smx-body"></div>`;
    el.querySelector('.smx-toggle').addEventListener('click', () => setCollapsed(!el.classList.contains('smx-collapsed')));
    el.querySelector('[data-act=run]').addEventListener('click', () => run());
    el.querySelector('[data-act=csv]').addEventListener('click', exportCsv);
    el.querySelector('[data-act=opts]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'openOptions' }));

    const anchor = document.getElementById('gsc_art') || document.getElementById('gsc_bdy') || document.body;
    anchor.insertBefore(el, anchor.firstChild);
    return el;
  }

  function setCollapsed(c) {
    panel.classList.toggle('smx-collapsed', c);
    storageSet({ [COLLAPSE_KEY]: c });
  }

  const body = () => panel.querySelector('.smx-body');
  const sub = (t) => (panel.querySelector('.smx-sub').textContent = t);

  function renderBusy(msg) {
    panel.classList.add('smx-running');
    sub('計算中…');
    body().innerHTML = `<div class="smx-msg"><span class="smx-spin"></span>${esc(msg)}</div>`;
  }

  function renderIdle() {
    panel.classList.remove('smx-running');
    sub('');
    body().innerHTML = `<div class="smx-msg">「再計算」を押すと、全論文を Google Scholar と OpenAlex から取得して
      c-score・著者ポジション・Top 10%/1% 論文数を計算します。</div>`;
  }

  function renderError(e) {
    const msg = `<div class="smx-msg smx-err">${esc((e && e.message) || e)}</div>`;
    if (data) {
      render(); // keep showing the previous result under the error
      body().insertAdjacentHTML('afterbegin', msg);
    } else {
      panel.classList.remove('smx-running');
      sub('エラー');
      body().innerHTML = msg;
    }
  }

  function topCell(c, k) {
    if (!c.classified) return '<td class="smx-num">–</td>';
    return `<td class="smx-num"><b>${c[k]}</b> <span class="smx-dim">(${fmtPct(c[k], c.classified)})</span></td>`;
  }

  function render() {
    panel.classList.remove('smx-running');
    if (!data) return renderIdle();
    const g = SM.aggregate(data.papers, settings);
    const date = new Date(data.ts).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });
    sub(`${date} 計算 ・ 論文 ${g.total} 件`);

    const L = SM.METRIC_LABELS;
    const compRows = SM.METRIC_KEYS.map(
      (k) => `<tr><th title="${esc(L[k].label)}">${L[k].short}</th><td class="smx-lbl">${esc(L[k].label)}</td>
        <td class="smx-num">${k === 'hm' ? g.vals[k].toFixed(2) : fmtInt(g.vals[k])}</td>
        <td class="smx-num smx-dim">${g.parts[k].toFixed(3)}</td></tr>`
    ).join('');

    const rows = [
      ['single', '単著'],
      ['first', '筆頭著者（単著を除く）'],
      ['last', '最終著者'],
      ['middle', '中間著者'],
      ['unknown', '位置不明'],
      ['firstOrSingle', '筆頭＋単著', 'smx-sum'],
      ['sfl', '筆頭＋単著＋最終', 'smx-sum'],
      ['corresponding', '責任著者 (OpenAlex)', 'smx-sum'],
      ['all', '全論文', 'smx-total']
    ];
    const posRows = rows.map(([k, label, cls]) => {
      const c = g.cats[k];
      return `<tr class="${cls || ''}"><th>${label}</th>
        <td class="smx-num"><b>${c.n}</b></td>
        <td class="smx-num smx-dim">${fmtPct(c.n, g.total)}</td>
        <td class="smx-num">${fmtInt(c.cites)}</td>
        ${topCell(c, 'top10')}${topCell(c, 'top1')}</tr>`;
    }).join('');

    const all = g.cats.all;
    const warnUnknown = g.cats.unknown.n > g.total * 0.3
      ? `<div class="smx-note smx-warn">著者位置が判定できない論文が多いです。設定ページの「名前の別表記」に論文で使われている表記（例: <code>Taro Yamada</code>, <code>T. Yamada</code>）を追加してください。</div>`
      : '';

    body().innerHTML = `
      <div class="smx-grid">
        <div class="smx-card smx-c">
          <div class="smx-cap">c-score <span class="smx-dim">(Ioannidis 複合指標)</span></div>
          <div class="smx-big">${g.cscore.toFixed(3)}</div>
          <div class="smx-dim smx-small">各指標 ln(1+x)/ln(1+max) の和（0〜6）</div>
          <table class="smx-tbl smx-comp"><thead><tr><th></th><th></th><th class="smx-num">値</th><th class="smx-num">正規化</th></tr></thead>
            <tbody>${compRows}</tbody></table>
        </div>
        <div class="smx-card smx-top">
          <div class="smx-cap">Top 10% / Top 1% 論文 <span class="smx-dim">(OpenAlex 分野・年正規化)</span></div>
          <div class="smx-kpis">
            <div><div class="smx-big">${all.top10}</div><div class="smx-dim">Top 10% (${fmtPct(all.top10, all.classified)})</div></div>
            <div><div class="smx-big">${all.top1}</div><div class="smx-dim">Top 1% (${fmtPct(all.top1, all.classified)})</div></div>
            <div><div class="smx-big">${g.cats.firstOrSingle.top10}</div><div class="smx-dim">筆頭/単著の Top 10%</div></div>
            <div><div class="smx-big">${g.meanFwci == null ? '–' : g.meanFwci.toFixed(2)}</div><div class="smx-dim">平均 FWCI</div></div>
          </div>
          <div class="smx-dim smx-small">判定可能 ${all.classified} / ${g.total} 件（OpenAlex 照合 ${g.matched} 件）</div>
        </div>
      </div>
      <div class="smx-card">
        <div class="smx-cap">著者ポジション別</div>
        <table class="smx-tbl smx-pos">
          <thead><tr><th></th><th class="smx-num">論文数</th><th class="smx-num">割合</th><th class="smx-num">被引用数</th>
            <th class="smx-num">Top 10%</th><th class="smx-num">Top 1%</th></tr></thead>
          <tbody>${posRows}</tbody>
        </table>
      </div>
      ${warnUnknown}
      <div class="smx-note">
        被引用数: ${g.source === 'openalex' ? 'OpenAlex' : 'Google Scholar'} ・
        著者位置は OpenAlex の著者リスト（未照合の論文は Scholar の著者表記）から判定 ・
        Top 10%/1% の割合は判定可能な論文に対する比率 ・
        c-score は Scholar の被引用数（自己引用込み）を使うため Stanford/Elsevier「Top 2%」データの値より高めに出ます。
        ${data.errors ? `・ OpenAlex 取得エラー ${data.errors} 件` : ''}
        ${data.ownerIds && data.ownerIds.length ? `・ OpenAlex 著者 ID: ${data.ownerIds.map((id) => `<a href="https://openalex.org/${esc(id)}" target="_blank" rel="noopener">${esc(id)}</a>`).join(', ')}` : ''}
      </div>`;
    annotateRows();
  }

  // ------------------------------------------------------------------ row badges

  function badgeHtml(p) {
    const b = [];
    if (p.position && p.position !== 'unknown' && p.position !== 'middle') {
      const src = p.positionSource === 'scholar' ? '（Scholar の著者表記から推定）' : '';
      b.push(`<span class="smx-b smx-b-${p.position}" title="${esc(SM.POSITION_LABELS[p.position] + '著者' + src)}">${SM.POSITION_LABELS[p.position]}</span>`);
    } else if (p.position === 'middle') {
      b.push(`<span class="smx-b smx-b-middle" title="中間著者">中間</span>`);
    }
    if (p.corresponding) b.push(`<span class="smx-b smx-b-corr" title="責任著者 (OpenAlex)">責任</span>`);
    if (p.oa) {
      const pct = p.oa.pct != null ? `OpenAlex 分野・年正規化パーセンタイル: ${(p.oa.pct * 100).toFixed(1)}` : 'パーセンタイル未算出';
      const fw = p.oa.fwci != null ? ` / FWCI ${p.oa.fwci.toFixed(2)}` : '';
      if (p.oa.top1) b.push(`<span class="smx-b smx-b-top1" title="${esc(pct + fw)}">Top 1%</span>`);
      else if (p.oa.top10) b.push(`<span class="smx-b smx-b-top10" title="${esc(pct + fw)}">Top 10%</span>`);
      else b.push(`<a class="smx-b smx-b-oa" href="https://openalex.org/${esc(p.oa.id)}" target="_blank" rel="noopener" title="${esc(pct + fw)}">OA</a>`);
    }
    return b.join('');
  }

  function annotateRows() {
    if (!data) return;
    const byKey = new Map(data.papers.map((p) => [p.key, p]));
    document.querySelectorAll('#gsc_a_b tr.gsc_a_tr').forEach((tr) => {
      const old = tr.querySelector('.smx-badges');
      if (old) old.remove();
      if (!settings.showBadges) return;
      const r = parseRow(tr);
      const p = r && byKey.get(r.key);
      if (!p) return;
      const html = badgeHtml(p);
      if (!html) return;
      const span = document.createElement('span');
      span.className = 'smx-badges';
      span.innerHTML = html;
      tr.querySelector('a.gsc_a_at').insertAdjacentElement('afterend', span);
    });
  }

  function observeRows() {
    const tbody = document.getElementById('gsc_a_b');
    if (!tbody || rowObserver) return;
    let t = null;
    rowObserver = new MutationObserver((muts) => {
      if (!muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && n.matches && n.matches('tr.gsc_a_tr')))) return;
      clearTimeout(t);
      t = setTimeout(annotateRows, 100);
    });
    rowObserver.observe(tbody, { childList: true });
  }

  // ------------------------------------------------------------------ CSV

  function exportCsv() {
    if (!data) return;
    const cols = [
      'title', 'year', 'venue', 'scholar_citations', 'authors_scholar', 'position', 'position_source',
      'corresponding', 'n_authors', 'openalex_id', 'doi', 'openalex_citations', 'percentile', 'top10', 'top1', 'fwci'
    ];
    const q = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(',')];
    for (const p of data.papers) {
      const o = p.oa || {};
      lines.push([
        p.title, p.year, p.venue, p.cites, p.authors, p.position, p.positionSource, p.corresponding ? 1 : 0,
        p.nAuthors, o.id, o.doi, o.cites, o.pct, o.top10 == null ? '' : o.top10 ? 1 : 0,
        o.top1 == null ? '' : o.top1 ? 1 : 0, o.fwci
      ].map(q).join(','));
    }
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `scholar-metrics-${userId}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  // ------------------------------------------------------------------ boot

  async function init() {
    await loadSettings();
    panel = buildPanel();
    if (await storageGet(COLLAPSE_KEY)) panel.classList.add('smx-collapsed');
    observeRows();
    const cached = await storageGet(CACHE_KEY);
    const maxAge = settings.cacheDays * 86400000;
    if (cached && cached.v === SM.VERSION) {
      data = cached;
      render();
      if (settings.autoRun && Date.now() - cached.ts > maxAge) run();
    } else if (settings.autoRun) {
      run();
    } else {
      renderIdle();
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || running) return;
      loadSettings().then(() => (data ? render() : null));
    });
  }

  init();
})();

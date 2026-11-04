/*
 * Scholar Metrics — pure calculation helpers (no DOM / chrome APIs).
 * Shared by the content script and the options page, and loadable from Node for tests.
 */
(function (root) {
  'use strict';

  const SM = {};

  SM.VERSION = 1;
  SM.METRIC_KEYS = ['nc', 'h', 'hm', 'ncs', 'ncsf', 'ncsfl'];

  SM.METRIC_LABELS = {
    nc: { short: 'NC', label: '総被引用数' },
    h: { short: 'H', label: 'h-index' },
    hm: { short: 'Hm', label: '共著者数補正 h-index (Schreiber)' },
    ncs: { short: 'NCS', label: '単著論文の被引用数' },
    ncsf: { short: 'NCSF', label: '単著＋筆頭著者論文の被引用数' },
    ncsfl: { short: 'NCSFL', label: '単著＋筆頭＋最終著者論文の被引用数' }
  };

  // Reference maxima used to normalise each indicator: c = Σ ln(1+x) / ln(1+max).
  // Rough values for a career-long, all-field population; editable on the options page.
  SM.DEFAULT_CMAX = { nc: 350000, h: 280, hm: 130, ncs: 60000, ncsf: 180000, ncsfl: 300000 };

  SM.DEFAULT_SETTINGS = {
    autoRun: true,
    citationSource: 'scholar', // 'scholar' | 'openalex'
    maxPapers: 1000,
    cacheDays: 7,
    showBadges: true,
    nameAliases: '',
    openalexAuthorIds: '',
    mailto: '',
    apiKey: '',
    cmax: Object.assign({}, SM.DEFAULT_CMAX)
  };

  SM.mergeSettings = function (stored) {
    const s = Object.assign({}, SM.DEFAULT_SETTINGS, stored || {});
    s.cmax = Object.assign({}, SM.DEFAULT_CMAX, (stored && stored.cmax) || {});
    for (const k of SM.METRIC_KEYS) {
      const v = Number(s.cmax[k]);
      s.cmax[k] = isFinite(v) && v > 0 ? v : SM.DEFAULT_CMAX[k];
    }
    s.maxPapers = Math.max(20, Math.min(5000, Number(s.maxPapers) || SM.DEFAULT_SETTINGS.maxPapers));
    s.cacheDays = Math.max(0, Number(s.cacheDays));
    if (!isFinite(s.cacheDays)) s.cacheDays = SM.DEFAULT_SETTINGS.cacheDays;
    if (s.citationSource !== 'openalex') s.citationSource = 'scholar';
    return s;
  };

  // ---------------------------------------------------------------- text utils

  const stripMarks = (s) => String(s == null ? '' : s).normalize('NFKD').replace(/\p{M}/gu, '');

  SM.normTitle = function (t) {
    return stripMarks(
      String(t == null ? '' : t)
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+);/g, ' ')
    )
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  };

  function bigrams(s) {
    const x = s.replace(/ /g, '');
    const m = new Map();
    for (let i = 0; i < x.length - 1; i++) {
      const b = x.substr(i, 2);
      m.set(b, (m.get(b) || 0) + 1);
    }
    return { m, n: Math.max(0, x.length - 1) };
  }

  // Dice coefficient on character bigrams of normalised titles (works for CJK too).
  SM.titleSim = function (a, b, bgA, bgB) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    const A = bgA || bigrams(a);
    const B = bgB || bigrams(b);
    if (!A.n || !B.n) return 0;
    let inter = 0;
    for (const [k, v] of A.m) {
      const w = B.m.get(k);
      if (w) inter += Math.min(v, w);
    }
    return (2 * inter) / (A.n + B.n);
  };
  SM.bigrams = bigrams;

  // Numbers / roman numerals carry meaning ("Part II", "2nd edition", "Study 3"): they must agree.
  SM.titleNumbers = function (norm) {
    return (norm.match(/\b(\d+|ii|iii|iv|vi|vii|viii|ix)\b/g) || []).sort().join(' ');
  };

  // ---------------------------------------------------------------- names

  const HONORIFICS = new Set([
    'phd', 'md', 'dr', 'prof', 'professor', 'mba', 'msc', 'bsc', 'frs', 'facc', 'frcp', 'facs',
    'jr', 'sr', 'ii', 'iii', 'iv', 'dds', 'mph', 'dphil', 'peng', 'feng', 'fieee', 'ieee', 'fellow'
  ]);

  // Returns [{t: lowercase token, init: looks like initials}]
  SM.nameTokens = function (s) {
    const cleaned = stripMarks(s)
      .replace(/\bPh\.?\s?D\.?/gi, ' ')
      .replace(/\bM\.D\.?/g, ' ')
      .replace(/[-‐‑‒–—]/g, ' ');
    const out = [];
    for (const raw0 of cleaned.split(/[\s,，、;]+/)) {
      if (!raw0) continue;
      // "J.K." → "JK"; "K.Yoshioka" → "K", "Yoshioka"
      const pieces = /^([A-Za-z]\.)+[A-Za-z]{2,}$/.test(raw0)
        ? raw0.replace(/^((?:[A-Za-z]\.)+)/, '$1 ').split(' ')
        : [raw0];
      for (const piece of pieces) {
        const raw = piece.replace(/[.'’‘`"“”]/g, '');
        if (!raw) continue;
        const t = raw.toLowerCase();
        if (HONORIFICS.has(t)) continue;
        const init = raw.length === 1 || /^[A-Z]{1,3}$/.test(raw);
        out.push({ t, init });
      }
    }
    return out;
  };

  const compactName = (s) => stripMarks(s).toLowerCase().replace(/[\s,.\-・･·'’]/g, '');
  const isLatinToken = (t) => /^[a-z0-9]+$/.test(t);

  SM.ownerVariants = function (profileName, aliases) {
    const parts = [];
    String(profileName || '')
      .split(/[()（）[\]［］/|｜]/)
      .forEach((p) => { if (p.trim()) parts.push(p.trim()); });
    String(aliases || '')
      .split(/\n|;/)
      .forEach((p) => { if (p.trim()) parts.push(p.trim()); });
    const seen = new Set();
    const out = [];
    for (const p of parts) {
      const tokens = SM.nameTokens(p);
      const compact = compactName(p);
      if (!tokens.length || seen.has(compact)) continue;
      seen.add(compact);
      out.push({ raw: p, tokens, compact });
    }
    return out;
  };

  function givenCompatible(g, c) {
    if (!g.t || !c.t) return false;
    if (!isLatinToken(g.t) || !isLatinToken(c.t)) return g.t === c.t;
    if (g.t[0] !== c.t[0]) return false;
    if (g.init || c.init) return true; // initials: first letter agreement is all we can check
    return g.t.startsWith(c.t) || c.t.startsWith(g.t); // "jun" vs "junichi"
  }

  // Does the candidate name string refer to the profile owner?
  SM.nameMatches = function (variants, candidate) {
    if (!candidate) return false;
    const C = SM.nameTokens(candidate);
    if (!C.length) return false;
    const cc = compactName(candidate);
    for (const v of variants) {
      if (v.compact.length >= 2 && v.compact === cc) return true;
      const V = v.tokens;
      if (V.length === 1) {
        if (C.length === 1 && C[0].t === V[0].t) return true;
        continue;
      }
      for (const s of V) {
        if (s.init || s.t.length < 2) continue; // a surname must be spelled out
        const ci = C.findIndex((c) => c.t === s.t);
        if (ci < 0) continue;
        const rest = C.filter((_, i) => i !== ci);
        const given = V.filter((x) => x !== s);
        if (!rest.length || !given.length) continue;
        if (given.some((g) => rest.some((c) => givenCompatible(g, c)))) return true;
      }
    }
    return false;
  };

  // "A Vaswani, N Shazeer, ..." → { names: [...], truncated: true }
  SM.parseScholarAuthors = function (s) {
    const str = String(s || '').trim();
    const truncated = /(\.\.\.|…)\s*$/.test(str);
    const names = str
      .replace(/(\.\.\.|…)\s*$/, '')
      .split(/\s*,\s*/)
      .map((x) => x.trim())
      .filter(Boolean);
    return { names, truncated };
  };

  // ---------------------------------------------------------------- indices

  SM.hIndex = function (cites) {
    const c = cites.slice().sort((a, b) => b - a);
    let h = 0;
    while (h < c.length && c[h] >= h + 1) h++;
    return h;
  };

  // Schreiber's hm-index: papers ranked by citations, each counted fractionally (1/#authors).
  SM.hmIndex = function (items) {
    const c = items.slice().sort((a, b) => b.cites - a.cites);
    let reff = 0;
    let hm = 0;
    for (const p of c) {
      const next = reff + 1 / Math.max(1, p.nAuthors || 1);
      if (p.cites >= next) {
        reff = next;
        hm = reff;
      } else break;
    }
    return hm;
  };

  SM.cScore = function (vals, cmax) {
    const parts = {};
    let total = 0;
    for (const k of SM.METRIC_KEYS) {
      const v = Math.max(0, Number(vals[k]) || 0);
      const m = Number(cmax[k]) || SM.DEFAULT_CMAX[k];
      parts[k] = Math.log(1 + v) / Math.log(1 + m);
      total += parts[k];
    }
    return { total, parts };
  };

  SM.POSITIONS = ['single', 'first', 'last', 'middle', 'unknown'];
  SM.POSITION_LABELS = {
    single: '単著',
    first: '筆頭',
    last: '最終',
    middle: '中間',
    unknown: '不明',
    corresponding: '責任'
  };

  SM.paperCites = (p, source) => (source === 'openalex' ? (p.oa ? p.oa.cites || 0 : 0) : p.cites || 0);

  SM.aggregate = function (papers, settings) {
    const s = SM.mergeSettings(settings);
    const mk = () => ({ n: 0, cites: 0, classified: 0, top10: 0, top1: 0 });
    const cats = {
      all: mk(), single: mk(), first: mk(), last: mk(), middle: mk(), unknown: mk(),
      firstOrSingle: mk(), sfl: mk(), corresponding: mk()
    };
    const add = (c, p, cites) => {
      c.n++;
      c.cites += cites;
      if (p.oa && p.oa.top10 != null) {
        c.classified++;
        if (p.oa.top10) c.top10++;
        if (p.oa.top1) c.top1++;
      }
    };
    let matched = 0;
    let fwciSum = 0;
    let fwciN = 0;
    const citesArr = [];
    const hmItems = [];
    for (const p of papers) {
      const cites = SM.paperCites(p, s.citationSource);
      const pos = SM.POSITIONS.includes(p.position) ? p.position : 'unknown';
      add(cats.all, p, cites);
      add(cats[pos], p, cites);
      if (pos === 'single' || pos === 'first') add(cats.firstOrSingle, p, cites);
      if (pos === 'single' || pos === 'first' || pos === 'last') add(cats.sfl, p, cites);
      if (p.corresponding) add(cats.corresponding, p, cites);
      if (p.oa) {
        matched++;
        if (p.oa.fwci != null && isFinite(p.oa.fwci)) {
          fwciSum += p.oa.fwci;
          fwciN++;
        }
      }
      citesArr.push(cites);
      hmItems.push({ cites, nAuthors: p.nAuthors || 1 });
    }
    const vals = {
      nc: cats.all.cites,
      h: SM.hIndex(citesArr),
      hm: SM.hmIndex(hmItems),
      ncs: cats.single.cites,
      ncsf: cats.firstOrSingle.cites,
      ncsfl: cats.sfl.cites
    };
    const c = SM.cScore(vals, s.cmax);
    return {
      cats,
      vals,
      cscore: c.total,
      parts: c.parts,
      matched,
      total: papers.length,
      positionKnown: papers.length - cats.unknown.n,
      meanFwci: fwciN ? fwciSum / fwciN : null,
      fwciN,
      source: s.citationSource
    };
  };

  SM.shortId = (id) => String(id || '').replace(/^https?:\/\/openalex\.org\//i, '').toUpperCase();

  SM.parseAuthorIds = (s) =>
    String(s || '')
      .split(/[\s,;|]+/)
      .map((x) => SM.shortId(x.trim()))
      .filter((x) => /^A\d+$/.test(x));

  root.ScholarMetrics = SM;
  if (typeof module !== 'undefined' && module.exports) module.exports = SM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ============================================================================
 * ずんだもんと学ぶアナログ回路 — Publication-Grade Interactive CMOS Lab Suite
 * Zero-dependency, bilingual (JA / EN), HiDPI Canvas2D, responsive (340px–740px+)
 *
 * Host markup:
 *   <div class="z-demo-card" data-zdemo="DEMO_ID" data-preset="OPTIONAL_PRESET">
 *     ... <div class="z-demo-mount"></div> ...
 *   </div>
 *
 * Supported DEMO_IDs:
 *   1. cs_amp_lab      (Ep 03 / Ep 04)
 *   2. amp3_compare    (Ep 05)
 *   3. cascode_lab     (Ep 06)
 *   4. diff_pair_lab   (Ep 07)
 *   5. opamp_fb_lab    (Ep 08)
 *   6. noise_psd_lab   (Ep 09)
 *   7. miller_bode_lab (Ep 10 / Ep 11 / Ep 12)
 * ============================================================================ */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Teaching CMOS Device Constants (Ep 01–08) & Oscilloscope Color Palette
  // ---------------------------------------------------------------------------
  var DEV = {
    VDD: 1.8,      // Supply voltage [V]
    K: 2.0,        // NMOS mu_n*Cox*(W/L) [mA/V^2]
    KP: 2.0,       // Matched PMOS active-load K [mA/V^2]
    VTH: 0.4,      // Threshold voltage [V]
    LAM: 0.1,      // Channel-length modulation at L=0.18um [V^-1]
    GMB_RATIO: 0.2 // Body-effect ratio g_mb / g_m
  };

  var COL = {
    bg:       "#16181D",
    panel:    "#1B1E24",
    grid:     "#262A31",
    gridSub:  "#1F232A",
    axis:     "#6B7380",
    edge:     "#2E333D",
    fg:       "#E6E8EB",
    muted:    "#9BA2AB",
    gold:     "#F7D96F",
    blue:     "#4FC3F7",
    teal:     "#80CBC4",
    amber:    "#FFB74D",
    coral:    "#EF9A9A",
    lavender: "#B39DDB",
    green:    "#8BC34A",
    red:      "#F06262"
  };

  var FONT_SANS = '"BIZ UDPGothic", "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
  var FONT_MONO = '"JetBrains Mono", ui-monospace, "SFMono-Regular", Consolas, monospace';

  // ---------------------------------------------------------------------------
  // 2. Numeric, Formatting & MOSFET Physics Helpers
  // ---------------------------------------------------------------------------
  function fin(v, dflt) {
    return (typeof v === "number" && isFinite(v)) ? v : (dflt === undefined ? 0 : dflt);
  }

  function clamp(v, lo, hi) {
    v = fin(v, lo);
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function par(a, b) {
    if (!isFinite(a) || a <= 0) return isFinite(b) && b > 0 ? b : Infinity;
    if (!isFinite(b) || b <= 0) return a;
    return (a * b) / (a + b);
  }

  function isEn() {
    if (typeof document === "undefined" || !document.documentElement) return false;
    return /^en\b/i.test(String(document.documentElement.lang || ""));
  }

  function fmtSigned(v, digits) {
    digits = digits === undefined ? 2 : digits;
    v = fin(v, 0);
    var eps = 0.5 * Math.pow(10, -digits);
    if (Math.abs(v) < eps) v = 0;
    var s = Math.abs(v).toFixed(digits);
    return (v < 0 ? "\u2212" : "+") + s;
  }

  function fmtNum(v, digits) {
    digits = digits === undefined ? 2 : digits;
    v = fin(v, 0);
    var eps = 0.5 * Math.pow(10, -digits);
    if (Math.abs(v) < eps) v = 0;
    return v.toFixed(digits).replace("-", "\u2212");
  }

  function fmtOhmK(kOhm) {
    if (!isFinite(kOhm) || kOhm > 1e8) return "\u221E";
    if (kOhm >= 1000) return fmtNum(kOhm / 1000, kOhm >= 10000 ? 1 : 2) + " M\u03A9";
    if (kOhm >= 1) return fmtNum(kOhm, kOhm >= 100 ? 0 : (kOhm >= 10 ? 1 : 2)) + " k\u03A9";
    return fmtNum(kOhm * 1000, 0) + " \u03A9";
  }

  function fmtFreq(hz) {
    if (!isFinite(hz) || hz <= 0) return "\u221E";
    if (hz >= 1e9) return fmtNum(hz / 1e9, 2) + " GHz";
    if (hz >= 1e6) return fmtNum(hz / 1e6, hz >= 100e6 ? 0 : (hz >= 10e6 ? 1 : 2)) + " MHz";
    if (hz >= 1e3) return fmtNum(hz / 1e3, hz >= 100e3 ? 0 : (hz >= 10e3 ? 1 : 2)) + " kHz";
    return fmtNum(hz, hz >= 100 ? 0 : 1) + " Hz";
  }

  function fmtCurrMa(iMa) {
    iMa = fin(iMa, 0);
    if (Math.abs(iMa) >= 0.1) return fmtNum(iMa, 3) + " mA";
    return fmtNum(iMa * 1000, 1) + " \u00B5A";
  }

  function fmtGainVal(g, showSign) {
    if (!isFinite(g)) return "\u221E";
    var ag = Math.abs(g);
    var d = ag >= 100 ? 0 : (ag >= 10 ? 1 : 2);
    if (showSign) return fmtSigned(g, d) + "\u00D7";
    return fmtNum(ag, d) + "\u00D7";
  }

  function logMap(u01, lo, hi) {
    return lo * Math.pow(hi / lo, clamp(u01, 0, 1));
  }

  function logUnmap(val, lo, hi) {
    return clamp(Math.log(Math.max(val, lo) / lo) / Math.log(hi / lo), 0, 1);
  }

  // Exact square-law MOSFET (V in [V], I in [mA], gm/gds in [mS], R in [kOhm])
  // C1 continuous across Vds = Vov, strictly monotonic for Vov > 0.
  function mosEval(vds, vgs, k, vth, lam) {
    k = k === undefined ? DEV.K : k;
    vth = vth === undefined ? DEV.VTH : vth;
    lam = lam === undefined ? DEV.LAM : lam;
    vds = Math.max(0, fin(vds, 0));
    var vov = fin(vgs, 0) - vth;
    if (vov <= 0) {
      return { id: 0, gm: 0, gds: 0, vov: vov, region: "cutoff" };
    }
    var clm = 1 + lam * vds;
    if (vds < vov) {
      var core = vov * vds - 0.5 * vds * vds;
      var id = k * core * clm;
      var gm = k * vds * clm;
      var gds = k * (vov - vds) * clm + k * core * lam;
      return { id: id, gm: gm, gds: Math.max(gds, 1e-9), vov: vov, region: "linear" };
    }
    var sat0 = 0.5 * k * vov * vov;
    return {
      id: sat0 * clm,
      gm: k * vov * clm,
      gds: Math.max(sat0 * lam, 1e-9),
      vov: vov,
      region: "sat"
    };
  }

  // Guaranteed monotonic bisection solver on [lo, hi]
  function bisect(fn, lo, hi, iters) {
    iters = iters || 56;
    var flo = fn(lo);
    var fhi = fn(hi);
    if (!isFinite(flo) || !isFinite(fhi)) return 0.5 * (lo + hi);
    if (flo === 0) return lo;
    if (fhi === 0) return hi;
    if ((flo > 0) === (fhi > 0)) {
      return Math.abs(flo) <= Math.abs(fhi) ? lo : hi;
    }
    for (var i = 0; i < iters; i++) {
      var mid = 0.5 * (lo + hi);
      var fm = fn(mid);
      if (fm === 0 || Math.abs(hi - lo) < 1e-11) return mid;
      if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else { hi = mid; }
    }
    return 0.5 * (lo + hi);
  }

  // ---------------------------------------------------------------------------
  // 3. Canvas2D Drawing & Anti-Overlap Layout Primitives
  // ---------------------------------------------------------------------------
  function setupCanvas(canvas, wrap, hDesktop, hMobile) {
    var rectW = 0;
    if (wrap) {
      rectW = wrap.clientWidth || (wrap.getBoundingClientRect ? wrap.getBoundingClientRect().width : 0) || 0;
    }
    if (!rectW && canvas) {
      rectW = canvas.clientWidth || (canvas.getBoundingClientRect ? canvas.getBoundingClientRect().width : 0) || 0;
    }
    var W = Math.max(260, Math.round(rectW || 680));
    var stacked = W < 520;
    var H = stacked ? hMobile : hDesktop;
    var dpr = (typeof window !== "undefined" && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
    var pw = Math.round(W * dpr);
    var ph = Math.round(H * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    if (canvas.style) {
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
    }
    var ctx = canvas.getContext("2d");
    if (ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
    return { ctx: ctx, W: W, H: H, stacked: stacked };
  }

  function splitTwoPanels(W, H, stacked, ratioLeft) {
    var pad = 10;
    var gap = stacked ? 10 : 12;
    if (stacked) {
      var h1 = Math.round((H - 2 * pad - gap) * 0.50);
      var h2 = H - 2 * pad - gap - h1;
      return [
        { x: pad, y: pad, w: W - 2 * pad, h: h1 },
        { x: pad, y: pad + h1 + gap, w: W - 2 * pad, h: h2 }
      ];
    }
    var frac = ratioLeft || 0.50;
    var w1 = Math.round((W - 2 * pad - gap) * frac);
    var w2 = W - 2 * pad - gap - w1;
    return [
      { x: pad, y: pad, w: w1, h: H - 2 * pad },
      { x: pad + w1 + gap, y: pad, w: w2, h: H - 2 * pad }
    ];
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPanelFrame(ctx, p, title) {
    roundRect(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.fillStyle = COL.panel;
    ctx.fill();
    ctx.strokeStyle = COL.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (title) {
      ctx.save();
      ctx.font = "700 11px " + FONT_SANS;
      ctx.fillStyle = COL.fg;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(truncateText(ctx, title, p.w - 18), p.x + 10, p.y + 7);
      ctx.restore();
    }
  }

  function measureW(ctx, str) {
    if (!str) return 0;
    if (ctx.measureText) {
      var m = ctx.measureText(str);
      if (m && isFinite(m.width) && m.width > 0) return m.width;
    }
    return String(str).length * 7;
  }

  function truncateText(ctx, str, maxW) {
    str = String(str || "");
    if (measureW(ctx, str) <= maxW) return str;
    var out = str;
    while (out.length > 2 && measureW(ctx, out + "\u2026") > maxW) {
      out = out.slice(0, -1);
    }
    return out + "\u2026";
  }

  function drawTextClamped(ctx, text, x, y, bounds, opts) {
    opts = opts || {};
    var fs = opts.fs || 10.5;
    var font = (opts.weight ? opts.weight + " " : "") + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = opts.color || COL.fg;
    ctx.textBaseline = opts.baseline || "middle";
    var align = opts.align || "left";
    var tw = measureW(ctx, text);
    var pad = 3;
    var tx = fin(x, bounds.x);
    var ty = fin(y, bounds.y + fs);
    if (align === "center") {
      if (tx - tw * 0.5 < bounds.x + pad) tx = bounds.x + pad + tw * 0.5;
      if (tx + tw * 0.5 > bounds.x + bounds.w - pad) tx = bounds.x + bounds.w - pad - tw * 0.5;
    } else if (align === "right") {
      if (tx - tw < bounds.x + pad) tx = bounds.x + pad + tw;
      if (tx > bounds.x + bounds.w - pad) tx = bounds.x + bounds.w - pad;
    } else {
      if (tx < bounds.x + pad) tx = bounds.x + pad;
      if (tx + tw > bounds.x + bounds.w - pad) tx = Math.max(bounds.x + pad, bounds.x + bounds.w - pad - tw);
    }
    var minY = bounds.y + (opts.baseline === "top" ? 2 : fs * 0.6);
    var maxY = bounds.y + bounds.h - (opts.baseline === "bottom" ? 2 : fs * 0.6);
    ty = clamp(ty, minY, maxY);
    ctx.textAlign = align;
    ctx.fillText(text, tx, ty);
    ctx.restore();
  }

  function drawBadge(ctx, text, cx, cy, bounds, opts) {
    opts = opts || {};
    var fs = opts.fs || 10;
    var px = opts.px || 5;
    var py = opts.py || 2.5;
    ctx.save();
    ctx.font = "700 " + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    var tw = measureW(ctx, text);
    var bw = tw + px * 2;
    var bh = fs + py * 2;
    var bx = clamp(fin(cx, bounds.x) - bw * 0.5, bounds.x + 2, bounds.x + bounds.w - bw - 2);
    var by = clamp(fin(cy, bounds.y) - bh * 0.5, bounds.y + 2, bounds.y + bounds.h - bh - 2);
    roundRect(ctx, bx, by, bw, bh, 4);
    ctx.fillStyle = opts.bg || "rgba(22, 24, 29, 0.90)";
    ctx.fill();
    if (opts.border !== false) {
      ctx.strokeStyle = opts.border || opts.color || COL.edge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = opts.color || COL.fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + bw * 0.5, by + bh * 0.5 + 0.5);
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }

  function drawLegendRow(ctx, items, x, y, maxW) {
    // Renders compact horizontal legend strip with auto-wrap if narrow
    ctx.save();
    ctx.font = "600 9.5px " + FONT_SANS;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var cx = x;
    var cy = y;
    var lineH = 13;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var tw = measureW(ctx, it.label);
      var segW = 16 + tw + 10;
      if (cx > x && cx + segW > x + maxW) {
        cx = x;
        cy += lineH;
      }
      ctx.save();
      ctx.strokeStyle = it.color;
      ctx.lineWidth = it.w || 2;
      if (it.dash) ctx.setLineDash(it.dash);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = COL.muted;
      ctx.fillText(it.label, cx + 15, cy + 0.5);
      cx += segW;
    }
    ctx.restore();
    return cy + lineH * 0.5;
  }

  function strokeCurve(ctx, pts, color, lw, dash) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    var started = false;
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0], y = pts[i][1];
      if (!isFinite(x) || !isFinite(y)) { started = false; continue; }
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDot(ctx, x, y, r, color, halo) {
    x = fin(x, 0); y = fin(y, 0);
    ctx.save();
    if (halo) {
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = COL.bg;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Spread 1D label centers apart so no two labels collide within [lo, hi]
  function spread1D(items, minGap, lo, hi) {
    if (items.length <= 1) return items;
    var sorted = items.slice().sort(function (a, b) { return a.pos - b.pos; });
    for (var iter = 0; iter < 12; iter++) {
      for (var i = 0; i < sorted.length; i++) {
        sorted[i].pos = clamp(sorted[i].pos, lo, hi);
      }
      for (var j = 0; j < sorted.length - 1; j++) {
        var gap = sorted[j + 1].pos - sorted[j].pos;
        if (gap < minGap) {
          var push = 0.5 * (minGap - gap);
          sorted[j].pos -= push;
          sorted[j + 1].pos += push;
        }
      }
      // Re-clamp top/bottom gently
      if (sorted[0].pos < lo) {
        sorted[0].pos = lo;
        for (var k = 1; k < sorted.length; k++) {
          if (sorted[k].pos < sorted[k - 1].pos + minGap) sorted[k].pos = sorted[k - 1].pos + minGap;
        }
      }
      var last = sorted.length - 1;
      if (sorted[last].pos > hi) {
        sorted[last].pos = hi;
        for (var m = last - 1; m >= 0; m--) {
          if (sorted[m].pos > sorted[m + 1].pos - minGap) sorted[m].pos = sorted[m + 1].pos - minGap;
        }
      }
    }
    return sorted;
  }

  // Coordinate-plot helper (linear or log10 on X and/or Y)
  function createPlot(ctx, box, cfg) {
    var xLog = !!cfg.xLog, yLog = !!cfg.yLog;
    var x0 = xLog ? Math.log10(cfg.xMin) : cfg.xMin;
    var x1 = xLog ? Math.log10(cfg.xMax) : cfg.xMax;
    var y0 = yLog ? Math.log10(cfg.yMin) : cfg.yMin;
    var y1 = yLog ? Math.log10(cfg.yMax) : cfg.yMax;
    function sx(v) {
      var u = xLog ? Math.log10(Math.max(v, 1e-30)) : v;
      return box.x + ((u - x0) / (x1 - x0)) * box.w;
    }
    function sy(v) {
      var u = yLog ? Math.log10(Math.max(v, 1e-30)) : v;
      return box.y + box.h - ((u - y0) / (y1 - y0)) * box.h;
    }
    function syClamped(v) {
      return clamp(sy(v), box.y, box.y + box.h);
    }

    // Background & grid
    ctx.save();
    ctx.fillStyle = COL.bg;
    ctx.fillRect(box.x, box.y, box.w, box.h);

    // X ticks
    var xTicks = cfg.xTicks || [];
    ctx.font = "500 9.5px " + FONT_MONO;
    var lastXLabelRight = -1e9;
    for (var i = 0; i < xTicks.length; i++) {
      var xv = xTicks[i].v !== undefined ? xTicks[i].v : xTicks[i];
      var xl = xTicks[i].l !== undefined ? xTicks[i].l : String(xv);
      var px = Math.round(sx(xv)) + 0.5;
      if (px < box.x - 1 || px > box.x + box.w + 1) continue;
      ctx.strokeStyle = COL.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, box.y);
      ctx.lineTo(px, box.y + box.h);
      ctx.stroke();
      if (!cfg.hideXLabels) {
        var tw = measureW(ctx, xl);
        var lx = clamp(px, box.x + tw * 0.5, box.x + box.w - tw * 0.5);
        if (lx - tw * 0.5 >= lastXLabelRight + 6) {
          ctx.fillStyle = COL.muted;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillText(xl, lx, box.y + box.h + 4);
          lastXLabelRight = lx + tw * 0.5;
        }
      }
    }

    // Y ticks
    var yTicks = cfg.yTicks || [];
    var lastYLabelBottom = 1e9;
    for (var j = 0; j < yTicks.length; j++) {
      var yv = yTicks[j].v !== undefined ? yTicks[j].v : yTicks[j];
      var yl = yTicks[j].l !== undefined ? yTicks[j].l : String(yv);
      var py = Math.round(sy(yv)) + 0.5;
      if (py < box.y - 1 || py > box.y + box.h + 1) continue;
      ctx.strokeStyle = COL.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box.x, py);
      ctx.lineTo(box.x + box.w, py);
      ctx.stroke();
      if (Math.abs(py - lastYLabelBottom) >= 12) {
        ctx.fillStyle = COL.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yl, box.x - 5, py);
        lastYLabelBottom = py;
      }
    }

    // Axes border
    ctx.strokeStyle = COL.axis;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

    // Axis titles
    if (cfg.xLabel) {
      ctx.font = "600 9.5px " + FONT_SANS;
      ctx.fillStyle = COL.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(cfg.xLabel, box.x + box.w, box.y + box.h + 16);
    }
    if (cfg.yLabel) {
      ctx.font = "600 9.5px " + FONT_SANS;
      ctx.fillStyle = COL.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(cfg.yLabel, box.x, box.y - 3);
    }
    ctx.restore();

    return { box: box, sx: sx, sy: sy, syClamped: syClamped };
  }

  // ---------------------------------------------------------------------------
  // 4. Shared DOM Scaffolding (Matches site.css .z-demo-* classes verbatim)
  // ---------------------------------------------------------------------------
  var uidCounter = 0;

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function buildShell(host, spec, EN) {
    var mount = host.querySelector(".z-demo-mount");
    if (!mount) {
      var hasHead = !!host.querySelector(".z-demo-head");
      var body = host.querySelector(".z-demo-body");
      if (!hasHead) {
        var head = el("div", "z-demo-head", host);
        el("span", "z-demo-badge", head, EN ? "LAB" : "\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF");
        el("span", "z-demo-title", head, EN ? spec.titleEn : spec.titleJa);
      }
      mount = body || el("div", "z-demo-body", host);
    }
    mount.innerHTML = "";

    var controls = el("div", "z-demo-controls", mount);
    var presetsRow = el("div", "z-demo-presets", controls);
    var slidersBox = el("div", "z-demo-sliders", controls);
    var canvasWrap = el("div", "z-demo-canvas-wrap", mount);
    var canvas = el("canvas", "z-demo-canvas", canvasWrap);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", EN ? spec.titleEn : spec.titleJa);
    var metricsGrid = el("div", "z-demo-metrics", mount);
    var noteEl = el("div", "z-demo-note", mount);
    noteEl.setAttribute("aria-live", "polite");

    function addButton(label, onClick, isActive) {
      var b = el("button", "z-demo-btn" + (isActive ? " is-active" : ""), presetsRow, label);
      b.type = "button";
      b.setAttribute("aria-pressed", isActive ? "true" : "false");
      b.addEventListener("click", onClick);
      return b;
    }

    function setBtnActive(btn, active) {
      if (!btn) return;
      if (active) {
        if (btn.className.indexOf("is-active") < 0) btn.className += " is-active";
        btn.setAttribute("aria-pressed", "true");
      } else {
        btn.className = btn.className.replace(/\s*\bis-active\b/g, "");
        btn.setAttribute("aria-pressed", "false");
      }
    }

    function addSlider(cfg) {
      var id = "zd-" + (++uidCounter);
      var row = el("div", "z-demo-slider", slidersBox);
      var lab = el("label", "", row, cfg.label);
      lab.setAttribute("for", id);
      var inp = el("input", "", row);
      inp.type = "range";
      inp.id = id;
      inp.min = String(cfg.min);
      inp.max = String(cfg.max);
      inp.step = String(cfg.step);
      inp.value = String(cfg.value);
      var valEl = el("span", "z-demo-val", row, "");
      function syncVal() {
        valEl.textContent = cfg.fmt ? cfg.fmt(Number(inp.value)) : inp.value;
      }
      inp.addEventListener("input", function () {
        syncVal();
        if (cfg.onInput) cfg.onInput(Number(inp.value));
      });
      syncVal();
      return {
        row: row, lab: lab, inp: inp, valEl: valEl,
        set: function (v) { inp.value = String(v); syncVal(); },
        get: function () { return Number(inp.value); },
        reconfigure: function (ncfg) {
          if (ncfg.label !== undefined) lab.textContent = ncfg.label;
          if (ncfg.min !== undefined) inp.min = String(ncfg.min);
          if (ncfg.max !== undefined) inp.max = String(ncfg.max);
          if (ncfg.step !== undefined) inp.step = String(ncfg.step);
          if (ncfg.fmt !== undefined) cfg.fmt = ncfg.fmt;
          if (ncfg.disabled !== undefined) inp.disabled = !!ncfg.disabled;
          if (ncfg.value !== undefined) inp.value = String(ncfg.value);
          syncVal();
        }
      };
    }

    function renderMetrics(list) {
      metricsGrid.innerHTML = "";
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var cls = "z-demo-metric" + (it.state ? " is-" + it.state : "");
        var card = el("div", cls, metricsGrid);
        el("div", "z-dm-lbl", card, it.label);
        el("div", "z-dm-val", card, it.value);
      }
    }

    function bindResize(redraw) {
      var rafId = 0;
      function schedule() {
        if (typeof requestAnimationFrame === "function") {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(function () { rafId = 0; redraw(); });
        } else {
          redraw();
        }
      }
      if (typeof ResizeObserver === "function") {
        var ro = new ResizeObserver(schedule);
        ro.observe(canvasWrap);
      }
      if (typeof window !== "undefined" && window.addEventListener) {
        window.addEventListener("resize", schedule);
      }
    }

    return {
      canvas: canvas, canvasWrap: canvasWrap, noteEl: noteEl,
      addButton: addButton, setBtnActive: setBtnActive,
      addSlider: addSlider, renderMetrics: renderMetrics,
      bindResize: bindResize
    };
  }

  // ===========================================================================
  // DEMO 1: cs_amp_lab (Ep 03 Resistive CS & Ep 04 Active PMOS Load)
  // ===========================================================================
  function mountCsAmpLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "ソース接地（CS）負荷線・波形歪み ＆ 能動負荷シミュレータ",
      titleEn: "Common-Source Load Line, Distortion & Active Load Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      res:     { mode: "res",    vgs: 0.75, rd: 6.0,  iref: 0.14, vin: 25  },
      res_lin: { mode: "res",    vgs: 0.85, rd: 12.0, iref: 0.14, vin: 25  },
      distort: { mode: "res",    vgs: 0.75, rd: 7.5,  iref: 0.14, vin: 160 },
      active:  { mode: "active", vgs: 0.76, rd: 6.0,  iref: 0.14, vin: 12  }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "res";
    var st = Object.assign({ activePreset: initKey }, PRESETS[initKey]);

    var btnMap = {};
    var presetList = [
      ["res",     L("抵抗負荷 (最適)", "Resistive (Optimal)")],
      ["res_lin", L("R_D 過大 (線形落ち!)", "Excess R_D (Triode!)")],
      ["distort", L("大振幅入力 (歪み発生)", "Large Swing (Distortion)")],
      ["active",  L("能動負荷 PMOS (第4回)", "Active PMOS Load (Ep 04)")]
    ];

    function syncPresetButtons() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    function configureSecondSlider() {
      if (st.mode === "active") {
        sl2.reconfigure({
          label: L("基準電流 I_ref", "Ref Current I_ref"),
          min: 0.05, max: 0.30, step: 0.005, value: st.iref,
          fmt: function (v) { return fmtNum(v, 3) + " mA"; }
        });
      } else {
        sl2.reconfigure({
          label: L("負荷抵抗 R_D", "Load R_D"),
          min: 1.0, max: 20.0, step: 0.5, value: st.rd,
          fmt: function (v) { return fmtNum(v, 1) + " k\u03A9"; }
        });
      }
    }

    presetList.forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var cfg = PRESETS[p[0]];
        st.mode = cfg.mode;
        st.vgs = cfg.vgs;
        st.rd = cfg.rd;
        st.iref = cfg.iref;
        st.vin = cfg.vin;
        st.activePreset = p[0];
        slVgs.set(st.vgs);
        configureSecondSlider();
        slVin.set(st.vin);
        syncPresetButtons();
        draw();
      }, initKey === p[0]);
    });

    var slVgs = ui.addSlider({
      label: L("バイアス V_GS", "Bias V_GS"),
      min: 0.50, max: 1.10, step: 0.005, value: st.vgs,
      fmt: function (v) { return fmtNum(v, 3) + " V"; },
      onInput: function (v) { st.vgs = v; st.activePreset = ""; syncPresetButtons(); draw(); }
    });
    var sl2 = ui.addSlider({
      label: L("負荷抵抗 R_D", "Load R_D"),
      min: 1.0, max: 20.0, step: 0.5, value: st.rd,
      fmt: function (v) { return fmtNum(v, 1) + " k\u03A9"; },
      onInput: function (v) {
        if (st.mode === "active") st.iref = v; else st.rd = v;
        st.activePreset = ""; syncPresetButtons(); draw();
      }
    });
    var slVin = ui.addSlider({
      label: L("入力振幅 v_in", "Input Amp v_in"),
      min: 5, max: 200, step: 1, value: st.vin,
      fmt: function (v) { return Math.round(v) + " mV"; },
      onInput: function (v) { st.vin = v; st.activePreset = ""; syncPresetButtons(); draw(); }
    });
    configureSecondSlider();

    function pmosVsgForRef(iref) {
      // Choose PMOS V_SG so saturation current at V_SD = VDD/2 equals iref
      var vovp = Math.sqrt(Math.max(1e-6, (2 * iref) / (DEV.KP * (1 + DEV.LAM * 0.9))));
      return DEV.VTH + vovp;
    }

    function solveOpPoint(vgsVal) {
      if (st.mode === "active") {
        var vsgp = pmosVsgForRef(st.iref);
        var vout = bisect(function (vo) {
          return mosEval(vo, vgsVal).id - mosEval(DEV.VDD - vo, vsgp, DEV.KP).id;
        }, 0, DEV.VDD);
        var n = mosEval(vout, vgsVal);
        var p = mosEval(DEV.VDD - vout, vsgp, DEV.KP);
        var av = -n.gm / Math.max(n.gds + p.gds, 1e-9);
        return { vout: vout, id: n.id, gm: n.gm, av: av, n: n, p: p, vsgp: vsgp };
      }
      var voutR = bisect(function (vo) {
        return mosEval(vo, vgsVal).id - (DEV.VDD - vo) / st.rd;
      }, 0, DEV.VDD);
      var nR = mosEval(voutR, vgsVal);
      var gLoad = 1 / st.rd;
      var avR = -nR.gm / Math.max(nR.gds + gLoad, 1e-9);
      return { vout: voutR, id: nR.id, gm: nR.gm, av: avR, n: nR, p: null, vsgp: 0 };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 300, 520);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.50);
      var pL = panels[0], pR = panels[1];

      var op = solveOpPoint(st.vgs);
      var avMag = Math.abs(op.av);
      var avDb = avMag > 1e-6 ? 20 * Math.log10(avMag) : -120;

      // ---- Left Panel: ID - VDS + Load Line / PMOS Curve + Q Point ----
      drawPanelFrame(ctx, pL, st.mode === "active"
        ? L("I_D–V_DS ＆ PMOS 能動負荷曲線", "I_D–V_DS & Active PMOS Load")
        : L("I_D–V_DS 曲線 ＆ 負荷線 (Load Line)", "I_D–V_DS Curves & Load Line"));

      var legEndL = drawLegendRow(ctx, [
        { label: "NMOS", color: COL.blue, w: 2 },
        { label: st.mode === "active" ? "PMOS" : L("負荷線", "Load"), color: st.mode === "active" ? COL.lavender : COL.amber, w: 2 },
        { label: L("境界", "Sat Bdry"), color: COL.teal, w: 1.5, dash: [4, 3] }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var yMax = st.mode === "active"
        ? Math.max(0.36, Math.ceil(Math.max(st.iref * 2.2, op.id * 1.5) * 10) / 10)
        : Math.max(0.50, Math.min(1.50, Math.ceil(Math.max(op.id * 1.65, (DEV.VDD / st.rd) * 1.05, 0.45) * 5) / 5));

      var yTicksL = [];
      var nYT = 4;
      for (var yi = 0; yi <= nYT; yi++) {
        var yv = (yMax * yi) / nYT;
        yTicksL.push({ v: yv, l: fmtNum(yv, 2) });
      }
      var xTicksL = pL.w < 270
        ? [{ v: 0, l: "0" }, { v: 0.6, l: "0.6" }, { v: 1.2, l: "1.2" }, { v: 1.8, l: "1.8" }]
        : [{ v: 0, l: "0" }, { v: 0.45, l: "0.45" }, { v: 0.9, l: "0.9" }, { v: 1.35, l: "1.35" }, { v: 1.8, l: "1.8" }];

      var boxL = {
        x: pL.x + 42,
        y: Math.max(pL.y + 48, legEndL + 16),
        w: pL.w - 54,
        h: pL.y + pL.h - Math.max(pL.y + 48, legEndL + 16) - 32
      };
      var plotL = createPlot(ctx, boxL, {
        xMin: 0, xMax: DEV.VDD, yMin: 0, yMax: yMax,
        xTicks: xTicksL, yTicks: yTicksL,
        xLabel: "V_DS = V_OUT [V]", yLabel: "I_D [mA]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      // Subtle shaded linear region under parabola
      ctx.beginPath();
      ctx.moveTo(plotL.sx(0), plotL.sy(0));
      for (var bi = 0; bi <= 60; bi++) {
        var bv = (DEV.VDD * bi) / 60;
        var bId = 0.5 * DEV.K * bv * bv * (1 + DEV.LAM * bv);
        ctx.lineTo(plotL.sx(bv), plotL.sy(Math.min(bId, yMax)));
      }
      ctx.lineTo(plotL.sx(0), plotL.sy(yMax));
      ctx.closePath();
      ctx.fillStyle = "rgba(128, 203, 196, 0.08)";
      ctx.fill();

      // Context family curves
      var fam = [0.60, 0.75, 0.90, 1.05];
      for (var fi = 0; fi < fam.length; fi++) {
        var fPts = [];
        for (var k = 0; k <= 70; k++) {
          var vx = (DEV.VDD * k) / 70;
          fPts.push([plotL.sx(vx), plotL.sy(mosEval(vx, fam[fi]).id)]);
        }
        strokeCurve(ctx, fPts, "rgba(79, 195, 247, 0.20)", 1.1);
      }

      // Saturation boundary parabola
      var satPts = [];
      for (var si = 0; si <= 70; si++) {
        var sv = (DEV.VDD * si) / 70;
        var sid = 0.5 * DEV.K * sv * sv * (1 + DEV.LAM * sv);
        if (sid <= yMax * 1.15) satPts.push([plotL.sx(sv), plotL.sy(sid)]);
      }
      strokeCurve(ctx, satPts, COL.teal, 1.4, [4, 3]);

      // Active NMOS curve at current V_GS
      var nPts = [];
      for (var ni = 0; ni <= 90; ni++) {
        var nv = (DEV.VDD * ni) / 90;
        nPts.push([plotL.sx(nv), plotL.sy(mosEval(nv, st.vgs).id)]);
      }
      strokeCurve(ctx, nPts, COL.blue, 2.3);

      // Load curve (straight line or inverted PMOS)
      var lPts = [];
      for (var li = 0; li <= 90; li++) {
        var lv = (DEV.VDD * li) / 90;
        var lid = st.mode === "active"
          ? mosEval(DEV.VDD - lv, op.vsgp, DEV.KP).id
          : (DEV.VDD - lv) / st.rd;
        lPts.push([plotL.sx(lv), plotL.sy(lid)]);
      }
      strokeCurve(ctx, lPts, st.mode === "active" ? COL.lavender : COL.amber, 2.2);

      // Dynamic AC excursion along load curve
      var vinV = st.vin * 1e-3;
      var opHi = solveOpPoint(st.vgs + vinV);
      var opLo = solveOpPoint(st.vgs - vinV);
      var vSwMin = Math.min(opHi.vout, opLo.vout);
      var vSwMax = Math.max(opHi.vout, opLo.vout);
      var swPts = [];
      for (var wi = 0; wi <= 24; wi++) {
        var wv = vSwMin + (vSwMax - vSwMin) * (wi / 24);
        var wid = st.mode === "active"
          ? mosEval(DEV.VDD - wv, op.vsgp, DEV.KP).id
          : (DEV.VDD - wv) / st.rd;
        swPts.push([plotL.sx(wv), plotL.sy(wid)]);
      }
      strokeCurve(ctx, swPts, COL.coral, 3.6);

      // Q-point drop lines & glowing marker
      var qx = plotL.sx(op.vout);
      var qy = plotL.sy(op.id);
      ctx.save();
      ctx.strokeStyle = "rgba(247, 217, 111, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(qx, qy); ctx.lineTo(qx, boxL.y + boxL.h);
      ctx.moveTo(qx, qy); ctx.lineTo(boxL.x, qy);
      ctx.stroke();
      ctx.restore();

      drawDot(ctx, qx, qy, 5, COL.gold, "rgba(247, 217, 111, 0.28)");
      var qLabelX = qx + (qx > boxL.x + boxL.w * 0.65 ? -36 : 36);
      var qLabelY = qy + (qy < boxL.y + 26 ? 18 : -16);
      drawBadge(ctx, "Q (" + fmtNum(op.vout, 2) + "V)", qLabelX, qLabelY, boxL, {
        color: COL.gold, border: COL.gold, mono: true, fs: 9.5
      });

      ctx.restore();

      // ---- Right Panel: Large-Signal Nonlinear Time-Domain Waveforms ----
      drawPanelFrame(ctx, pR, L("時間軸：入出力波形（大信号・非線形解析）", "Time Domain: Nonlinear vs Ideal Waveforms"));
      var legEndR = drawLegendRow(ctx, [
        { label: "v_in", color: COL.blue, w: 1.8 },
        { label: L("実出力 v_out", "Actual v_out"), color: COL.coral, w: 2.2 },
        { label: L("線形理想", "Ideal Lin"), color: COL.muted, w: 1.4, dash: [4, 3] }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var topY = Math.max(pR.y + 42, legEndR + 8);
      var totalH = pR.y + pR.h - topY - 28;
      var inH = Math.max(36, Math.round(totalH * 0.25));
      var outY = topY + inH + 14;
      var outH = Math.max(70, totalH - inH - 14);

      // Input strip
      var boxIn = { x: pR.x + 38, y: topY, w: pR.w - 48, h: inH };
      ctx.save();
      ctx.fillStyle = COL.bg;
      ctx.fillRect(boxIn.x, boxIn.y, boxIn.w, boxIn.h);
      ctx.strokeStyle = COL.grid;
      ctx.beginPath();
      ctx.moveTo(boxIn.x, boxIn.y + boxIn.h * 0.5);
      ctx.lineTo(boxIn.x + boxIn.w, boxIn.y + boxIn.h * 0.5);
      ctx.stroke();
      ctx.strokeStyle = COL.axis;
      ctx.lineWidth = 1;
      ctx.strokeRect(boxIn.x + 0.5, boxIn.y + 0.5, boxIn.w - 1, boxIn.h - 1);
      var inPts = [];
      var N = 120;
      for (var ti = 0; ti <= N; ti++) {
        var frac = ti / N;
        var s = Math.sin(4 * Math.PI * frac);
        inPts.push([boxIn.x + frac * boxIn.w, boxIn.y + boxIn.h * (0.5 - 0.36 * s)]);
      }
      strokeCurve(ctx, inPts, COL.blue, 1.8);
      drawTextClamped(ctx, "\u00B1" + Math.round(st.vin) + "mV", boxIn.x - 4, boxIn.y + boxIn.h * 0.5, {
        x: pR.x + 2, y: boxIn.y, w: 34, h: boxIn.h
      }, { align: "right", color: COL.blue, mono: true, fs: 8.5 });
      drawTextClamped(ctx, "v_in(t)", boxIn.x + 5, boxIn.y + 7, boxIn, {
        align: "left", color: COL.blue, fs: 9, weight: "700"
      });
      ctx.restore();

      // Output plot (0..1.8V)
      var boxOut = { x: pR.x + 38, y: outY, w: pR.w - 48, h: outH };
      var plotOut = createPlot(ctx, boxOut, {
        xMin: 0, xMax: 2, yMin: 0, yMax: DEV.VDD,
        xTicks: [{ v: 0, l: "0" }, { v: 0.5, l: "0.5T" }, { v: 1, l: "1T" }, { v: 1.5, l: "1.5T" }, { v: 2, l: "2T" }],
        yTicks: [{ v: 0, l: "0" }, { v: 0.9, l: "0.9" }, { v: 1.8, l: "1.8" }],
        xLabel: L("時間 (2周期)", "Time (2 cycles)"),
        yLabel: "v_out [V]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxOut.x, boxOut.y, boxOut.w, boxOut.h);
      ctx.clip();

      // Saturation floor line V_ov
      var vovLine = Math.max(0, st.vgs - DEV.VTH);
      var ySat = plotOut.sy(vovLine);
      ctx.strokeStyle = "rgba(128, 203, 196, 0.55)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxOut.x, ySat); ctx.lineTo(boxOut.x + boxOut.w, ySat);
      ctx.stroke();

      // Q-point baseline
      var yQ = plotOut.sy(op.vout);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.35)";
      ctx.beginPath();
      ctx.moveTo(boxOut.x, yQ); ctx.lineTo(boxOut.x + boxOut.w, yQ);
      ctx.stroke();
      ctx.setLineDash([]);

      // Point-by-point nonlinear solve + distortion check
      var realPts = [];
      var linPts = [];
      var maxPos = 0, maxNeg = 0, clipped = false;
      for (var k2 = 0; k2 <= N; k2++) {
        var fr = k2 / N;
        var dv = vinV * Math.sin(4 * Math.PI * fr);
        var vt = solveOpPoint(st.vgs + dv).vout;
        var vl = op.vout + op.av * dv;
        var dev = vt - op.vout;
        if (dev > maxPos) maxPos = dev;
        if (-dev > maxNeg) maxNeg = -dev;
        if (vt < Math.max(0.05, st.vgs + dv - DEV.VTH) || vt > DEV.VDD - 0.05) clipped = true;
        realPts.push([plotOut.sx(fr * 2), plotOut.sy(vt)]);
        linPts.push([plotOut.sx(fr * 2), plotOut.sy(clamp(vl, -0.3, DEV.VDD + 0.3))]);
      }

      strokeCurve(ctx, linPts, "rgba(155, 162, 171, 0.72)", 1.5, [4, 3]);
      strokeCurve(ctx, realPts, COL.coral, 2.3);

      drawTextClamped(ctx, "V_ov=" + fmtNum(vovLine, 2) + "V", boxOut.x + boxOut.w - 4, ySat - 7, boxOut, {
        align: "right", color: COL.teal, mono: true, fs: 9
      });
      ctx.restore();

      // Operating region status & metrics
      var asym = (maxPos + maxNeg) > 1e-4 ? Math.abs(maxPos - maxNeg) / (maxPos + maxNeg) : 0;
      var regLabel, regState;
      if (op.n.region === "cutoff") {
        regLabel = L("遮断 ×", "Cutoff \u00D7");
        regState = "bad";
      } else if (op.n.region === "linear") {
        regLabel = L("線形落ち ×", "Triode \u00D7");
        regState = "bad";
      } else if (op.p && op.p.region === "linear") {
        regLabel = L("PMOS 線形 △", "PMOS Triode");
        regState = "warn";
      } else if (clipped || asym > 0.14) {
        regLabel = L("飽和 (歪み有)", "Sat (Distorted)");
        regState = "warn";
      } else {
        regLabel = st.mode === "active" ? L("両方飽和 ◎", "Both Sat \u25CE") : L("飽和 ◎", "Saturation \u25CE");
        regState = "ok";
      }

      ui.renderMetrics([
        { label: "I_D", value: fmtCurrMa(op.id) },
        { label: "V_OUT", value: fmtNum(op.vout, 2) + " V" },
        { label: "g_m", value: fmtNum(op.gm, 2) + " mS" },
        { label: "|A_v|", value: fmtGainVal(avMag, false) + " (" + fmtNum(avDb, 1) + " dB)", state: avMag >= 10 ? "ok" : (avMag < 2 ? "bad" : "") },
        { label: L("動作領域", "Region"), value: regLabel, state: regState }
      ]);

      // Dynamic physical note
      if (op.n.region === "linear") {
        ui.noteEl.textContent = L(
          "⚠ V_OUT (" + fmtNum(op.vout, 2) + " V) < V_ov (" + fmtNum(op.n.vov, 2) + " V) のため NMOS が線形領域へ落ち、利得が " + fmtGainVal(avMag, false) + " に急落しています。R_D または V_GS を下げて飽和領域へ戻しましょう。",
          "Warning: V_OUT (" + fmtNum(op.vout, 2) + " V) < V_ov (" + fmtNum(op.n.vov, 2) + " V) pushes the NMOS into triode, collapsing gain to " + fmtGainVal(avMag, false) + ". Lower R_D or V_GS to restore saturation."
        );
      } else if (op.p && op.p.region === "linear") {
        ui.noteEl.textContent = L(
          "△ V_GS が低く NMOS 電流が I_ref より小さいため、PMOS 負荷が線形領域に張り付き（V_OUT ≈ " + fmtNum(op.vout, 2) + " V）高利得帯から外れています。V_GS を " + fmtNum(op.vsgp, 2) + " V 付近へ合わせると利得が一気に跳ね上がります！",
          "PMOS active load is squeezed into triode (V_OUT ≈ " + fmtNum(op.vout, 2) + " V) because NMOS current < I_ref. Tune V_GS near " + fmtNum(op.vsgp, 2) + " V to hit the sharp high-gain window."
        );
      } else if (clipped || asym > 0.14) {
        ui.noteEl.textContent = L(
          "⚡ 大振幅入力により正負の半波が非対称（2次高調波歪み＋下側クリップ）になっています。実出力（赤）と理想線形波（点線）のずれを見比べてください。",
          "Large input swing produces visible 2nd-harmonic asymmetry and triode clipping—compare actual v_out (coral) against the dashed linear ideal."
        );
      } else if (st.mode === "active") {
        ui.noteEl.textContent = L(
          "◎ 能動負荷 PMOS により負荷抵抗が r_op まで高まり、|A_v| = g_m(r_on∥r_op) = " + fmtGainVal(avMag, false) + "（" + fmtNum(avDb, 1) + " dB）を達成！ V_GS を少し動かすと高利得帯の狭さも体感できます。",
          "Active PMOS load boosts load impedance to r_op, delivering |A_v| = g_m(r_on||r_op) = " + fmtGainVal(avMag, false) + " (" + fmtNum(avDb, 1) + " dB). Nudge V_GS slightly to feel how narrow the high-gain bias window is."
        );
      } else {
        ui.noteEl.textContent = L(
          "◎ 飽和領域の最適な動作点（V_OUT = " + fmtNum(op.vout, 2) + " V > V_ov = " + fmtNum(op.n.vov, 2) + " V）で歪みの少ない反転増幅（|A_v| = " + fmtGainVal(avMag, false) + "）が得られています。",
          "Optimal saturation Q-point (V_OUT = " + fmtNum(op.vout, 2) + " V > V_ov = " + fmtNum(op.n.vov, 2) + " V) gives clean inverting gain |A_v| = " + fmtGainVal(avMag, false) + "."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 2: amp3_compare (Ep 05 — CS vs Source Follower vs Common-Gate)
  // ===========================================================================
  function mountAmp3Compare(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "3 大基本増幅回路（CS / ソースフォロワ / ゲート接地）負荷駆動シミュレータ",
      titleEn: "CS vs Source Follower vs Common-Gate Load-Driving Lab"
    };
    var ui = buildShell(host, spec, EN);

    var RD_STAGE = 15.0; // Drain load resistor for CS & CG [kOhm]
    var st = {
      topo: (presetOpt === "sf" || presetOpt === "cg") ? presetOpt : "cs",
      rl: 1.0,   // [kOhm]
      rs: 0.5,   // [kOhm]
      id: 0.25   // [mA]
    };

    var topoBtns = {};
    var loadBtns = {};

    function syncBtns() {
      for (var k in topoBtns) ui.setBtnActive(topoBtns[k], st.topo === k);
      ui.setBtnActive(loadBtns.heavy, Math.abs(st.rl - 1.0) < 0.12);
      ui.setBtnActive(loadBtns.light, Math.abs(st.rl - 50.0) < 4.0);
    }

    [
      ["cs", L("ソース接地 (CS)", "Common-Source (CS)")],
      ["sf", L("ソースフォロワ (SF)", "Source Follower (SF)")],
      ["cg", L("ゲート接地 (CG)", "Common-Gate (CG)")]
    ].forEach(function (item) {
      topoBtns[item[0]] = ui.addButton(item[1], function () {
        st.topo = item[0];
        syncBtns();
        draw();
      }, st.topo === item[0]);
    });

    loadBtns.heavy = ui.addButton(L("重い負荷 (R_L=1kΩ)", "Heavy Load (1 k\u03A9)"), function () {
      st.rl = 1.0;
      slRl.set(logUnmap(st.rl, 0.3, 100) * 100);
      syncBtns();
      draw();
    }, true);

    loadBtns.light = ui.addButton(L("軽い負荷 (R_L=50kΩ)", "Light Load (50 k\u03A9)"), function () {
      st.rl = 50.0;
      slRl.set(logUnmap(st.rl, 0.3, 100) * 100);
      syncBtns();
      draw();
    }, false);

    var slRl = ui.addSlider({
      label: L("負荷抵抗 R_L", "Load R_L"),
      min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.rl, 0.3, 100) * 100),
      fmt: function (u) { return fmtOhmK(logMap(u / 100, 0.3, 100)); },
      onInput: function (u) { st.rl = logMap(u / 100, 0.3, 100); syncBtns(); draw(); }
    });
    var slRs = ui.addSlider({
      label: L("信号源抵抗 R_S", "Source R_S"),
      min: 0, max: 50, step: 0.5, value: st.rs,
      fmt: function (v) { return v === 0 ? "0 \u03A9" : fmtOhmK(v); },
      onInput: function (v) { st.rs = v; draw(); }
    });
    var slId = ui.addSlider({
      label: L("バイアス電流 I_D", "Bias Current I_D"),
      min: 0.05, max: 0.50, step: 0.01, value: st.id,
      fmt: function (v) { return fmtNum(v, 2) + " mA"; },
      onInput: function (v) { st.id = v; draw(); }
    });

    function evalTopo(topo, rl, rs, idMa) {
      var gm = Math.sqrt(2 * DEV.K * idMa); // [mS]
      var gmb = DEV.GMB_RATIO * gm;
      var ro = 1 / (DEV.LAM * idMa);        // [kOhm]
      var rTot, rin, rout, av0, avEff, kIn, kLoad;

      if (topo === "cs") {
        rin = Infinity;
        rout = par(RD_STAGE, ro);
        av0 = -gm * rout;
        kIn = 1.0;
        kLoad = rl / (rout + rl);
        avEff = av0 * kLoad;
      } else if (topo === "sf") {
        rin = Infinity;
        rout = 1 / (gm + gmb + 1 / ro);
        av0 = gm / (gm + gmb + 1 / ro);
        kIn = 1.0;
        kLoad = rl / (rout + rl);
        avEff = av0 * kLoad;
      } else {
        // Exact Common-Gate small-signal with r_o, R_S, R_D, R_L
        rTot = par(RD_STAGE, rl);
        var gmEff = gm + gmb;
        var alpha = 1 + gmEff * ro;
        var routDrain = ro + rs * alpha;
        rout = par(RD_STAGE, routDrain);
        rin = (ro + rTot) / alpha;
        var rinNoLoad = (ro + RD_STAGE) / alpha;
        av0 = (alpha * RD_STAGE) / (ro + RD_STAGE); // Ideal-source unloaded gain
        var avWithRsNoLoad = (alpha * RD_STAGE) / (ro + RD_STAGE + rs * alpha);
        kIn = rin / (rs + rin);
        kLoad = rl / (rout + rl);
        avEff = avWithRsNoLoad * kLoad;
        // Report rinNoLoad for cleaner impedance display when unloaded
        rin = rinNoLoad;
      }
      var loadLossPct = (1 - kLoad) * 100;
      return {
        gm: gm, ro: ro, rin: rin, rout: rout,
        av0: av0, avEff: avEff, kIn: kIn, kLoad: kLoad, loadLossPct: loadLossPct
      };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 300, 520);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.48);
      var pL = panels[0], pR = panels[1];

      var cur = evalTopo(st.topo, st.rl, st.rs, st.id);
      var topoColor = st.topo === "cs" ? COL.blue : (st.topo === "sf" ? COL.green : COL.amber);
      var topoShort = st.topo.toUpperCase();

      // ---- Left Panel: Small-Signal Two-Port Block + Live Divider Bars ----
      drawPanelFrame(ctx, pL, L("小信号等価モデル ＆ 分圧損失 (" + topoShort + ")", "Small-Signal Model & Divider (" + topoShort + ")"));

      var bx = pL.x + 12, bw = pL.w - 24;
      var midY = pL.y + Math.round(pL.h * 0.40);
      var boxW = Math.max(76, Math.round(bw * 0.36));
      var boxH = 54;
      var ampX = pL.x + Math.round((pL.w - boxW) * 0.5);
      var ampY = midY - Math.round(boxH * 0.5);

      ctx.save();
      // Wires: v_in -> R_S -> Amp -> R_L -> v_out
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.6;
      var xIn = bx + 8;
      var xRs1 = xIn + 14;
      var xRs2 = ampX - 10;
      var xOut1 = ampX + boxW + 10;
      var xOut2 = bx + bw - 8;

      ctx.beginPath();
      ctx.moveTo(xIn, midY); ctx.lineTo(ampX, midY);
      ctx.moveTo(ampX + boxW, midY); ctx.lineTo(xOut2, midY);
      ctx.stroke();

      // R_S block
      var rsW = Math.max(24, Math.min(44, xRs2 - xRs1));
      var rsX = xIn + (ampX - xIn - rsW) * 0.5;
      roundRect(ctx, rsX, midY - 9, rsW, 18, 4);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = COL.muted;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      drawTextClamped(ctx, "R_S", rsX + rsW * 0.5, midY, pL, { align: "center", fs: 9.5, mono: true, color: COL.muted });
      drawTextClamped(ctx, st.rs === 0 ? "0\u03A9" : fmtOhmK(st.rs), rsX + rsW * 0.5, midY - 19, pL, { align: "center", fs: 9, mono: true, color: COL.muted });

      // Central Amplifier Two-Port Box
      roundRect(ctx, ampX, ampY, boxW, boxH, 7);
      ctx.fillStyle = "rgba(22, 24, 29, 0.95)";
      ctx.fill();
      ctx.strokeStyle = topoColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawTextClamped(ctx, topoShort + "  A_v0=" + fmtGainVal(cur.av0, true), ampX + boxW * 0.5, ampY + 14, pL, {
        align: "center", fs: 9.5, weight: "700", mono: true, color: topoColor
      });
      drawTextClamped(ctx, "R_in=" + fmtOhmK(cur.rin), ampX + boxW * 0.5, ampY + 30, pL, {
        align: "center", fs: 9, mono: true, color: COL.fg
      });
      drawTextClamped(ctx, "R_out=" + fmtOhmK(cur.rout), ampX + boxW * 0.5, ampY + 44, pL, {
        align: "center", fs: 9, mono: true, color: COL.gold
      });

      // R_L shunt block at right
      var rlX = xOut1 + Math.round((xOut2 - xOut1) * 0.38);
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rlX, midY); ctx.lineTo(rlX, midY + 42);
      ctx.moveTo(rlX - 8, midY + 42); ctx.lineTo(rlX + 8, midY + 42);
      ctx.moveTo(rlX - 4, midY + 46); ctx.lineTo(rlX + 4, midY + 46);
      ctx.stroke();
      roundRect(ctx, rlX - 15, midY + 10, 30, 20, 4);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = COL.coral;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      drawTextClamped(ctx, "R_L", rlX, midY + 20, pL, { align: "center", fs: 9, mono: true, color: COL.coral });
      drawTextClamped(ctx, fmtOhmK(st.rl), rlX, midY - 14, pL, { align: "center", fs: 9, mono: true, color: COL.coral });

      drawDot(ctx, xIn, midY, 3.5, COL.blue);
      drawDot(ctx, xOut2, midY, 3.5, COL.gold);
      drawTextClamped(ctx, "v_in", xIn + 4, midY + 16, pL, { align: "left", fs: 9.5, mono: true, color: COL.blue });
      drawTextClamped(ctx, "v_out", xOut2, midY - 26, pL, { align: "right", fs: 9.5, mono: true, color: COL.gold });

      // Live Divider Transfer Bars (bottom portion of left panel)
      var barY1 = pL.y + pL.h - 68;
      var barY2 = pL.y + pL.h - 32;
      var barW = bw - 6;

      function drawTransferBar(yPos, label, ratio, col) {
        drawTextClamped(ctx, label, bx + 2, yPos - 10, pL, { align: "left", fs: 9.5, color: COL.muted });
        drawTextClamped(ctx, fmtNum(ratio * 100, 1) + "%", bx + barW, yPos - 10, pL, {
          align: "right", fs: 9.5, mono: true, weight: "700", color: ratio >= 0.7 ? COL.green : (ratio >= 0.35 ? COL.amber : COL.coral)
        });
        roundRect(ctx, bx + 2, yPos, barW, 11, 5);
        ctx.fillStyle = COL.bg;
        ctx.fill();
        ctx.strokeStyle = COL.edge;
        ctx.lineWidth = 1;
        ctx.stroke();
        var fw = Math.max(4, Math.round(barW * clamp(ratio, 0, 1)));
        roundRect(ctx, bx + 2, yPos, fw, 11, 5);
        ctx.fillStyle = col;
        ctx.fill();
      }

      drawTransferBar(
        barY1,
        L("入力伝達 R_in/(R_S+R_in)", "Input Transfer R_in/(R_S+R_in)"),
        cur.kIn,
        cur.kIn >= 0.7 ? COL.blue : COL.amber
      );
      drawTransferBar(
        barY2,
        L("負荷伝達 R_L/(R_out+R_L)", "Load Transfer R_L/(R_out+R_L)"),
        cur.kLoad,
        cur.kLoad >= 0.7 ? COL.green : (cur.kLoad >= 0.35 ? COL.amber : COL.coral)
      );
      ctx.restore();

      // ---- Right Panel: |A_v,eff| vs R_L (Log-Log) for ALL 3 Topologies ----
      drawPanelFrame(ctx, pR, L("実効利得 |A_v,eff| vs 負荷抵抗 R_L", "Effective Gain |A_v,eff| vs Load R_L"));
      var legEndR = drawLegendRow(ctx, [
        { label: "CS", color: COL.blue, w: st.topo === "cs" ? 2.6 : 1.5 },
        { label: "SF", color: COL.green, w: st.topo === "sf" ? 2.6 : 1.5 },
        { label: "CG", color: COL.amber, w: st.topo === "cg" ? 2.6 : 1.5 }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var boxR = {
        x: pR.x + 40,
        y: Math.max(pR.y + 48, legEndR + 16),
        w: pR.w - 52,
        h: pR.y + pR.h - Math.max(pR.y + 48, legEndR + 16) - 32
      };
      var plotR = createPlot(ctx, boxR, {
        xLog: true, yLog: true,
        xMin: 0.3, xMax: 100, yMin: 0.08, yMax: 30,
        xTicks: [
          { v: 0.3, l: "0.3k" }, { v: 1, l: "1k" }, { v: 3, l: "3k" },
          { v: 10, l: "10k" }, { v: 30, l: "30k" }, { v: 100, l: "100k" }
        ],
        yTicks: [
          { v: 0.1, l: "0.1\u00D7" }, { v: 0.3, l: "0.3\u00D7" }, { v: 1, l: "1\u00D7" },
          { v: 3, l: "3\u00D7" }, { v: 10, l: "10\u00D7" }, { v: 30, l: "30\u00D7" }
        ],
        xLabel: "R_L [\u03A9]", yLabel: "|A_v,eff|"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // 1x unity reference dashed line
      var yOne = plotR.sy(1.0);
      ctx.strokeStyle = "rgba(155, 162, 171, 0.32)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(boxR.x, yOne); ctx.lineTo(boxR.x + boxR.w, yOne);
      ctx.stroke();
      ctx.setLineDash([]);

      // Vertical current R_L cursor line
      var xCur = plotR.sx(st.rl);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.38)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xCur, boxR.y); ctx.lineTo(xCur, boxR.y + boxR.h);
      ctx.stroke();
      ctx.setLineDash([]);

      var curves = [
        { id: "cs", col: COL.blue },
        { id: "sf", col: COL.green },
        { id: "cg", col: COL.amber }
      ];
      for (var ci = 0; ci < curves.length; ci++) {
        var cid = curves[ci].id;
        var pts = [];
        for (var s = 0; s <= 90; s++) {
          var rlv = logMap(s / 90, 0.3, 100);
          var gv = Math.max(0.05, Math.abs(evalTopo(cid, rlv, st.rs, st.id).avEff));
          pts.push([plotR.sx(rlv), plotR.sy(gv)]);
        }
        var active = cid === st.topo;
        strokeCurve(ctx, pts, curves[ci].col, active ? 2.8 : 1.4, active ? null : [5, 3]);
      }

      // Bright gold dot at current (R_L, |A_v,eff|)
      var yCur = plotR.syClamped(Math.max(0.08, Math.abs(cur.avEff)));
      drawDot(ctx, xCur, yCur, 5.2, COL.gold, "rgba(247, 217, 111, 0.30)");
      drawBadge(
        ctx,
        topoShort + ": " + fmtGainVal(cur.avEff, true),
        xCur + (xCur > boxR.x + boxR.w * 0.62 ? -42 : 42),
        yCur + (yCur < boxR.y + 24 ? 18 : -16),
        boxR,
        { color: COL.gold, border: COL.gold, mono: true, fs: 9.5 }
      );
      ctx.restore();

      // Metrics
      var lossState = cur.loadLossPct < 25 ? "ok" : (cur.loadLossPct < 65 ? "warn" : "bad");
      ui.renderMetrics([
        { label: "R_in", value: fmtOhmK(cur.rin) },
        { label: "R_out", value: fmtOhmK(cur.rout) },
        { label: L("無負荷利得 A_v0", "Unloaded A_v0"), value: fmtGainVal(cur.av0, true) },
        { label: L("実効利得 A_v,eff", "Eff Gain A_v,eff"), value: fmtGainVal(cur.avEff, true), state: Math.abs(cur.avEff) >= 1 ? "ok" : "warn" },
        { label: L("負荷損失", "Load Loss"), value: fmtNum(cur.loadLossPct, 1) + "%", state: lossState }
      ]);

      // Dynamic physical note
      if (st.topo === "cs") {
        ui.noteEl.textContent = cur.loadLossPct > 60
          ? L(
              "⚠ CS は出力抵抗 R_out (" + fmtOhmK(cur.rout) + ") が高いため、重い負荷 R_L (" + fmtOhmK(st.rl) + ") を直接つなぐと利得の " + fmtNum(cur.loadLossPct, 0) + "% が分圧で失われます！後段にソースフォロワを挟むと解決します。",
              "Warning: CS has high R_out (" + fmtOhmK(cur.rout) + "), losing " + fmtNum(cur.loadLossPct, 0) + "% of its gain into heavy R_L (" + fmtOhmK(st.rl) + "). Insert a Source Follower buffer after CS."
            )
          : L(
              "◎ 負荷 R_L が R_out (" + fmtOhmK(cur.rout) + ") より十分大きいため、CS 本来の高い反転利得 (" + fmtGainVal(cur.avEff, true) + ") を引き出せています。",
              "Light load R_L >> R_out (" + fmtOhmK(cur.rout) + ") preserves CS's high inverting voltage gain (" + fmtGainVal(cur.avEff, true) + ")."
            );
      } else if (st.topo === "sf") {
        ui.noteEl.textContent = L(
          "◎ ソースフォロワは利得こそ基板バイアス効果で " + fmtGainVal(cur.av0, true) + "（< 1）ですが、超低出力抵抗 R_out = " + fmtOhmK(cur.rout) + " により重い負荷 R_L = " + fmtOhmK(st.rl) + " でも安定して電圧を送り出せます。",
          "Source Follower gain is < 1 (" + fmtGainVal(cur.av0, true) + " due to body effect g_mb), but its ultra-low R_out (" + fmtOhmK(cur.rout) + ") drives heavy load R_L = " + fmtOhmK(st.rl) + " cleanly."
        );
      } else {
        ui.noteEl.textContent = cur.kIn < 0.5
          ? L(
              "⚠ ゲート接地は入力抵抗 R_in = " + fmtOhmK(cur.rin) + " と低いため、信号源抵抗 R_S (" + fmtOhmK(st.rs) + ") が大きいと入力側で " + fmtNum((1 - cur.kIn) * 100, 0) + "% 減衰します（電流バッファ／カスコード上段向き）。",
              "Common-Gate has low R_in (" + fmtOhmK(cur.rin) + "), so large R_S (" + fmtOhmK(st.rs) + ") attenuates " + fmtNum((1 - cur.kIn) * 100, 0) + "% at the input. Ideal for current buffering & cascodes."
            )
          : L(
              "◎ ゲート接地は非反転利得 " + fmtGainVal(cur.avEff, true) + " と低入力抵抗 R_in = " + fmtOhmK(cur.rin) + " を持ち、高周波入力整合や第6回のカスコード上段として活躍します。",
              "Common-Gate delivers non-inverting gain " + fmtGainVal(cur.avEff, true) + " with low R_in (" + fmtOhmK(cur.rin) + ")—key to RF input matching and Episode 6 cascodes."
            );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 3: cascode_lab (Ep 06 — Cascode Output Resistance & Headroom)
  // ===========================================================================
  function mountCascodeLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "カスコード出力抵抗ブースト ＆ ヘッドルーム体感シミュレータ",
      titleEn: "Cascode Output Resistance & Headroom Lab"
    };
    var ui = buildShell(host, spec, EN);

    var VGS1 = 0.80; // Fixed M1 gate bias -> V_ov1 = 0.40 V
    var PRESETS = {
      std:    { vb: 1.25, vout: 1.10, L: 0.18 },
      low_vb: { vb: 0.90, vout: 1.10, L: 0.18 },
      long_l: { vb: 1.25, vout: 1.10, L: 0.50 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "std";
    var st = Object.assign({ activePreset: initKey }, PRESETS[initKey]);

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["std",    L("標準カスコード (Vb=1.25V)", "Standard Cascode (Vb=1.25V)")],
      ["low_vb", L("Vb 低すぎ (M1 線形落ち)", "Vb Too Low (M1 Triode)")],
      ["long_l", L("長チャネル L=0.5µm", "Long Channel L=0.5\u00B5m")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.vb = c.vb; st.vout = c.vout; st.L = c.L; st.activePreset = p[0];
        slVb.set(st.vb); slVout.set(st.vout); slL.set(st.L);
        syncBtns(); draw();
      }, initKey === p[0]);
    });

    var slVb = ui.addSlider({
      label: L("バイアス V_b", "Bias V_b"),
      min: 0.85, max: 1.55, step: 0.01, value: st.vb,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vb = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slVout = ui.addSlider({
      label: L("出力電圧 V_OUT", "Output V_OUT"),
      min: 0.15, max: 1.80, step: 0.01, value: st.vout,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vout = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slL = ui.addSlider({
      label: L("チャネル長 L", "Channel Length L"),
      min: 0.18, max: 0.90, step: 0.02, value: st.L,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.L = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function solveCascode(voutVal, vbVal, lam) {
      var hi = Math.max(0, Math.min(voutVal, vbVal - DEV.VTH));
      if (hi <= 1e-6) {
        var m1z = mosEval(0, VGS1, DEV.K, DEV.VTH, lam);
        var m2z = mosEval(voutVal, vbVal, DEV.K, DEV.VTH, lam);
        return { vx: 0, id: 0, m1: m1z, m2: m2z, ro1: 1 / m1z.gds, rout: Infinity, boost: 1 };
      }
      var vx = bisect(function (x) {
        return mosEval(x, VGS1, DEV.K, DEV.VTH, lam).id -
               mosEval(voutVal - x, vbVal - x, DEV.K, DEV.VTH, lam).id;
      }, 0, hi);
      var m1 = mosEval(vx, VGS1, DEV.K, DEV.VTH, lam);
      var m2 = mosEval(voutVal - vx, vbVal - vx, DEV.K, DEV.VTH, lam);
      var ro1 = 1 / m1.gds;
      var ro2 = 1 / m2.gds;
      var gm2Eff = m2.gm * (1 + DEV.GMB_RATIO);
      var rout = ro1 + ro2 + gm2Eff * ro1 * ro2;
      var singleAtVout = mosEval(voutVal, VGS1, DEV.K, DEV.VTH, lam);
      var roSingle = 1 / singleAtVout.gds;
      return {
        vx: vx, id: m1.id, m1: m1, m2: m2,
        ro1: ro1, roSingle: roSingle, rout: rout,
        boost: rout / Math.max(roSingle, 1e-6)
      };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 300, 520);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.56);
      var pL = panels[0], pR = panels[1];

      var lam = DEV.LAM * (0.18 / st.L);
      var op = solveCascode(st.vout, st.vb, lam);
      var singleOp = mosEval(st.vout, VGS1, DEV.K, DEV.VTH, lam);

      // ---- Left Panel: ID - VOUT Single M1 vs Cascode M1+M2 ----
      drawPanelFrame(ctx, pL, L("I_D–V_OUT 特性（単体 M1 vs カスコード）", "I_D–V_OUT: Single M1 vs Cascode"));
      var legEndL = drawLegendRow(ctx, [
        { label: L("単体 M1", "Single M1"), color: COL.coral, w: 1.8, dash: [5, 3] },
        { label: L("カスコード M1+M2", "Cascode M1+M2"), color: COL.green, w: 2.4 }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var yMax = 0.24;
      var boxL = {
        x: pL.x + 42,
        y: Math.max(pL.y + 48, legEndL + 16),
        w: pL.w - 54,
        h: pL.y + pL.h - Math.max(pL.y + 48, legEndL + 16) - 32
      };
      var xTicksL = pL.w < 280
        ? [{ v: 0, l: "0" }, { v: 0.6, l: "0.6" }, { v: 1.2, l: "1.2" }, { v: 1.8, l: "1.8" }]
        : [{ v: 0, l: "0" }, { v: 0.4, l: "0.4" }, { v: 0.8, l: "0.8" }, { v: 1.2, l: "1.2" }, { v: 1.6, l: "1.6" }, { v: 1.8, l: "1.8" }];
      var plotL = createPlot(ctx, boxL, {
        xMin: 0, xMax: DEV.VDD, yMin: 0, yMax: yMax,
        xTicks: xTicksL,
        yTicks: [{ v: 0, l: "0" }, { v: 0.08, l: "0.08" }, { v: 0.16, l: "0.16" }, { v: 0.24, l: "0.24" }],
        xLabel: "V_OUT [V]", yLabel: "I_D [mA]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      // Headroom knee markers: V_ov1 (0.40V) and V_out,min = V_b - V_th (M2 sat boundary)
      var vov1 = VGS1 - DEV.VTH;
      var vMinCasc = Math.max(0.1, st.vb - DEV.VTH);
      ctx.strokeStyle = "rgba(239, 154, 154, 0.35)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(plotL.sx(vov1), boxL.y); ctx.lineTo(plotL.sx(vov1), boxL.y + boxL.h);
      ctx.stroke();
      ctx.strokeStyle = "rgba(139, 195, 74, 0.40)";
      ctx.beginPath();
      ctx.moveTo(plotL.sx(vMinCasc), boxL.y); ctx.lineTo(plotL.sx(vMinCasc), boxL.y + boxL.h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curves
      var sPts = [], cPts = [];
      for (var i = 0; i <= 90; i++) {
        var vo = (DEV.VDD * i) / 90;
        sPts.push([plotL.sx(vo), plotL.sy(mosEval(vo, VGS1, DEV.K, DEV.VTH, lam).id)]);
        cPts.push([plotL.sx(vo), plotL.sy(solveCascode(vo, st.vb, lam).id)]);
      }
      strokeCurve(ctx, sPts, COL.coral, 1.9, [5, 3]);
      strokeCurve(ctx, cPts, COL.green, 2.5);

      // Moving cursor at V_OUT
      var cx = plotL.sx(st.vout);
      var cyC = plotL.sy(op.id);
      var cyS = plotL.sy(singleOp.id);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.40)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, boxL.y); ctx.lineTo(cx, boxL.y + boxL.h);
      ctx.stroke();
      ctx.setLineDash([]);
      drawDot(ctx, cx, cyS, 3.8, COL.coral);
      drawDot(ctx, cx, cyC, 5.2, COL.gold, "rgba(247, 217, 111, 0.30)");

      drawBadge(
        ctx,
        "R_out=" + fmtOhmK(op.rout),
        cx + (cx > boxL.x + boxL.w * 0.58 ? -46 : 46),
        cyC + (cyC < boxL.y + 30 ? 22 : -18),
        boxL,
        { color: COL.gold, border: COL.gold, mono: true, fs: 9.5 }
      );
      ctx.restore();

      // ---- Right Panel: Vertical Headroom & Voltage Stack Diagram ----
      drawPanelFrame(ctx, pR, L("電圧スタック ＆ ヘッドルーム (0–1.8 V)", "Voltage Stack & Headroom (0–1.8 V)"));

      var stackTop = pR.y + 34;
      var stackBot = pR.y + pR.h - 20;
      var stackH = Math.max(80, stackBot - stackTop);
      var colX = pR.x + Math.round(pR.w * 0.24);
      var colW = Math.max(38, Math.min(62, Math.round(pR.w * 0.22)));

      function vy(v) {
        return stackBot - clamp(v / DEV.VDD, 0, 1) * stackH;
      }

      // Draw stack bar background (0 to VDD)
      ctx.save();
      roundRect(ctx, colX, stackTop, colW, stackH, 5);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = COL.edge;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      var yVx = vy(op.vx);
      var yVout = vy(st.vout);
      var yVov1 = vy(vov1);
      var vov2 = Math.max(0, op.m2.vov);
      var y2Vov = vy(vov1 + vov2);

      // M1 V_DS segment [0 .. V_X]
      var m1Col = op.m1.region === "sat" ? "rgba(79, 195, 247, 0.42)" : "rgba(240, 98, 98, 0.50)";
      ctx.fillStyle = m1Col;
      ctx.fillRect(colX + 1, yVx, colW - 2, stackBot - yVx - 1);

      // M2 V_DS segment [V_X .. V_OUT]
      var m2Col = op.m2.region === "sat" ? "rgba(139, 195, 74, 0.42)" : "rgba(240, 98, 98, 0.50)";
      ctx.fillStyle = m2Col;
      ctx.fillRect(colX + 1, yVout, colW - 2, Math.max(0, yVx - yVout));

      // Remaining headroom [V_OUT .. VDD]
      ctx.fillStyle = "rgba(247, 217, 111, 0.10)";
      ctx.fillRect(colX + 1, stackTop + 1, colW - 2, Math.max(0, yVout - stackTop - 1));

      // Horizontal level lines
      function hLevel(y, color, dash) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(colX - 4, y);
        ctx.lineTo(colX + colW + 8, y);
        ctx.stroke();
        ctx.restore();
      }
      hLevel(yVov1, COL.teal, [3, 2]);
      hLevel(y2Vov, COL.amber, [3, 2]);
      hLevel(yVx, COL.blue);
      hLevel(yVout, COL.gold);

      // Left-side axis ticks (0V, 0.9V, 1.8V)
      var leftBox = { x: pR.x + 2, y: stackTop - 8, w: colX - pR.x - 8, h: stackH + 16 };
      drawTextClamped(ctx, "1.8V", colX - 8, stackTop, leftBox, { align: "right", mono: true, fs: 9, color: COL.muted });
      drawTextClamped(ctx, "0.9V", colX - 8, vy(0.9), leftBox, { align: "right", mono: true, fs: 9, color: COL.muted });
      drawTextClamped(ctx, "0 V", colX - 8, stackBot, leftBox, { align: "right", mono: true, fs: 9, color: COL.muted });

      // Segment inside labels (M1 / M2) if tall enough
      if (stackBot - yVx >= 18) {
        drawTextClamped(ctx, "M1", colX + colW * 0.5, 0.5 * (stackBot + yVx), pR, { align: "center", weight: "700", fs: 10, color: COL.fg });
      }
      if (yVx - yVout >= 18) {
        drawTextClamped(ctx, "M2", colX + colW * 0.5, 0.5 * (yVx + yVout), pR, { align: "center", weight: "700", fs: 10, color: COL.fg });
      }

      // Non-overlapping right-side annotations using spread1D
      var rightX = colX + colW + 12;
      var rightBox = { x: rightX, y: stackTop - 6, w: pR.x + pR.w - rightX - 4, h: stackH + 14 };
      var annos = [
        { pos: yVout, text: "V_OUT=" + fmtNum(st.vout, 2) + "V", color: COL.gold },
        { pos: y2Vov, text: "V_ov1+2=" + fmtNum(vov1 + vov2, 2) + "V", color: COL.amber },
        { pos: yVx,   text: "V_X=" + fmtNum(op.vx, 2) + "V", color: COL.blue },
        { pos: yVov1, text: "V_ov1=" + fmtNum(vov1, 2) + "V", color: COL.teal }
      ];
      spread1D(annos, 14, stackTop + 6, stackBot - 6);
      for (var ai = 0; ai < annos.length; ai++) {
        drawTextClamped(ctx, annos[ai].text, rightX, annos[ai].pos, rightBox, {
          align: "left", mono: true, fs: 9.5, weight: "700", color: annos[ai].color
        });
      }
      ctx.restore();

      // Status & metrics
      var bothSat = op.m1.region === "sat" && op.m2.region === "sat";
      var statStr, statCls;
      if (bothSat) {
        statStr = L("M1・M2 飽和 ◎", "M1 & M2 Sat \u25CE");
        statCls = "ok";
      } else if (op.m1.region !== "sat" && op.m2.region !== "sat") {
        statStr = L("両方 線形落ち ×", "Both Triode \u00D7");
        statCls = "bad";
      } else if (op.m1.region !== "sat") {
        statStr = L("M1 線形落ち ×", "M1 Triode \u00D7");
        statCls = "bad";
      } else {
        statStr = L("M2 線形落ち ×", "M2 Triode \u00D7");
        statCls = "bad";
      }

      ui.renderMetrics([
        { label: L("単体 r_o1", "Single r_o1"), value: fmtOhmK(op.roSingle) },
        { label: L("カスコード R_out", "Cascode R_out"), value: fmtOhmK(op.rout), state: bothSat ? "ok" : "bad" },
        { label: L("増大倍率", "Boost"), value: fmtNum(op.boost, op.boost >= 100 ? 0 : 1) + "\u00D7", state: op.boost >= 20 ? "ok" : "warn" },
        { label: L("中間ノード V_X", "Node V_X"), value: fmtNum(op.vx, 3) + " V" },
        { label: L("M1/M2 状態", "M1/M2 State"), value: statStr, state: statCls }
      ]);

      if (bothSat) {
        ui.noteEl.textContent = L(
          "◎ M2 がシールドとして中間ノード V_X (" + fmtNum(op.vx, 3) + " V) をほぼ一定に保ち、R_out ≈ (g_m2+g_mb2)r_o2 r_o1 = " + fmtOhmK(op.rout) + "（単体の " + fmtNum(op.boost, 0) + " 倍）！ V_OUT を動かしても V_X がほとんど動かない点に注目。",
          "M2 shields intermediate node V_X (" + fmtNum(op.vx, 3) + " V), boosting R_out to " + fmtOhmK(op.rout) + " (" + fmtNum(op.boost, 0) + "\u00D7 single M1). Drag V_OUT and watch V_X stay rock-steady!"
        );
      } else if (op.m1.region !== "sat") {
        ui.noteEl.textContent = L(
          "⚠ V_b (" + fmtNum(st.vb, 2) + " V) が低すぎるため中間ノード V_X = " + fmtNum(op.vx, 2) + " V < V_ov1 (0.40 V) となり M1 が線形落ち！ r_o1 が崩れてカスコードのブーストが消えます。",
          "Warning: V_b (" + fmtNum(st.vb, 2) + " V) is too low, pulling V_X (" + fmtNum(op.vx, 2) + " V) below V_ov1 (0.40 V). M1 enters triode and kills the cascode resistance boost."
        );
      } else {
        ui.noteEl.textContent = L(
          "⚠ V_OUT (" + fmtNum(st.vout, 2) + " V) が下限 V_ov1 + V_ov2 ≈ " + fmtNum(vov1 + vov2, 2) + " V を下回り M2 が線形落ち！これが縦積みカスコードの代償（ヘッドルーム消費）です。",
          "Warning: V_OUT (" + fmtNum(st.vout, 2) + " V) dropped below V_ov1 + V_ov2 ≈ " + fmtNum(vov1 + vov2, 2) + " V, pushing M2 into triode—the headroom cost of stacking."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 4: diff_pair_lab (Ep 07 — Differential Pair Steering & CMRR)
  // ===========================================================================
  function mountDiffPairLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "差動対（Differential Pair）電流ステアリング ＆ 同相ノイズ除去（CMRR）シミュレータ",
      titleEn: "Differential Pair Current Steering & CMRR Lab"
    };
    var ui = buildShell(host, spec, EN);

    var ISS = 0.12;   // Tail current 120 uA -> 60 uA/branch, sqrt(2)*Vov = 346 mV
    var RD = 10.0;    // Load resistor 10 kOhm
    var MISMATCH = 0.02; // 2% realistic load mismatch for residual diff CM feedthrough

    var PRESETS = {
      lin:     { vid: 50,  vcm: 0,   rss: 80  },
      steer:   { vid: 360, vcm: 0,   rss: 80  },
      cm_good: { vid: 30,  vcm: 160, rss: 120 },
      cm_bad:  { vid: 30,  vcm: 160, rss: 4   }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "lin";
    var st = Object.assign({ activePreset: initKey }, PRESETS[initKey]);

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["lin",     L("微小差動入力 (線形域)", "Small Diff (Linear)")],
      ["steer",   L("大差動入力 (完全切替)", "Large Diff (Full Steer)")],
      ["cm_good", L("同相ノイズ混入 (高 R_SS)", "CM Noise (High R_SS)")],
      ["cm_bad",  L("粗悪な尾電流源 (低 R_SS)", "Poor Tail (Low R_SS)")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.vid = c.vid; st.vcm = c.vcm; st.rss = c.rss; st.activePreset = p[0];
        slVid.set(st.vid); slVcm.set(st.vcm); slRss.set(st.rss);
        syncBtns(); draw();
      }, initKey === p[0]);
    });

    var slVid = ui.addSlider({
      label: L("差動入力 v_id", "Diff Input v_id"),
      min: -400, max: 400, step: 5, value: st.vid,
      fmt: function (v) { return fmtSigned(v, 0) + " mV"; },
      onInput: function (v) { st.vid = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slVcm = ui.addSlider({
      label: L("同相ノイズ v_cm", "CM Noise v_cm"),
      min: -200, max: 200, step: 5, value: st.vcm,
      fmt: function (v) { return fmtSigned(v, 0) + " mV"; },
      onInput: function (v) { st.vcm = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slRss = ui.addSlider({
      label: L("尾電流源 R_SS", "Tail Res R_SS"),
      min: 2, max: 200, step: 2, value: st.rss,
      fmt: function (v) { return Math.round(v) + " k\u03A9"; },
      onInput: function (v) { st.rss = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    var vLim = Math.sqrt((2 * ISS) / DEV.K); // sqrt(2)*V_ov = 0.3464 V

    function steerCurrents(vidV) {
      if (vidV >= vLim) return { id1: ISS, id2: 0 };
      if (vidV <= -vLim) return { id1: 0, id2: ISS };
      var root = Math.sqrt(Math.max(0, (4 * ISS) / DEV.K - vidV * vidV));
      var dI = 0.25 * DEV.K * vidV * root;
      return { id1: 0.5 * ISS + dI, id2: 0.5 * ISS - dI };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 300, 520);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.50);
      var pL = panels[0], pR = panels[1];

      var curI = steerCurrents(st.vid * 1e-3);
      var id0 = 0.5 * ISS;
      var gm = Math.sqrt(2 * DEV.K * id0); // 0.490 mS
      var ro = 1 / (DEV.LAM * id0);        // 166.7 kOhm
      var rEff = par(RD, ro);
      var adm = gm * rEff;                 // |A_dm|
      var acm = adm / (1 + 2 * gm * st.rss); // Single-ended |A_cm|
      var cmrrLin = adm / Math.max(acm, 1e-9);
      var cmrrDb = 20 * Math.log10(cmrrLin);

      // ---- Left Panel: Exact Square-Law Current Steering ----
      drawPanelFrame(ctx, pL, L("大信号：電流ステアリング特性", "Large-Signal Current Steering"));
      var legEndL = drawLegendRow(ctx, [
        { label: "I_D1", color: COL.blue, w: 2.3 },
        { label: "I_D2", color: COL.amber, w: 2.3 },
        { label: "\u00B1\u221A2\u00B7V_ov", color: COL.teal, w: 1.3, dash: [4, 3] }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var boxL = {
        x: pL.x + 40,
        y: Math.max(pL.y + 48, legEndL + 16),
        w: pL.w - 50,
        h: pL.y + pL.h - Math.max(pL.y + 48, legEndL + 16) - 32
      };
      var plotL = createPlot(ctx, boxL, {
        xMin: -420, xMax: 420, yMin: 0, yMax: 130,
        xTicks: [{ v: -400, l: "\u2212400" }, { v: -200, l: "\u2212200" }, { v: 0, l: "0" }, { v: 200, l: "+200" }, { v: 400, l: "+400" }],
        yTicks: [{ v: 0, l: "0" }, { v: 60, l: "60" }, { v: 120, l: "120" }],
        xLabel: "v_id [mV]", yLabel: "I_D [\u00B5A]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      // Steering limits ±sqrt(2)*V_ov
      var vLimMv = vLim * 1000;
      ctx.strokeStyle = "rgba(128, 203, 196, 0.45)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(plotL.sx(-vLimMv), boxL.y); ctx.lineTo(plotL.sx(-vLimMv), boxL.y + boxL.h);
      ctx.moveTo(plotL.sx(vLimMv), boxL.y);  ctx.lineTo(plotL.sx(vLimMv), boxL.y + boxL.h);
      ctx.stroke();
      ctx.setLineDash([]);

      var p1 = [], p2 = [];
      for (var i = 0; i <= 120; i++) {
        var mv = -420 + (840 * i) / 120;
        var ic = steerCurrents(mv * 1e-3);
        p1.push([plotL.sx(mv), plotL.sy(ic.id1 * 1000)]);
        p2.push([plotL.sx(mv), plotL.sy(ic.id2 * 1000)]);
      }
      strokeCurve(ctx, p1, COL.blue, 2.3);
      strokeCurve(ctx, p2, COL.amber, 2.3);

      // Vertical v_id cursor + live dots
      var xVid = plotL.sx(st.vid);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.40)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xVid, boxL.y); ctx.lineTo(xVid, boxL.y + boxL.h);
      ctx.stroke();
      ctx.setLineDash([]);

      var y1 = plotL.sy(curI.id1 * 1000);
      var y2 = plotL.sy(curI.id2 * 1000);
      drawDot(ctx, xVid, y1, 4.8, COL.blue, "rgba(79, 195, 247, 0.25)");
      drawDot(ctx, xVid, y2, 4.8, COL.amber, "rgba(255, 183, 77, 0.25)");

      drawTextClamped(ctx, "I_SS=120\u00B5A", boxL.x + 5, plotL.sy(120) + 10, boxL, {
        align: "left", mono: true, fs: 9, color: COL.muted
      });
      ctx.restore();

      // ---- Right Panel: Single-Ended vs Differential Output with CM Hum ----
      drawPanelFrame(ctx, pR, L("出力波形比較（単相 vs 差動：同相ノイズ除去）", "Single-Ended vs Differential Output (CM Rejection)"));
      var legEndR = drawLegendRow(ctx, [
        { label: L("単相 v_out1", "Single v_out1"), color: COL.coral, w: 1.9 },
        { label: L("差動 v_out2−v_out1", "Diff v_od"), color: COL.green, w: 2.3 }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var sigAmpMv = 25; // 25 mV desired differential AC signal
      var humAmpMv = st.vcm;
      var sePeak = 0.5 * adm * sigAmpMv + acm * Math.abs(humAmpMv);
      var dfPeak = adm * sigAmpMv + MISMATCH * acm * Math.abs(humAmpMv);
      var yRange = Math.max(150, Math.ceil(Math.max(sePeak, dfPeak) / 50) * 50 + 40);

      var boxR = {
        x: pR.x + 44,
        y: Math.max(pR.y + 48, legEndR + 16),
        w: pR.w - 54,
        h: pR.y + pR.h - Math.max(pR.y + 48, legEndR + 16) - 32
      };
      var plotR = createPlot(ctx, boxR, {
        xMin: 0, xMax: 1, yMin: -yRange, yMax: yRange,
        xTicks: [{ v: 0, l: "0" }, { v: 0.25, l: "T/4" }, { v: 0.5, l: "T/2" }, { v: 0.75, l: "3T/4" }, { v: 1, l: "T" }],
        yTicks: [
          { v: -yRange, l: "\u2212" + yRange },
          { v: 0, l: "0" },
          { v: yRange, l: "+" + yRange }
        ],
        xLabel: L("時間 (ハム1周期)", "Time (1 hum cycle)"),
        yLabel: "\u0394v_out [mV]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      var sePts = [], dfPts = [], humPts = [];
      var M = 140;
      for (var t = 0; t <= M; t++) {
        var fr = t / M;
        var sig = sigAmpMv * Math.sin(2 * Math.PI * 6 * fr);
        var hum = humAmpMv * Math.sin(2 * Math.PI * 1 * fr);
        var vSe = -0.5 * adm * sig - acm * hum;
        var vDf = adm * sig + MISMATCH * acm * hum;
        sePts.push([plotR.sx(fr), plotR.sy(vSe)]);
        dfPts.push([plotR.sx(fr), plotR.sy(vDf)]);
        humPts.push([plotR.sx(fr), plotR.sy(-acm * hum)]);
      }
      if (Math.abs(humAmpMv) > 1) {
        strokeCurve(ctx, humPts, "rgba(239, 154, 154, 0.35)", 1.3, [4, 3]);
      }
      strokeCurve(ctx, sePts, COL.coral, 1.8);
      strokeCurve(ctx, dfPts, COL.green, 2.3);

      drawBadge(
        ctx,
        "CMRR = " + fmtNum(cmrrDb, 1) + " dB",
        boxR.x + boxR.w - 48,
        boxR.y + 14,
        boxR,
        { color: cmrrDb >= 35 ? COL.green : (cmrrDb >= 20 ? COL.amber : COL.coral), mono: true, fs: 9.5 }
      );
      ctx.restore();

      ui.renderMetrics([
        { label: "I_D1", value: fmtNum(curI.id1 * 1000, 1) + " \u00B5A" },
        { label: "I_D2", value: fmtNum(curI.id2 * 1000, 1) + " \u00B5A" },
        { label: "|A_dm|", value: fmtGainVal(adm, false) },
        { label: "|A_cm|", value: fmtNum(acm, 3) + "\u00D7", state: acm < 0.08 ? "ok" : (acm < 0.3 ? "warn" : "bad") },
        { label: "CMRR", value: fmtNum(cmrrDb, 1) + " dB", state: cmrrDb >= 35 ? "ok" : (cmrrDb >= 20 ? "warn" : "bad") }
      ]);

      if (Math.abs(st.vid) >= vLimMv) {
        ui.noteEl.textContent = L(
          "⚡ |v_id| (" + Math.abs(st.vid) + " mV) ≥ √2·V_ov (" + fmtNum(vLimMv, 0) + " mV) のため尾電流 120 µA が完全に片側へ切り替わりました（完全電流ステアリング：コンパレータや高速スイッチの原理）。",
          "|v_id| (" + Math.abs(st.vid) + " mV) ≥ \u221A2\u00B7V_ov (" + fmtNum(vLimMv, 0) + " mV) steers 100% of the 120 \u00B5A tail current into one branch (full switching)."
        );
      } else if (Math.abs(st.vcm) >= 40 && st.rss < 20) {
        ui.noteEl.textContent = L(
          "⚠ 尾電流源の抵抗 R_SS (" + st.rss + " kΩ) が低いため、単相出力（赤）に巨大な同相ハムが漏れ込んでいます（CMRR = " + fmtNum(cmrrDb, 1) + " dB）。差動出力（緑）＋高 R_SS で劇的に除去できます！",
          "Warning: Low tail resistance R_SS (" + st.rss + " k\u03A9) leaks large common-mode hum into single-ended v_out1 (coral, CMRR = " + fmtNum(cmrrDb, 1) + " dB). Raise R_SS and take differential output (green)!"
        );
      } else {
        ui.noteEl.textContent = L(
          "◎ 高出力抵抗な尾電流源（R_SS = " + st.rss + " kΩ）が共通ノードの電流変動を抑え込み、CMRR ≈ 1 + 2g_mR_SS = " + fmtNum(cmrrDb, 1) + " dB で同相ノイズを強力にブロックしています。",
          "High tail resistance R_SS = " + st.rss + " k\u03A9 blocks common-mode current swing (CMRR = " + fmtNum(cmrrDb, 1) + " dB), letting clean differential signal pass."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 5: opamp_fb_lab (Ep 08 — 4 Negative Feedback Topologies & Finite A_0)
  // ===========================================================================
  function mountOpampFbLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "オペアンプ負帰還 4 回路 ＆ 有限開ループ利得 A_0 誤差シミュレータ",
      titleEn: "Op-Amp Negative Feedback & Finite Gain Error Lab"
    };
    var ui = buildShell(host, spec, EN);

    var validTopos = { noninv: 1, inv: 1, follower: 1, integrator: 1 };
    var st = {
      topo: validTopos[presetOpt] ? presetOpt : "noninv",
      ratio: 9.0,      // R_f / R_g (1..20)
      f0: 1000,        // Integrator 1/(2*pi*R*C) [Hz]
      a0: 100000,      // Open-loop DC gain (10..100000)
      vin: 0.10,       // DC input [V] (-0.25..+0.25)
      finHz: 1000      // Integrator test freq [Hz] (10..100000)
    };

    var topoBtns = {};
    var a0Btns = {};

    function syncBtns() {
      for (var k in topoBtns) ui.setBtnActive(topoBtns[k], st.topo === k);
      ui.setBtnActive(a0Btns.high_a0, st.a0 >= 80000);
      ui.setBtnActive(a0Btns.low_a0, st.a0 >= 85 && st.a0 <= 120);
    }

    function reconfigureSliders() {
      if (st.topo === "integrator") {
        sl1.reconfigure({
          label: L("基準周波数 f_0", "Unity Freq f_0"),
          min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.f0, 200, 10000) * 100),
          disabled: false,
          fmt: function (u) { return fmtFreq(logMap(u / 100, 200, 10000)); }
        });
        sl3.reconfigure({
          label: L("入力周波数 f", "Input Freq f"),
          min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.finHz, 10, 100000) * 100),
          disabled: false,
          fmt: function (u) { return fmtFreq(logMap(u / 100, 10, 100000)); }
        });
      } else {
        sl1.reconfigure({
          label: L("帰還比 R_f/R_g", "Ratio R_f/R_g"),
          min: 1, max: 20, step: 0.5, value: st.ratio,
          disabled: st.topo === "follower",
          fmt: function (v) { return st.topo === "follower" ? "0 (\u03B2=1)" : fmtNum(v, 1); }
        });
        sl3.reconfigure({
          label: L("入力電圧 v_in", "Input v_in"),
          min: -0.25, max: 0.25, step: 0.01, value: st.vin,
          disabled: false,
          fmt: function (v) { return fmtSigned(v, 2) + " V"; }
        });
      }
    }

    [
      ["noninv",     L("非反転", "Non-Inverting")],
      ["inv",        L("反転", "Inverting")],
      ["follower",   L("フォロワ", "Follower")],
      ["integrator", L("積分回路", "Integrator")]
    ].forEach(function (item) {
      topoBtns[item[0]] = ui.addButton(item[1], function () {
        st.topo = item[0];
        reconfigureSliders();
        syncBtns();
        draw();
      }, st.topo === item[0]);
    });

    a0Btns.high_a0 = ui.addButton(L("高精度 (A0=10万)", "High Precision (A0=100k)"), function () {
      st.a0 = 100000;
      slA0.set(100);
      syncBtns();
      draw();
    }, true);
    a0Btns.low_a0 = ui.addButton(L("低利得 1段OTA (A0=100)", "Low-Gain OTA (A0=100)"), function () {
      st.a0 = 100;
      slA0.set(Math.round(logUnmap(100, 10, 100000) * 100));
      syncBtns();
      draw();
    }, false);

    var sl1 = ui.addSlider({
      label: L("帰還比 R_f/R_g", "Ratio R_f/R_g"),
      min: 1, max: 20, step: 0.5, value: st.ratio,
      fmt: function (v) { return fmtNum(v, 1); },
      onInput: function (v) {
        if (st.topo === "integrator") st.f0 = logMap(v / 100, 200, 10000);
        else st.ratio = v;
        draw();
      }
    });
    var slA0 = ui.addSlider({
      label: L("開ループ利得 A_0", "Open-Loop A_0"),
      min: 0, max: 100, step: 1, value: 100,
      fmt: function (u) {
        var a = logMap(u / 100, 10, 100000);
        var db = 20 * Math.log10(a);
        return (a >= 1000 ? fmtNum(a / 1000, a >= 10000 ? 0 : 1) + "k" : Math.round(a)) + " (" + Math.round(db) + "dB)";
      },
      onInput: function (u) { st.a0 = logMap(u / 100, 10, 100000); syncBtns(); draw(); }
    });
    var sl3 = ui.addSlider({
      label: L("入力電圧 v_in", "Input v_in"),
      min: -0.25, max: 0.25, step: 0.01, value: st.vin,
      fmt: function (v) { return fmtSigned(v, 2) + " V"; },
      onInput: function (v) {
        if (st.topo === "integrator") st.finHz = logMap(v / 100, 10, 100000);
        else st.vin = v;
        draw();
      }
    });
    reconfigureSliders();

    function evalCircuit(a0Val) {
      if (st.topo === "noninv") {
        var beta = 1 / (1 + st.ratio);
        var T = a0Val * beta;
        var gIdeal = 1 + st.ratio;
        var gReal = gIdeal * T / (1 + T);
        var vOut = gReal * st.vin;
        var vP = st.vin;
        var vM = beta * vOut;
        return {
          beta: beta, T: T, gIdeal: gIdeal, gReal: gReal,
          errPct: ((gReal - gIdeal) / gIdeal) * 100,
          vP: vP, vM: vM, vOut: vOut, vErr: vP - vM
        };
      }
      if (st.topo === "inv") {
        var betaI = 1 / (1 + st.ratio);
        var TI = a0Val * betaI;
        var gIdealI = -st.ratio;
        var gRealI = gIdealI * TI / (1 + TI);
        var vOutI = gRealI * st.vin;
        var vPI = 0;
        var vMI = -vOutI / a0Val;
        return {
          beta: betaI, T: TI, gIdeal: gIdealI, gReal: gRealI,
          errPct: ((gRealI - gIdealI) / gIdealI) * 100,
          vP: vPI, vM: vMI, vOut: vOutI, vErr: vPI - vMI
        };
      }
      if (st.topo === "follower") {
        var TF = a0Val;
        var gRealF = TF / (1 + TF);
        var vOutF = gRealF * st.vin;
        return {
          beta: 1, T: TF, gIdeal: 1, gReal: gRealF,
          errPct: (gRealF - 1) * 100,
          vP: st.vin, vM: vOutF, vOut: vOutF, vErr: st.vin - vOutF
        };
      }
      // Integrator at frequency st.finHz
      var x = st.finHz / st.f0;
      var gIdealInt = 1 / Math.max(x, 1e-6);
      var gRealInt = a0Val / Math.sqrt(1 + Math.pow((1 + a0Val) * x, 2));
      var betaInt = x / Math.sqrt(1 + x * x);
      var TInt = a0Val * betaInt;
      var vinAmp = 0.10; // 100 mV AC test signal
      var vOutAmp = gRealInt * vinAmp;
      var vErrAmp = vOutAmp / a0Val;
      return {
        beta: betaInt, T: TInt, gIdeal: gIdealInt, gReal: gRealInt,
        errPct: ((gRealInt - gIdealInt) / gIdealInt) * 100,
        vP: 0, vM: vErrAmp, vOut: vOutAmp, vErr: vErrAmp
      };
    }

    function drawResistor(ctx, x1, y1, x2, y2, color) {
      var mx = 0.5 * (x1 + x2), my = 0.5 * (y1 + y2);
      var horiz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
      var rw = horiz ? 28 : 10, rh = horiz ? 10 : 28;
      ctx.save();
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (horiz) {
        var lx = Math.min(x1, x2), rx = Math.max(x1, x2);
        ctx.moveTo(lx, my); ctx.lineTo(mx - rw * 0.5, my);
        ctx.moveTo(mx + rw * 0.5, my); ctx.lineTo(rx, my);
      } else {
        var ty = Math.min(y1, y2), by = Math.max(y1, y2);
        ctx.moveTo(mx, ty); ctx.lineTo(mx, my - rh * 0.5);
        ctx.moveTo(mx, my + rh * 0.5); ctx.lineTo(mx, by);
      }
      ctx.stroke();
      roundRect(ctx, mx - rw * 0.5, my - rh * 0.5, rw, rh, 2);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = color || COL.teal;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    function drawCap(ctx, x1, y1, x2, y2, color) {
      var mx = 0.5 * (x1 + x2), my = 0.5 * (y1 + y2);
      ctx.save();
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, my); ctx.lineTo(mx - 4, my);
      ctx.moveTo(mx + 4, my); ctx.lineTo(x2, my);
      ctx.stroke();
      ctx.strokeStyle = color || COL.amber;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(mx - 4, my - 9); ctx.lineTo(mx - 4, my + 9);
      ctx.moveTo(mx + 4, my - 9); ctx.lineTo(mx + 4, my + 9);
      ctx.stroke();
      ctx.restore();
    }

    function drawGnd(ctx, x, y) {
      ctx.save();
      ctx.strokeStyle = COL.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x, y + 8);
      ctx.moveTo(x - 9, y + 8); ctx.lineTo(x + 9, y + 8);
      ctx.moveTo(x - 5, y + 12); ctx.lineTo(x + 5, y + 12);
      ctx.moveTo(x - 2, y + 16); ctx.lineTo(x + 2, y + 16);
      ctx.stroke();
      ctx.restore();
    }

    function drawSchematic(ctx, p, res) {
      var cy = p.y + Math.round(p.h * 0.56);
      var triL = p.x + Math.round(p.w * 0.44);
      var triR = triL + Math.round(Math.min(62, p.w * 0.20));
      var triH = 34;
      var yM = cy - 14; // Inverting (-) terminal on top
      var yP = cy + 14; // Non-inverting (+) terminal on bottom
      var xOut = p.x + p.w - 22;
      var xNodeM = triL - 26;
      var xIn = p.x + 20;
      var yFb = cy - 58;

      ctx.save();
      // Op-amp triangle
      ctx.beginPath();
      ctx.moveTo(triL, cy - triH);
      ctx.lineTo(triL, cy + triH);
      ctx.lineTo(triR, cy);
      ctx.closePath();
      ctx.fillStyle = "rgba(79, 195, 247, 0.10)";
      ctx.fill();
      ctx.strokeStyle = COL.blue;
      ctx.lineWidth = 2;
      ctx.stroke();

      drawTextClamped(ctx, "\u2212", triL + 9, yM, p, { align: "center", fs: 12, weight: "700", color: COL.coral });
      drawTextClamped(ctx, "+", triL + 9, yP, p, { align: "center", fs: 12, weight: "700", color: COL.green });
      drawTextClamped(ctx, "A_0", triL + (triR - triL) * 0.46, cy + 1, p, { align: "center", fs: 9, mono: true, color: COL.muted });

      // Output wire
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(triR, cy); ctx.lineTo(xOut, cy);
      ctx.stroke();
      var xFbR = triR + Math.round((xOut - triR) * 0.55);

      if (st.topo === "follower") {
        // Direct wire feedback from output to (-)
        ctx.beginPath();
        ctx.moveTo(xFbR, cy); ctx.lineTo(xFbR, yFb); ctx.lineTo(xNodeM, yFb);
        ctx.lineTo(xNodeM, yM); ctx.lineTo(triL, yM);
        ctx.moveTo(xIn, yP); ctx.lineTo(triL, yP);
        ctx.stroke();
        drawDot(ctx, xIn, yP, 3.5, COL.green);
      } else if (st.topo === "noninv") {
        // Feedback R_f from output to (-), R_g from (-) to GND, v_in to (+)
        ctx.beginPath();
        ctx.moveTo(xFbR, cy); ctx.lineTo(xFbR, yFb);
        ctx.moveTo(xNodeM, yFb); ctx.lineTo(xNodeM, yM); ctx.lineTo(triL, yM);
        ctx.moveTo(xIn, yP); ctx.lineTo(triL, yP);
        ctx.stroke();
        drawResistor(ctx, xNodeM, yFb, xFbR, yFb, COL.amber);
        drawTextClamped(ctx, "R_f", 0.5 * (xNodeM + xFbR), yFb - 12, p, { align: "center", fs: 9.5, mono: true, color: COL.amber });
        var xGnd = Math.max(p.x + 28, xNodeM - 44);
        drawResistor(ctx, xGnd, yM, xNodeM, yM, COL.teal);
        drawTextClamped(ctx, "R_g", 0.5 * (xGnd + xNodeM), yM - 12, p, { align: "center", fs: 9.5, mono: true, color: COL.teal });
        drawGnd(ctx, xGnd, yM);
        drawDot(ctx, xIn, yP, 3.5, COL.green);
      } else if (st.topo === "inv") {
        // v_in -> R_g -> (-), R_f feedback, (+) -> GND
        ctx.beginPath();
        ctx.moveTo(xFbR, cy); ctx.lineTo(xFbR, yFb);
        ctx.moveTo(xNodeM, yFb); ctx.lineTo(xNodeM, yM); ctx.lineTo(triL, yM);
        ctx.moveTo(triL - 18, yP); ctx.lineTo(triL, yP);
        ctx.stroke();
        drawGnd(ctx, triL - 18, yP);
        drawResistor(ctx, xNodeM, yFb, xFbR, yFb, COL.amber);
        drawTextClamped(ctx, "R_f", 0.5 * (xNodeM + xFbR), yFb - 12, p, { align: "center", fs: 9.5, mono: true, color: COL.amber });
        drawResistor(ctx, xIn, yM, xNodeM, yM, COL.teal);
        drawTextClamped(ctx, "R_g", 0.5 * (xIn + xNodeM), yM - 12, p, { align: "center", fs: 9.5, mono: true, color: COL.teal });
        drawDot(ctx, xIn, yM, 3.5, COL.blue);
      } else {
        // Integrator: v_in -> R -> (-), C in feedback, (+) -> GND
        ctx.beginPath();
        ctx.moveTo(xFbR, cy); ctx.lineTo(xFbR, yFb);
        ctx.moveTo(xNodeM, yFb); ctx.lineTo(xNodeM, yM); ctx.lineTo(triL, yM);
        ctx.moveTo(triL - 18, yP); ctx.lineTo(triL, yP);
        ctx.stroke();
        drawGnd(ctx, triL - 18, yP);
        drawCap(ctx, xNodeM, yFb, xFbR, yFb, COL.amber);
        drawTextClamped(ctx, "C", 0.5 * (xNodeM + xFbR), yFb - 14, p, { align: "center", fs: 9.5, mono: true, color: COL.amber });
        drawResistor(ctx, xIn, yM, xNodeM, yM, COL.teal);
        drawTextClamped(ctx, "R", 0.5 * (xIn + xNodeM), yM - 12, p, { align: "center", fs: 9.5, mono: true, color: COL.teal });
        drawDot(ctx, xIn, yM, 3.5, COL.blue);
      }

      drawDot(ctx, xFbR, cy, 3, COL.fg);
      drawDot(ctx, xNodeM, yM, 3.2, COL.coral);
      drawDot(ctx, xOut, cy, 3.8, COL.gold);

      // Live voltage readout badges anchored cleanly around bottom & output
      var isInt = st.topo === "integrator";
      var fmtNode = function (v) {
        if (Math.abs(v) < 0.01 && Math.abs(v) > 0) return fmtNum(v * 1000, 2) + "mV";
        return (isInt ? "" : (v >= 0 ? "+" : "")) + fmtNum(v, 3) + "V";
      };
      var botY = p.y + p.h - 22;
      drawBadge(ctx, "v+=" + fmtNode(res.vP), p.x + p.w * 0.22, botY, p, { color: COL.green, mono: true, fs: 9 });
      drawBadge(ctx, "v\u2212=" + fmtNode(res.vM), p.x + p.w * 0.56, botY, p, { color: COL.coral, mono: true, fs: 9 });
      drawBadge(ctx, (isInt ? "|v_out|=" : "v_out=") + fmtNode(res.vOut), xOut - 22, cy + 28, p, {
        color: COL.gold, border: COL.gold, mono: true, fs: 9.5
      });
      var errMv = Math.abs(res.vErr) * 1000;
      var errTxt = errMv < 0.1 ? fmtNum(errMv * 1000, 1) + "\u00B5V" : fmtNum(errMv, 2) + "mV";
      drawBadge(ctx, "|v_err|=" + errTxt, p.x + p.w * 0.50, p.y + 34, p, {
        color: errMv < 1 ? COL.teal : COL.amber, mono: true, fs: 9.5
      });
      ctx.restore();
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 300, 520);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.48);
      var pL = panels[0], pR = panels[1];

      var res = evalCircuit(st.a0);

      // ---- Left Panel: Live Schematic ----
      var topoNames = {
        noninv: L("非反転増幅回路", "Non-Inverting Amp"),
        inv: L("反転増幅回路", "Inverting Amp"),
        follower: L("ボルテージフォロワ", "Voltage Follower"),
        integrator: L("反転積分回路", "Inverting Integrator")
      };
      drawPanelFrame(ctx, pL, topoNames[st.topo] + L("（ノード電圧）", " (Node Voltages)"));
      drawSchematic(ctx, pL, res);

      // ---- Right Panel: Ideal vs Actual Gain (vs A_0 or Bode for Integrator) ----
      if (st.topo === "integrator") {
        drawPanelFrame(ctx, pR, L("積分回路ボード線図（有限 A_0 の低域制限）", "Integrator Bode (Finite-A_0 Ceiling)"));
        var legI = drawLegendRow(ctx, [
          { label: L("理想 (−20dB/dec)", "Ideal (\u221220dB/dec)"), color: COL.teal, w: 1.6, dash: [4, 3] },
          { label: L("実特性 (有限 A_0)", "Actual (Finite A_0)"), color: COL.gold, w: 2.4 }
        ], pR.x + 10, pR.y + 27, pR.w - 20);

        var boxI = {
          x: pR.x + 40, y: Math.max(pR.y + 48, legI + 16),
          w: pR.w - 50, h: pR.y + pR.h - Math.max(pR.y + 48, legI + 16) - 32
        };
        var plotI = createPlot(ctx, boxI, {
          xLog: true, xMin: 10, xMax: 100000, yMin: -40, yMax: 110,
          xTicks: [{ v: 10, l: "10" }, { v: 100, l: "100" }, { v: 1000, l: "1k" }, { v: 10000, l: "10k" }, { v: 100000, l: "100k" }],
          yTicks: [{ v: -40, l: "\u221240" }, { v: 0, l: "0" }, { v: 40, l: "40" }, { v: 80, l: "80" }, { v: 100, l: "100" }],
          xLabel: "f [Hz]", yLabel: "|H(jf)| [dB]"
        });
        ctx.save();
        ctx.beginPath();
        ctx.rect(boxI.x, boxI.y, boxI.w, boxI.h);
        ctx.clip();

        var idPts = [], rePts = [];
        for (var fi = 0; fi <= 100; fi++) {
          var fh = logMap(fi / 100, 10, 100000);
          var x = fh / st.f0;
          var dbId = 20 * Math.log10(1 / Math.max(x, 1e-6));
          var dbRe = 20 * Math.log10(st.a0 / Math.sqrt(1 + Math.pow((1 + st.a0) * x, 2)));
          idPts.push([plotI.sx(fh), plotI.sy(dbId)]);
          rePts.push([plotI.sx(fh), plotI.sy(dbRe)]);
        }
        strokeCurve(ctx, idPts, COL.teal, 1.6, [4, 3]);
        strokeCurve(ctx, rePts, COL.gold, 2.4);

        var xCurF = plotI.sx(st.finHz);
        var yCurDb = plotI.syClamped(20 * Math.log10(Math.max(res.gReal, 1e-4)));
        ctx.strokeStyle = "rgba(247, 217, 111, 0.35)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(xCurF, boxI.y); ctx.lineTo(xCurF, boxI.y + boxI.h);
        ctx.stroke();
        ctx.setLineDash([]);
        drawDot(ctx, xCurF, yCurDb, 4.8, COL.gold, "rgba(247, 217, 111, 0.28)");
        drawBadge(ctx, fmtNum(20 * Math.log10(Math.max(res.gReal, 1e-4)), 1) + "dB",
          xCurF + (xCurF > boxI.x + boxI.w * 0.65 ? -36 : 36), yCurDb - 14, boxI, {
            color: COL.gold, mono: true, fs: 9.5
          });
        ctx.restore();
      } else {
        drawPanelFrame(ctx, pR, L("理想利得 vs 実利得（開ループ利得 A_0 の影響）", "Ideal vs Actual Gain vs Open-Loop A_0"));
        var legG = drawLegendRow(ctx, [
          { label: L("理想利得", "Ideal"), color: COL.teal, w: 1.6, dash: [4, 3] },
          { label: L("実利得", "Actual"), color: COL.gold, w: 2.4 }
        ], pR.x + 10, pR.y + 27, pR.w - 20);

        var gAbsIdeal = Math.abs(res.gIdeal);
        var yMaxG = Math.max(1.25, Math.ceil(gAbsIdeal * 1.18 * 2) / 2);
        var boxG = {
          x: pR.x + 40, y: Math.max(pR.y + 48, legG + 16),
          w: pR.w - 50, h: pR.y + pR.h - Math.max(pR.y + 48, legG + 16) - 32
        };
        var plotG = createPlot(ctx, boxG, {
          xLog: true, xMin: 10, xMax: 100000, yMin: 0, yMax: yMaxG,
          xTicks: [{ v: 10, l: "10" }, { v: 100, l: "100" }, { v: 1000, l: "1k" }, { v: 10000, l: "10k" }, { v: 100000, l: "100k" }],
          yTicks: [
            { v: 0, l: "0" },
            { v: yMaxG * 0.5, l: fmtNum(yMaxG * 0.5, yMaxG >= 10 ? 0 : 1) },
            { v: yMaxG, l: fmtNum(yMaxG, yMaxG >= 10 ? 0 : 1) }
          ],
          xLabel: "A_0 (log)", yLabel: "|G|"
        });
        ctx.save();
        ctx.beginPath();
        ctx.rect(boxG.x, boxG.y, boxG.w, boxG.h);
        ctx.clip();

        var yId = plotG.sy(gAbsIdeal);
        strokeCurve(ctx, [[boxG.x, yId], [boxG.x + boxG.w, yId]], COL.teal, 1.6, [4, 3]);

        // Shaded error gap between ideal and actual
        var gPts = [];
        ctx.beginPath();
        ctx.moveTo(boxG.x, yId);
        for (var ai = 0; ai <= 100; ai++) {
          var aVal = logMap(ai / 100, 10, 100000);
          var ga = Math.abs(evalCircuit(aVal).gReal);
          var gx = plotG.sx(aVal), gy = plotG.sy(ga);
          gPts.push([gx, gy]);
          ctx.lineTo(gx, gy);
        }
        ctx.lineTo(boxG.x + boxG.w, yId);
        ctx.closePath();
        ctx.fillStyle = "rgba(239, 154, 154, 0.14)";
        ctx.fill();

        strokeCurve(ctx, gPts, COL.gold, 2.4);

        var xCurA = plotG.sx(st.a0);
        var yCurG = plotG.sy(Math.abs(res.gReal));
        ctx.strokeStyle = "rgba(247, 217, 111, 0.40)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(xCurA, boxG.y); ctx.lineTo(xCurA, boxG.y + boxG.h);
        ctx.stroke();
        ctx.setLineDash([]);
        drawDot(ctx, xCurA, yCurG, 5, COL.gold, "rgba(247, 217, 111, 0.30)");

        var errBadge = L("誤差 ", "Err ") + fmtNum(res.errPct, Math.abs(res.errPct) < 0.1 ? 3 : 2) + "%";
        drawBadge(ctx, errBadge,
          xCurA + (xCurA > boxG.x + boxG.w * 0.60 ? -46 : 46),
          yCurG + (yCurG > boxG.y + boxG.h * 0.72 ? -18 : 18),
          boxG,
          { color: Math.abs(res.errPct) < 0.5 ? COL.green : (Math.abs(res.errPct) < 5 ? COL.amber : COL.coral), mono: true, fs: 9.5 }
        );
        ctx.restore();
      }

      // Metrics
      var absErr = Math.abs(res.errPct);
      var errState = absErr < 0.5 ? "ok" : (absErr < 5 ? "warn" : "bad");
      var vErrMv = Math.abs(res.vErr) * 1000;
      var vErrStr = vErrMv < 0.1 ? fmtNum(vErrMv * 1000, 1) + " \u00B5V" : fmtNum(vErrMv, 2) + " mV";
      var tDb = res.T > 1e-6 ? 20 * Math.log10(res.T) : -120;

      ui.renderMetrics([
        { label: L("理想利得", "Ideal Gain"), value: fmtGainVal(res.gIdeal, st.topo !== "integrator") },
        { label: L("実利得", "Actual Gain"), value: fmtGainVal(res.gReal, st.topo !== "integrator") },
        { label: L("利得誤差", "Gain Error"), value: fmtNum(res.errPct, absErr < 0.1 ? 3 : 2) + "%", state: errState },
        { label: "|v_+ \u2212 v_\u2212|", value: vErrStr, state: vErrMv < 1 ? "ok" : "warn" },
        { label: L("ループ利得 A_0\u03B2", "Loop Gain A_0\u03B2"), value: fmtNum(tDb, 1) + " dB" }
      ]);

      if (absErr < 0.5) {
        ui.noteEl.textContent = L(
          "◎ ループ利得 A_0β = " + fmtNum(res.T, 0) + "（" + fmtNum(tDb, 1) + " dB）が十分大きいため、仮想短絡（|v_+−v_−| = " + vErrStr + "）がほぼ完璧に成り立ち、利得誤差は " + fmtNum(absErr, 3) + "% に抑えられています。",
          "Large loop gain A_0\u03B2 = " + fmtNum(res.T, 0) + " (" + fmtNum(tDb, 1) + " dB) holds virtual short tight (|v+ \u2212 v\u2212| = " + vErrStr + ") with only " + fmtNum(absErr, 3) + "% gain error."
        );
      } else {
        ui.noteEl.textContent = L(
          "⚠ ループ利得 A_0β = " + fmtNum(res.T, 1) + " が不足しており、理想式から " + fmtNum(absErr, 1) + "% の利得誤差（誤差率 ≈ 1/(1+A_0β)）が生じています！これが第12回で 60–70 dB 以上の高利得 2 段オペアンプを設計する理由です。",
          "Warning: Insufficient loop gain A_0\u03B2 = " + fmtNum(res.T, 1) + " causes " + fmtNum(absErr, 1) + "% closed-loop gain error (1/(1+A_0\u03B2))—this is why Episode 12 targets >60–70 dB open-loop gain!"
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 6: noise_psd_lab (Ep 09 — MOSFET Thermal + 1/f Noise PSD & SNR)
  // ===========================================================================
  function mountNoisePsdLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "MOSFET 熱雑音＋1/f 雑音 PSD・コーナー周波数 ＆ SNR シミュレータ",
      titleEn: "MOSFET Thermal + 1/f Noise PSD & SNR Lab"
    };
    var ui = buildShell(host, spec, EN);

    var KB = 1.380649e-23;
    var TEMP = 300;
    var GAMMA = 2 / 3;
    var KF_EFF = 2.0e-12; // K_f / C_ox [V^2 * um^2], realistic 180nm/SKY130 NMOS
    var F_MIN = 10;       // Integration lower bound 10 Hz
    var V_SIG = 1.0e-3;   // 1 mV_rms reference sensor signal

    var PRESETS = {
      small:   { gm: 0.30, wl: 2,   fmax: 100000  },
      big_wl:  { gm: 0.30, wl: 100, fmax: 100000  },
      big_gm:  { gm: 3.00, wl: 20,  fmax: 100000  },
      wide_bw: { gm: 1.00, wl: 20,  fmax: 1000000 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "small";
    var st = Object.assign({ activePreset: initKey }, PRESETS[initKey]);

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["small",   L("小面積・低消費 (1/f 大)", "Small Area (High 1/f)")],
      ["big_wl",  L("大面積 W·L (低 1/f)", "Large W\u00B7L (Low 1/f)")],
      ["big_gm",  L("大 g_m (低熱雑音)", "High g_m (Low Thermal)")],
      ["wide_bw", L("広帯域 (BW 1 MHz)", "Wideband (BW 1 MHz)")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.gm = c.gm; st.wl = c.wl; st.fmax = c.fmax; st.activePreset = p[0];
        slGm.set(st.gm);
        slWl.set(Math.round(logUnmap(st.wl, 1, 200) * 100));
        slBw.set(Math.round(logUnmap(st.fmax, 1e3, 1e7) * 100));
        syncBtns(); draw();
      }, initKey === p[0]);
    });

    var slGm = ui.addSlider({
      label: "g_m",
      min: 0.10, max: 5.00, step: 0.05, value: st.gm,
      fmt: function (v) { return fmtNum(v, 2) + " mS"; },
      onInput: function (v) { st.gm = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slWl = ui.addSlider({
      label: L("ゲート面積 W·L", "Gate Area W\u00B7L"),
      min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.wl, 1, 200) * 100),
      fmt: function (u) {
        var w = logMap(u / 100, 1, 200);
        return fmtNum(w, w >= 10 ? 0 : 1) + " \u00B5m\u00B2";
      },
      onInput: function (u) { st.wl = logMap(u / 100, 1, 200); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slBw = ui.addSlider({
      label: L("帯域幅 f_max", "Bandwidth f_max"),
      min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.fmax, 1e3, 1e7) * 100),
      fmt: function (u) { return fmtFreq(logMap(u / 100, 1e3, 1e7)); },
      onInput: function (u) { st.fmax = logMap(u / 100, 1e3, 1e7); st.activePreset = ""; syncBtns(); draw(); }
    });

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 295, 275);
      var ctx = cv.ctx;
      var p = { x: 10, y: 10, w: cv.W - 20, h: cv.H - 20 };

      var gmS = st.gm * 1e-3;
      var sTh = (4 * KB * TEMP * GAMMA) / gmS; // [V^2/Hz]
      var k1f = KF_EFF / st.wl;                // [V^2]
      var fc = k1f / sTh;                      // Corner frequency [Hz]
      var vnThNv = Math.sqrt(sTh) * 1e9;       // [nV/sqrt(Hz)]

      var v2Th = sTh * (st.fmax - F_MIN);
      var v21f = k1f * Math.log(st.fmax / F_MIN);
      var vRms = Math.sqrt(v2Th + v21f);
      var vRmsUv = vRms * 1e6;
      var snrDb = 20 * Math.log10(V_SIG / Math.max(vRms, 1e-12));
      var pct1f = (v21f / Math.max(v2Th + v21f, 1e-30)) * 100;

      drawPanelFrame(ctx, p, L("入力換算雑音電圧密度 PSD（300 K・両対数グラフ）", "Input-Referred Noise Voltage PSD (300 K, Log-Log)"));
      var legEnd = drawLegendRow(ctx, [
        { label: L("合計 PSD", "Total PSD"), color: COL.gold, w: 2.5 },
        { label: L("熱雑音床", "Thermal Floor"), color: COL.blue, w: 1.6, dash: [5, 3] },
        { label: L("1/f 雑音", "1/f Noise"), color: COL.amber, w: 1.6, dash: [4, 3] },
        { label: "f_c", color: COL.coral, w: 2 }
      ], p.x + 10, p.y + 27, p.w - 20);

      var box = {
        x: p.x + 48,
        y: Math.max(p.y + 48, legEnd + 16),
        w: p.w - 60,
        h: p.y + p.h - Math.max(p.y + 48, legEnd + 16) - 34
      };
      var xTicks = p.w < 380
        ? [{ v: 10, l: "10" }, { v: 1e3, l: "1k" }, { v: 1e5, l: "100k" }, { v: 1e7, l: "10M" }, { v: 1e8, l: "100M" }]
        : [
            { v: 10, l: "10" }, { v: 100, l: "100" }, { v: 1e3, l: "1k" }, { v: 1e4, l: "10k" },
            { v: 1e5, l: "100k" }, { v: 1e6, l: "1M" }, { v: 1e7, l: "10M" }, { v: 1e8, l: "100M" }
          ];
      var plot = createPlot(ctx, box, {
        xLog: true, yLog: true,
        xMin: 10, xMax: 1e8, yMin: 1, yMax: 1000,
        xTicks: xTicks,
        yTicks: [{ v: 1, l: "1" }, { v: 10, l: "10" }, { v: 100, l: "100" }, { v: 1000, l: "1000" }],
        xLabel: L("周波数 f [Hz]", "Frequency f [Hz]"),
        yLabel: "nV/\u221AHz"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();

      // Shaded integration area [10 Hz .. f_max]
      var xBw = plot.sx(st.fmax);
      ctx.beginPath();
      ctx.moveTo(plot.sx(F_MIN), box.y + box.h);
      for (var si = 0; si <= 90; si++) {
        var sf = logMap(si / 90, F_MIN, st.fmax);
        var svNv = Math.sqrt(sTh + k1f / sf) * 1e9;
        ctx.lineTo(plot.sx(sf), plot.syClamped(svNv));
      }
      ctx.lineTo(xBw, box.y + box.h);
      ctx.closePath();
      ctx.fillStyle = "rgba(247, 217, 111, 0.14)";
      ctx.fill();

      // Bandwidth vertical boundary line
      ctx.strokeStyle = "rgba(139, 195, 74, 0.70)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(xBw, box.y); ctx.lineTo(xBw, box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Thermal floor, 1/f slope, and Total PSD curves
      var thPts = [], f1Pts = [], totPts = [];
      for (var k = 0; k <= 140; k++) {
        var f = logMap(k / 140, 10, 1e8);
        var thNv = Math.sqrt(sTh) * 1e9;
        var f1Nv = Math.sqrt(k1f / f) * 1e9;
        var totNv = Math.sqrt(sTh + k1f / f) * 1e9;
        var px = plot.sx(f);
        thPts.push([px, plot.sy(thNv)]);
        f1Pts.push([px, plot.sy(f1Nv)]);
        totPts.push([px, plot.sy(totNv)]);
      }
      strokeCurve(ctx, thPts, COL.blue, 1.6, [5, 3]);
      strokeCurve(ctx, f1Pts, COL.amber, 1.6, [4, 3]);
      strokeCurve(ctx, totPts, COL.gold, 2.6);

      // Corner frequency marker f_c
      if (fc >= 10 && fc <= 1e8) {
        var xFc = plot.sx(fc);
        var yFc = plot.syClamped(Math.sqrt(2 * sTh) * 1e9);
        ctx.strokeStyle = "rgba(239, 154, 154, 0.65)";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(xFc, yFc); ctx.lineTo(xFc, box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        drawDot(ctx, xFc, yFc, 5, COL.coral, "rgba(239, 154, 154, 0.30)");
        drawBadge(
          ctx,
          "f_c=" + fmtFreq(fc),
          xFc + (xFc > box.x + box.w * 0.65 ? -44 : 44),
          yFc - 18,
          box,
          { color: COL.coral, border: COL.coral, mono: true, fs: 9.5 }
        );
      }

      // Bandwidth label (placed near top to avoid f_c collision)
      drawBadge(
        ctx,
        "BW=" + fmtFreq(st.fmax),
        xBw + (xBw > box.x + box.w * 0.72 ? -42 : 42),
        box.y + 14,
        box,
        { color: COL.green, border: COL.green, mono: true, fs: 9.5 }
      );
      ctx.restore();

      ui.renderMetrics([
        { label: L("熱雑音床", "Thermal Floor"), value: fmtNum(vnThNv, 2) + " nV/\u221AHz" },
        { label: L("コーナー周波数 f_c", "Corner f_c"), value: fmtFreq(fc) },
        { label: L("帯域内 RMS 雑音", "In-Band RMS"), value: fmtNum(vRmsUv, 2) + " \u00B5V_rms", state: vRmsUv < 2.5 ? "ok" : (vRmsUv < 6 ? "warn" : "bad") },
        { label: L("SNR (対 1 mV)", "SNR (vs 1 mV)"), value: fmtNum(snrDb, 1) + " dB", state: snrDb >= 54 ? "ok" : (snrDb >= 46 ? "warn" : "bad") }
      ]);

      ui.noteEl.textContent = pct1f > 55
        ? L(
            "⚡ 帯域内雑音電力の " + fmtNum(pct1f, 0) + "% が 1/f 雑音です（f_c = " + fmtFreq(fc) + "）。ゲート面積 W·L を大きくすると 1/f が下がり SNR が大きく改善します！",
            "1/f flicker noise accounts for " + fmtNum(pct1f, 0) + "% of in-band noise power (f_c = " + fmtFreq(fc) + "). Increase gate area W\u00B7L to push f_c down and boost SNR."
          )
        : L(
            "◎ 帯域内雑音電力の " + fmtNum(100 - pct1f, 0) + "% が白色の熱雑音です。熱雑音電圧を半分にするには g_m を 4 倍（電力 4 倍）にするか、不要な帯域 f_max を絞るのが鉄則です。",
            "Thermal noise dominates (" + fmtNum(100 - pct1f, 0) + "% of variance). Halving thermal RMS requires 4\u00D7 g_m (4\u00D7 power) or tightening bandwidth f_max."
          );
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 7: miller_bode_lab (Ep 10 / Ep 11 / Ep 12 SKY130 R4 2-Stage Op-Amp)
  // ===========================================================================
  function mountMillerBodeLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "ミラー補償・ポールスプリット・RHP 零点 ＆ SKY130 2 段オペアンプ・ボード線図シミュレータ",
      titleEn: "Miller Compensation, Pole-Splitting & 2-Stage Op-Amp Bode Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      no_cc:     { cc: 0.01, gm6: 350, cl: 2.0, rz: 0.0 },
      sky130_r3: { cc: 0.80, gm6: 350, cl: 2.0, rz: 0.0 },
      sky130_r4: { cc: 0.80, gm6: 570, cl: 2.0, rz: 0.0 },
      with_rz:   { cc: 0.80, gm6: 570, cl: 2.0, rz: 1.8 },
      ep10_cs:   { cc: 0.25, gm6: 570, cl: 2.0, rz: 0.0 }
    };
    var ALIASES = { ep11_split: "sky130_r3" };
    var resolved = ALIASES[presetOpt] || presetOpt;
    var initKey = PRESETS[resolved] ? resolved : "sky130_r4";
    var st = Object.assign({ activePreset: initKey }, PRESETS[initKey]);

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["no_cc",     L("Cc なし (発振!)", "No Cc (Oscillates!)")],
      ["sky130_r3", L("R3: 6並列 (PM≈60°)", "R3: 6x Parallel (PM≈60°)")],
      ["sky130_r4", L("R4 最終設計 (PM 69.5° ◎)", "R4 Final (PM 69.5° \u25CE)")],
      ["with_rz",   L("零点消去抵抗 Rz あり", "Nulling Resistor Rz")],
      ["ep10_cs",   L("第10回：ミラー効果 (CS)", "Ep 10: Miller Effect")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.cc = c.cc; st.gm6 = c.gm6; st.cl = c.cl; st.rz = c.rz; st.activePreset = p[0];
        slCc.set(st.cc); slGm6.set(st.gm6); slCl.set(st.cl); slRz.set(st.rz);
        syncBtns(); draw();
      }, initKey === p[0]);
    });

    var slCc = ui.addSlider({
      label: L("補償容量 C_c", "Miller Cap C_c"),
      min: 0.01, max: 2.50, step: 0.01, value: st.cc,
      fmt: function (v) { return fmtNum(v, 2) + " pF"; },
      onInput: function (v) { st.cc = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slGm6 = ui.addSlider({
      label: L("2段目 g_m6", "Stage-2 g_m6"),
      min: 100, max: 1000, step: 10, value: st.gm6,
      fmt: function (v) { return Math.round(v) + " \u00B5S"; },
      onInput: function (v) { st.gm6 = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slCl = ui.addSlider({
      label: L("負荷容量 C_L", "Load Cap C_L"),
      min: 0.5, max: 10.0, step: 0.1, value: st.cl,
      fmt: function (v) { return fmtNum(v, 1) + " pF"; },
      onInput: function (v) { st.cl = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slRz = ui.addSlider({
      label: L("ヌリング抵抗 R_z", "Nulling Res R_z"),
      min: 0.0, max: 3.0, step: 0.05, value: st.rz,
      fmt: function (v) { return fmtNum(v, 2) + " k\u03A9"; },
      onInput: function (v) { st.rz = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function evalTwoStage() {
      // Exact SKY130 R4 2-stage nodal small-signal model:
      // Scaling M6 & M7 in parallel keeps A2 = gm6 * R2 = 62.7 (35.9 dB) -> A_DC = 71.6 dB constant!
      var gm1 = 55.2e-6;
      var R1 = 1.10e6;
      var C1 = 0.11e-12;
      var gm6 = st.gm6 * 1e-6;
      var R2 = 110e3 * (570 / st.gm6);
      var C2 = (st.cl + 0.05) * 1e-12;
      var Cc = st.cc * 1e-12;
      var Rz = st.rz * 1e3;

      var A_DC = gm1 * R1 * gm6 * R2; // 3808.2 -> 71.61 dB
      var dcDb = 20 * Math.log10(A_DC);
      var a1 = R1 * (C1 + Cc * (1 + gm6 * R2)) + R2 * (C2 + Cc) + Rz * Cc;
      var a2 = R1 * R2 * (C1 * C2 + Cc * (C1 + C2)) + Rz * Cc * (R1 * C1 + R2 * C2);
      var zCoef = Cc * (Rz - 1 / gm6); // num(s) = A_DC * (1 + s * zCoef)

      // Exact LHP poles from 1 + a1*s + a2*s^2 = 0
      var disc = Math.max(0, a1 * a1 - 4 * a2);
      var sq = Math.sqrt(disc);
      var w1 = (a1 - sq) / (2 * a2); // smaller magnitude -> dominant pole
      var w2 = (a1 + sq) / (2 * a2); // larger magnitude -> non-dominant pole
      var fp1 = w1 / (2 * Math.PI);
      var fp2 = w2 / (2 * Math.PI);
      var fz = Math.abs(zCoef) > 1e-18 ? 1 / (2 * Math.PI * Math.abs(zCoef)) : Infinity;
      var zSign = Math.abs(zCoef) <= 1e-18 ? "INF" : (zCoef < 0 ? "RHP" : "LHP");

      function evalH(f) {
        var w = 2 * Math.PI * f;
        var nr = A_DC, ni = A_DC * w * zCoef;
        var dr = 1 - a2 * w * w, di = a1 * w;
        var mag = Math.hypot(nr, ni) / Math.max(Math.hypot(dr, di), 1e-30);
        var db = 20 * Math.log10(Math.max(mag, 1e-12));
        // Continuous unwrapped phase (starts at 0 deg at DC)
        var ph = (-Math.atan(w / w1) - Math.atan(w / w2) + Math.atan(w * zCoef)) * (180 / Math.PI);
        return { mag: mag, db: db, ph: ph };
      }

      // Find exact UGF where |H(jf)| = 1 (0 dB)
      var ugfLog = bisect(function (lf) {
        return evalH(Math.pow(10, lf)).db;
      }, 2, 10, 64);
      var ugf = Math.pow(10, ugfLog);
      var atUgf = evalH(ugf);
      var pm = 180 + atUgf.ph;

      // Exact closed-loop unity-gain 2nd-order step dynamics:
      // T(s) = H(s) / (1 + H(s)) = (A_DC/b0) * (1 + s*zCoef) / (1 + (b1/b0)s + (b2/b0)s^2)
      var b0 = 1 + A_DC;
      var b1 = a1 + A_DC * zCoef;
      var b2 = a2;
      var wn = Math.sqrt(b0 / Math.max(b2, 1e-30));
      var zeta = clamp(b1 / (2 * Math.sqrt(b0 * Math.max(b2, 1e-30))), 0.025, 2.5);

      function stepResponse(tSec) {
        if (tSec <= 0) return 0;
        var u, h;
        if (zeta < 0.995) {
          var s = Math.sqrt(1 - zeta * zeta);
          var wd = wn * s;
          var e = Math.exp(-zeta * wn * tSec);
          u = 1 - e * (Math.cos(wd * tSec) + (zeta / s) * Math.sin(wd * tSec));
          h = (wn / s) * e * Math.sin(wd * tSec);
        } else if (zeta <= 1.005) {
          var ec = Math.exp(-wn * tSec);
          u = 1 - ec * (1 + wn * tSec);
          h = wn * wn * tSec * ec;
        } else {
          var so = Math.sqrt(zeta * zeta - 1);
          var pa = wn * (zeta - so);
          var pb = wn * (zeta + so);
          var ea = Math.exp(-pa * tSec);
          var eb = Math.exp(-pb * tSec);
          u = 1 - (pb * ea - pa * eb) / (pb - pa);
          h = ((pa * pb) / (pb - pa)) * (ea - eb);
        }
        return u + zCoef * h;
      }

      return {
        dcDb: dcDb, ugf: ugf, pm: pm, fp1: fp1, fp2: fp2,
        fz: fz, zSign: zSign, wn: wn, zeta: zeta,
        evalH: evalH, stepResponse: stepResponse
      };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 315, 560);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.57);
      var pL = panels[0], pR = panels[1];

      var m = evalTwoStage();
      var pmColor = m.pm >= 60 ? COL.green : (m.pm >= 45 ? COL.amber : COL.coral);

      // ---- Left Panel: Split Bode Plot (Top: Gain dB, Bottom: Phase deg) ----
      drawPanelFrame(ctx, pL, L("ボード線図（利得 dB ＆ 位相 deg）", "Open-Loop Bode Plot (Gain & Phase)"));

      var innerTop = pL.y + 30;
      var innerBot = pL.y + pL.h - 28;
      var innerH = Math.max(120, innerBot - innerTop);
      var gapY = 12;
      var magH = Math.round((innerH - gapY) * 0.54);
      var phH = innerH - gapY - magH;

      var xTicksB = pL.w < 300
        ? [{ v: 1e2, l: "100" }, { v: 1e4, l: "10k" }, { v: 1e6, l: "1M" }, { v: 1e8, l: "100M" }, { v: 1e9, l: "1G" }]
        : [
            { v: 1e2, l: "100" }, { v: 1e3, l: "1k" }, { v: 1e4, l: "10k" }, { v: 1e5, l: "100k" },
            { v: 1e6, l: "1M" }, { v: 1e7, l: "10M" }, { v: 1e8, l: "100M" }, { v: 1e9, l: "1G" }
          ];

      var boxMag = { x: pL.x + 40, y: innerTop, w: pL.w - 50, h: magH };
      var plotMag = createPlot(ctx, boxMag, {
        xLog: true, xMin: 1e2, xMax: 1e9, yMin: -25, yMax: 85,
        xTicks: xTicksB, hideXLabels: true,
        yTicks: [{ v: -20, l: "\u221220" }, { v: 0, l: "0" }, { v: 40, l: "40" }, { v: 80, l: "80" }],
        yLabel: "dB"
      });

      var boxPh = { x: pL.x + 40, y: innerTop + magH + gapY, w: pL.w - 50, h: phH };
      var plotPh = createPlot(ctx, boxPh, {
        xLog: true, xMin: 1e2, xMax: 1e9, yMin: -240, yMax: 15,
        xTicks: xTicksB,
        yTicks: [{ v: -180, l: "\u2212180" }, { v: -90, l: "\u221290" }, { v: 0, l: "0" }],
        xLabel: "f [Hz]", yLabel: "deg"
      });

      var magPts = [], phPts = [];
      for (var i = 0; i <= 160; i++) {
        var f = logMap(i / 160, 1e2, 1e9);
        var hv = m.evalH(f);
        magPts.push([plotMag.sx(f), plotMag.sy(hv.db)]);
        phPts.push([plotPh.sx(f), plotPh.sy(hv.ph)]);
      }

      // Draw Magnitude curves & pole/zero markers
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxMag.x, boxMag.y, boxMag.w, boxMag.h);
      ctx.clip();

      // 0 dB line
      var y0db = plotMag.sy(0);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.50)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxMag.x, y0db); ctx.lineTo(boxMag.x + boxMag.w, y0db);
      ctx.stroke();

      // UGF vertical dashed line
      var xUgf = plotMag.sx(m.ugf);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.55)";
      ctx.beginPath();
      ctx.moveTo(xUgf, boxMag.y); ctx.lineTo(xUgf, boxMag.y + boxMag.h);
      ctx.stroke();
      ctx.setLineDash([]);

      strokeCurve(ctx, magPts, COL.blue, 2.3);

      // Labeled pole / zero markers with horizontal anti-overlap
      var pzItems = [];
      if (m.fp1 >= 1e2 && m.fp1 <= 1e9) pzItems.push({ pos: plotMag.sx(m.fp1), f: m.fp1, lbl: "p1", col: COL.teal });
      if (m.fp2 >= 1e2 && m.fp2 <= 1e9) pzItems.push({ pos: plotMag.sx(m.fp2), f: m.fp2, lbl: "p2", col: COL.amber });
      if (isFinite(m.fz) && m.fz >= 1e2 && m.fz <= 1e9) {
        pzItems.push({ pos: plotMag.sx(m.fz), f: m.fz, lbl: m.zSign === "RHP" ? "z(RHP)" : "z(LHP)", col: m.zSign === "RHP" ? COL.coral : COL.green });
      }
      for (var pi = 0; pi < pzItems.length; pi++) {
        var pz = pzItems[pi];
        var pxy = plotMag.syClamped(m.evalH(pz.f).db);
        drawDot(ctx, plotMag.sx(pz.f), pxy, 3.6, pz.col);
      }
      spread1D(pzItems, 36, boxMag.x + 18, boxMag.x + boxMag.w - 22);
      for (var pj = 0; pj < pzItems.length; pj++) {
        drawBadge(ctx, pzItems[pj].lbl, pzItems[pj].pos, boxMag.y + 12, boxMag, {
          color: pzItems[pj].col, border: pzItems[pj].col, mono: true, fs: 8.5, px: 3.5, py: 1.5
        });
      }
      drawDot(ctx, xUgf, y0db, 4.5, COL.gold, "rgba(247, 217, 111, 0.28)");
      ctx.restore();

      // Draw Phase curve, -180 danger line & PM bracket arrow
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxPh.x, boxPh.y, boxPh.w, boxPh.h);
      ctx.clip();

      var y180 = plotPh.sy(-180);
      ctx.strokeStyle = "rgba(240, 98, 98, 0.72)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxPh.x, y180); ctx.lineTo(boxPh.x + boxPh.w, y180);
      ctx.stroke();

      // UGF vertical line continued into phase panel
      ctx.strokeStyle = "rgba(247, 217, 111, 0.55)";
      ctx.beginPath();
      ctx.moveTo(xUgf, boxPh.y); ctx.lineTo(xUgf, boxPh.y + boxPh.h);
      ctx.stroke();
      ctx.setLineDash([]);

      strokeCurve(ctx, phPts, COL.lavender, 2.2);

      // Phase Margin vertical arrow from -180 to phase(UGF)
      var phAtUgf = m.evalH(m.ugf).ph;
      var yPhU = plotPh.syClamped(phAtUgf);
      ctx.strokeStyle = pmColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xUgf, y180); ctx.lineTo(xUgf, yPhU);
      ctx.stroke();
      drawDot(ctx, xUgf, yPhU, 4.2, pmColor);

      drawBadge(
        ctx,
        "PM=" + fmtNum(m.pm, 1) + "\u00B0",
        xUgf + (xUgf > boxPh.x + boxPh.w * 0.62 ? -42 : 42),
        0.5 * (y180 + yPhU),
        boxPh,
        { color: pmColor, border: pmColor, mono: true, fs: 9.5 }
      );
      ctx.restore();

      // ---- Right Panel: Closed-Loop Unity-Gain Step Response ----
      drawPanelFrame(ctx, pR, L("ユニティゲイン・ステップ応答（時間領域）", "Unity-Gain Step Response (Time Domain)"));

      // Choose clean observation window scaled to closed-loop bandwidth (~300 ns for 10 MHz)
      var tWinNs = clamp(Math.round((3.0e9 / Math.max(m.ugf, 1e6)) / 50) * 50, 100, 1000);
      var boxS = {
        x: pR.x + 38,
        y: pR.y + 38,
        w: pR.w - 48,
        h: pR.h - 38 - 32
      };
      var plotS = createPlot(ctx, boxS, {
        xMin: 0, xMax: tWinNs, yMin: -0.2, yMax: 2.0,
        xTicks: [
          { v: 0, l: "0" },
          { v: Math.round(tWinNs * 0.5), l: Math.round(tWinNs * 0.5) + "ns" },
          { v: tWinNs, l: tWinNs + "ns" }
        ],
        yTicks: [{ v: 0, l: "0" }, { v: 1.0, l: "1.0" }, { v: 1.5, l: "1.5" }, { v: 2.0, l: "2.0" }],
        xLabel: L("時間 [ns]", "Time [ns]"),
        yLabel: "v_out / V_step"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxS.x, boxS.y, boxS.w, boxS.h);
      ctx.clip();

      // Ideal step target = 1.0 dashed line
      var yOneS = plotS.sy(1.0);
      ctx.strokeStyle = "rgba(155, 162, 171, 0.55)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxS.x, yOneS); ctx.lineTo(boxS.x + boxS.w, yOneS);
      ctx.stroke();
      ctx.setLineDash([]);

      var stPts = [];
      var peak = 0;
      var NS = 180;
      for (var si = 0; si <= NS; si++) {
        var tNs = (tWinNs * si) / NS;
        var yVal = m.stepResponse(tNs * 1e-9);
        if (yVal > peak) peak = yVal;
        stPts.push([plotS.sx(tNs), plotS.syClamped(yVal)]);
      }
      strokeCurve(ctx, stPts, pmColor, 2.3);

      var ovPct = Math.max(0, (peak - 1) * 100);
      drawBadge(
        ctx,
        L("オーバーシュート ", "Overshoot ") + fmtNum(ovPct, 1) + "%",
        boxS.x + boxS.w - 64,
        boxS.y + 14,
        boxS,
        { color: pmColor, border: pmColor, mono: true, fs: 9 }
      );
      ctx.restore();

      // Status & 6 Metrics
      var pmState, pmTag;
      if (m.pm >= 60) {
        pmState = "ok";
        pmTag = L("◎ 安定", "\u25CE Stable");
      } else if (m.pm >= 45) {
        pmState = "warn";
        pmTag = L("△ リンギング", "Ringing");
      } else {
        pmState = "bad";
        pmTag = L("× 発振", "\u00D7 Unstable");
      }
      var fzStr = isFinite(m.fz) && m.fz < 1e11
        ? fmtFreq(m.fz) + " (" + m.zSign + ")"
        : "\u221E (" + L("消去", "Cancelled") + ")";

      ui.renderMetrics([
        { label: L("DC 利得", "DC Gain"), value: fmtNum(m.dcDb, 1) + " dB" },
        { label: "UGF", value: fmtFreq(m.ugf) },
        { label: L("位相余裕 PM", "Phase Margin"), value: fmtNum(m.pm, 1) + "\u00B0 " + pmTag, state: pmState },
        { label: "f_p1", value: fmtFreq(m.fp1) },
        { label: "f_p2", value: fmtFreq(m.fp2) },
        { label: "f_z", value: fzStr, state: m.zSign === "LHP" || m.zSign === "INF" ? "ok" : "" }
      ]);

      // Dynamic physical note
      if (m.pm < 25) {
        ui.noteEl.textContent = L(
          "⚠ 位相余裕が " + fmtNum(m.pm, 1) + "° と壊滅的に低く、ユニティゲイン帰還で激しく発振します！ C_c を増やして極 p1 と p2 を左右に引き離す（ポールスプリット）必要があります。",
          "Warning: Phase margin collapsed to " + fmtNum(m.pm, 1) + "\u00B0—unity-gain feedback rings violently! Increase C_c to split p1 and p2 apart (pole splitting)."
        );
      } else if (m.pm < 60) {
        ui.noteEl.textContent = L(
          "△ PM = " + fmtNum(m.pm, 1) + "°（オーバーシュート " + fmtNum(ovPct, 1) + "%）。2段目 g_m6 を上げる（R3→R4 の並列数アップ）か R_z で RHP 零点を消すと 65°–75° へ改善できます。",
          "PM = " + fmtNum(m.pm, 1) + "\u00B0 (overshoot " + fmtNum(ovPct, 1) + "%). Increase stage-2 g_m6 (like SKY130 R3\u2192R4) or add nulling R_z to push PM above 65\u00B0."
        );
      } else if (st.rz >= 1.4) {
        ui.noteEl.textContent = L(
          "◎ ヌリング抵抗 R_z = " + fmtNum(st.rz, 2) + " kΩ（≈ 1/g_m6 = " + fmtNum(1000 / st.gm6, 2) + " kΩ）が RHP 零点の位相遅れを打ち消し、PM = " + fmtNum(m.pm, 1) + "° の極めて滑らかな整定を実現しています！",
          "Nulling resistor R_z = " + fmtNum(st.rz, 2) + " k\u03A9 (\u2248 1/g_m6 = " + fmtNum(1000 / st.gm6, 2) + " k\u03A9) cancels the RHP zero, pushing PM to " + fmtNum(m.pm, 1) + "\u00B0 with silky step settling!"
        );
      } else {
        ui.noteEl.textContent = L(
          "◎ ミラー補償によるポールスプリット（f_p1 = " + fmtFreq(m.fp1) + " / f_p2 = " + fmtFreq(m.fp2) + "）で DC " + fmtNum(m.dcDb, 1) + " dB・UGF " + fmtFreq(m.ugf) + "・PM " + fmtNum(m.pm, 1) + "° の安定した応答を達成！",
          "Pole splitting (f_p1 = " + fmtFreq(m.fp1) + ", f_p2 = " + fmtFreq(m.fp2) + ") delivers stable DC " + fmtNum(m.dcDb, 1) + " dB, UGF " + fmtFreq(m.ugf) + ", and PM " + fmtNum(m.pm, 1) + "\u00B0."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // 5. Registry & Auto-Boot
  // ===========================================================================
  var DEMOS = {
    cs_amp_lab:      mountCsAmpLab,
    amp3_compare:    mountAmp3Compare,
    cascode_lab:     mountCascodeLab,
    diff_pair_lab:   mountDiffPairLab,
    opamp_fb_lab:    mountOpampFbLab,
    noise_psd_lab:   mountNoisePsdLab,
    miller_bode_lab: mountMillerBodeLab
  };

  function mountOne(host) {
    if (!host || !host.getAttribute) return false;
    var id = host.getAttribute("data-zdemo");
    var fn = DEMOS[id];
    if (!fn) return false;
    var preset = host.getAttribute("data-preset") || "";
    var EN = isEn();
    fn(host, preset, EN);
    host.setAttribute("data-zdemo-mounted", "1");
    return true;
  }

  function mountAll(rootNode) {
    var scope = rootNode || (typeof document !== "undefined" ? document : null);
    if (!scope || !scope.querySelectorAll) return 0;
    var hosts = scope.querySelectorAll(".z-demo-card[data-zdemo]");
    var count = 0;
    for (var i = 0; i < hosts.length; i++) {
      if (mountOne(hosts[i])) count++;
    }
    return count;
  }

  function boot() {
    mountAll();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot);
    } else {
      boot();
    }
  }

  var api = { DEMOS: DEMOS, mountOne: mountOne, mountAll: mountAll };
  if (root) root.ZAnalogDemos = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

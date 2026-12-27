/* ============================================================================
 * ずんだもんと学ぶアナログ回路 — Interactive Analog & Semiconductor Lab Suite (Ext 2)
 * Zero-dependency, bilingual (JA / EN), HiDPI Canvas2D, responsive (340px–740px+)
 *
 * Host markup:
 *   <div class="z-demo-card" data-zdemo="DEMO_ID" data-preset="OPTIONAL_PRESET">
 *     ... <div class="z-demo-mount"></div> ...
 *   </div>
 *
 * Supported DEMO_IDs:
 *   1. spole_bode_lab    (Ep 11 — s-Plane Pole-Zero Explorer & LHP vs RHP Zero)
 *   2. sky130_sizer_lab  (Ep 12 — SKY130 2-Stage Op-Amp M1–M8 Sizing & Headroom)
 *   3. transistor_3d_lab (Ex 01 — Planar vs FinFET vs GAA Electrostatic & DIBL)
 *   4. roofline_hbm_lab  (Ex 02 — AI Roofline Model & Memory Wall Explorer)
 * ============================================================================ */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Oscilloscope Color Palette & Typography (Matches analog_demos.js 100%)
  // ---------------------------------------------------------------------------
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
  // 2. Numeric, Formatting & Math Helpers
  // ---------------------------------------------------------------------------
  function fin(v, dflt) {
    return (typeof v === "number" && isFinite(v)) ? v : (dflt === undefined ? 0 : dflt);
  }

  function clamp(v, lo, hi) {
    v = fin(v, lo);
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function isEn() {
    if (typeof document === "undefined" || !document.documentElement) return false;
    return String(document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  }

  function fmtNum(v, digits) {
    digits = digits === undefined ? 2 : digits;
    v = fin(v, 0);
    var eps = 0.5 * Math.pow(10, -digits);
    if (Math.abs(v) < eps) v = 0;
    return v.toFixed(digits).replace("-", "\u2212");
  }

  function fmtSigned(v, digits) {
    digits = digits === undefined ? 1 : digits;
    v = fin(v, 0);
    var eps = 0.5 * Math.pow(10, -digits);
    if (Math.abs(v) < eps) v = 0;
    var s = Math.abs(v).toFixed(digits);
    return (v < 0 ? "\u2212" : "+") + s;
  }

  function fmtFreq(hz) {
    if (!isFinite(hz) || hz <= 0) return "\u221E";
    if (hz >= 1e9) return fmtNum(hz / 1e9, 2) + " GHz";
    if (hz >= 1e6) return fmtNum(hz / 1e6, hz >= 100e6 ? 0 : (hz >= 10e6 ? 1 : 2)) + " MHz";
    if (hz >= 1e3) return fmtNum(hz / 1e3, hz >= 100e3 ? 0 : (hz >= 10e3 ? 1 : 2)) + " kHz";
    return fmtNum(hz, hz >= 100 ? 0 : 1) + " Hz";
  }

  function fmtCurrent(amp) {
    amp = Math.abs(fin(amp, 0));
    if (amp >= 1e-3) return fmtNum(amp * 1e3, 2) + " mA";
    if (amp >= 1e-6) return fmtNum(amp * 1e6, amp >= 100e-6 ? 0 : 1) + " \u00B5A";
    if (amp >= 1e-9) return fmtNum(amp * 1e9, amp >= 100e-9 ? 0 : 1) + " nA";
    return fmtNum(amp * 1e12, amp >= 100e-12 ? 0 : 1) + " pA";
  }

  function fmtSci(val) {
    val = fin(val, 0);
    if (val <= 0) return "0";
    if (val < 1000) return fmtNum(val, val >= 100 ? 0 : 1);
    var exp = Math.floor(Math.log10(val));
    var mant = val / Math.pow(10, exp);
    var supMap = { "0": "\u2070", "1": "\u00B9", "2": "\u00B2", "3": "\u00B3", "4": "\u2074",
                   "5": "\u2075", "6": "\u2076", "7": "\u2077", "8": "\u2078", "9": "\u2079", "-": "\u207B" };
    var es = String(exp).split("").map(function (c) { return supMap[c] || c; }).join("");
    return fmtNum(mant, 1) + "\u00D710" + es;
  }

  function fmtBw(gbs) {
    gbs = fin(gbs, 0);
    if (gbs >= 1000) return fmtNum(gbs / 1000, gbs >= 10000 ? 1 : 2) + " TB/s";
    return fmtNum(gbs, gbs >= 100 ? 0 : 1) + " GB/s";
  }

  function logMap(u01, lo, hi) {
    return lo * Math.pow(hi / lo, clamp(u01, 0, 1));
  }

  function logUnmap(val, lo, hi) {
    return clamp(Math.log(Math.max(val, lo) / lo) / Math.log(hi / lo), 0, 1);
  }

  function bisect(fn, lo, hi, iters) {
    iters = iters || 60;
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

  function splitTwoPanels(W, H, stacked, ratioLeft, ratioTop) {
    var pad = 10;
    var gap = stacked ? 10 : 12;
    if (stacked) {
      var tf = ratioTop || 0.48;
      var h1 = Math.round((H - 2 * pad - gap) * tf);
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
    r = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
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
    if (maxW <= 10) return "";
    if (measureW(ctx, str) <= maxW) return str;
    var out = str;
    while (out.length > 2 && measureW(ctx, out + "\u2026") > maxW) {
      out = out.slice(0, -1);
    }
    return out + "\u2026";
  }

  function drawPanelFrame(ctx, p, title, rightReserve) {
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
      var avail = p.w - 18 - (rightReserve || 0);
      ctx.fillText(truncateText(ctx, title, avail), p.x + 10, p.y + 7);
      ctx.restore();
    }
  }

  function drawTextClamped(ctx, text, x, y, bounds, opts) {
    opts = opts || {};
    var fs = opts.fs || 10;
    var font = (opts.weight ? opts.weight + " " : "") + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = opts.color || COL.fg;
    ctx.textBaseline = opts.baseline || "middle";
    var align = opts.align || "left";
    var pad = opts.pad !== undefined ? opts.pad : 3;
    var maxW = Math.max(20, bounds.w - pad * 2);
    var txt = truncateText(ctx, text, maxW);
    var tw = measureW(ctx, txt);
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
    ctx.fillText(txt, tx, ty);
    ctx.restore();
  }

  function rectsOverlap(a, b, pad) {
    pad = pad || 2;
    return !(a.x + a.w + pad <= b.x || b.x + b.w + pad <= a.x ||
             a.y + a.h + pad <= b.y || b.y + b.h + pad <= a.y);
  }

  function drawBadge(ctx, text, cx, cy, bounds, opts, placedRects) {
    opts = opts || {};
    var fs = opts.fs || 9.5;
    var px = opts.px !== undefined ? opts.px : 5;
    var py = opts.py !== undefined ? opts.py : 2.5;
    ctx.save();
    ctx.font = "700 " + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    var maxTxtW = Math.max(24, bounds.w - px * 2 - 6);
    var txt = truncateText(ctx, text, maxTxtW);
    var tw = measureW(ctx, txt);
    var bw = tw + px * 2;
    var bh = fs + py * 2;
    var bx = clamp(fin(cx, bounds.x) - bw * 0.5, bounds.x + 2, bounds.x + bounds.w - bw - 2);
    var by = clamp(fin(cy, bounds.y) - bh * 0.5, bounds.y + 2, bounds.y + bounds.h - bh - 2);

    if (placedRects && placedRects.length > 0) {
      var cand = [
        [bx, by],
        [bx, by - bh - 5],
        [bx, by + bh + 5],
        [bx - bw - 6, by],
        [bx + bw + 6, by],
        [bx, by - (bh + 5) * 2],
        [bx, by + (bh + 5) * 2],
        [bounds.x + bounds.w - bw - 4, bounds.y + 4],
        [bounds.x + 4, bounds.y + 4],
        [bounds.x + bounds.w - bw - 4, bounds.y + bounds.h - bh - 4],
        [bounds.x + 4, bounds.y + bounds.h - bh - 4]
      ];
      for (var ci = 0; ci < cand.length; ci++) {
        var tx = clamp(cand[ci][0], bounds.x + 2, bounds.x + bounds.w - bw - 2);
        var ty = clamp(cand[ci][1], bounds.y + 2, bounds.y + bounds.h - bh - 2);
        var rTry = { x: tx, y: ty, w: bw, h: bh };
        var hit = false;
        for (var pi = 0; pi < placedRects.length; pi++) {
          if (rectsOverlap(rTry, placedRects[pi], 2)) { hit = true; break; }
        }
        if (!hit) { bx = tx; by = ty; break; }
      }
    }

    roundRect(ctx, bx, by, bw, bh, 4);
    ctx.fillStyle = opts.bg || "rgba(22, 24, 29, 0.92)";
    ctx.fill();
    if (opts.border !== false) {
      ctx.strokeStyle = opts.border || opts.color || COL.edge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = opts.color || COL.fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(txt, bx + bw * 0.5, by + bh * 0.5 + 0.5);
    ctx.restore();
    var rect = { x: bx, y: by, w: bw, h: bh };
    if (placedRects) placedRects.push(rect);
    return rect;
  }

  function drawLegendRow(ctx, items, x, y, maxW) {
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
      ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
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

  function drawArrowHead(ctx, x1, y1, x2, y2, size, color) {
    var ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(ang - 0.45), y2 - size * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - size * Math.cos(ang + 0.45), y2 - size * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function spread1D(items, minGap, lo, hi) {
    if (items.length <= 1) return items;
    var sorted = items.slice().sort(function (a, b) { return a.pos - b.pos; });
    for (var iter = 0; iter < 14; iter++) {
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

    ctx.save();
    ctx.fillStyle = COL.bg;
    ctx.fillRect(box.x, box.y, box.w, box.h);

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

    var yTicks = cfg.yTicks || [];
    var lastYLabelY = 1e9;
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
      if (Math.abs(py - lastYLabelY) >= 13) {
        ctx.fillStyle = COL.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yl, box.x - 5, py);
        lastYLabelY = py;
      }
    }

    ctx.strokeStyle = COL.axis;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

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
  var uidCounter = 1000;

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
    var extraRow = null;
    var slidersBox = el("div", "z-demo-sliders", controls);
    var canvasWrap = el("div", "z-demo-canvas-wrap", mount);
    var canvas = el("canvas", "z-demo-canvas", canvasWrap);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", EN ? spec.titleEn : spec.titleJa);
    var metricsGrid = el("div", "z-demo-metrics", mount);
    var noteEl = el("div", "z-demo-note", mount);
    noteEl.setAttribute("aria-live", "polite");

    function ensureExtraRow() {
      if (!extraRow) {
        extraRow = el("div", "z-demo-presets");
        controls.insertBefore(extraRow, slidersBox);
      }
      return extraRow;
    }

    function addButton(label, onClick, isActive, rowIdx) {
      var parentRow = rowIdx === 2 ? ensureExtraRow() : presetsRow;
      var b = el("button", "z-demo-btn" + (isActive ? " is-active" : ""), parentRow, label);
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
      var id = "zd2-" + (++uidCounter);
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
        get: function () { return Number(inp.value); }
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
  // WIDGET 1: spole_bode_lab (Ep 11 — s-Plane Pole-Zero & LHP vs RHP Zero)
  // ===========================================================================
  function mountSpoleBodeLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "複素 s 平面（極・零点）＆ LHP vs RHP 零点 ボード線図シミュレータ",
      titleEn: "s-Plane Pole-Zero Explorer & LHP vs RHP Zero Bode Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      close:    { zMode: "none", fp1: 300e3, fp2: 3e6,  fz: 30e6, a0db: 60 },
      rhp_trap: { zMode: "rhp",  fp1: 10e3,  fp2: 25e6, fz: 15e6, a0db: 60 },
      lhp_comp: { zMode: "lhp",  fp1: 20e3,  fp2: 12e6, fz: 15e6, a0db: 60 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "rhp_trap";
    var st = {
      zMode: PRESETS[initKey].zMode,
      fp1: PRESETS[initKey].fp1,
      fp2: PRESETS[initKey].fp2,
      fz: PRESETS[initKey].fz,
      a0db: PRESETS[initKey].a0db,
      activePreset: initKey
    };

    var zBtns = {};
    var pBtns = {};
    var zModes = [
      ["none", L("零点なし", "No Zero")],
      ["lhp",  L("LHP 零点 (左半平面: +90\u00B0進む\u25CE)", "LHP Zero (Left-Half: +90\u00B0 Lead)")],
      ["rhp",  L("RHP 零点 (右半平面: \u221290\u00B0遅れる\u00D7!)", "RHP Zero (Right-Half: \u221290\u00B0 Lag!)")]
    ];
    var presetDefs = [
      ["close",    L("近接2極 (不安定!)", "Close 2-Pole (Unstable!)")],
      ["rhp_trap", L("RHP 零点の罠", "RHP Zero Trap")],
      ["lhp_comp", L("LHP 零点で補償\u25CE", "LHP Zero Comp.")]
    ];

    function syncBtns() {
      for (var zk in zBtns) ui.setBtnActive(zBtns[zk], st.zMode === zk);
      for (var pk in pBtns) ui.setBtnActive(pBtns[pk], st.activePreset === pk);
    }

    zModes.forEach(function (item) {
      zBtns[item[0]] = ui.addButton(item[1], function () {
        st.zMode = item[0];
        st.activePreset = "";
        syncBtns();
        draw();
      }, st.zMode === item[0], 1);
    });

    presetDefs.forEach(function (item) {
      pBtns[item[0]] = ui.addButton(item[1], function () {
        var pr = PRESETS[item[0]];
        st.zMode = pr.zMode;
        st.fp1 = pr.fp1;
        st.fp2 = pr.fp2;
        st.fz = pr.fz;
        st.a0db = pr.a0db;
        st.activePreset = item[0];
        slFp1.set(logUnmap(st.fp1, 1e3, 1e6));
        slFp2.set(logUnmap(st.fp2, 1e6, 200e6));
        slFz.set(logUnmap(st.fz, 1e6, 300e6));
        slA0.set(st.a0db);
        syncBtns();
        draw();
      }, st.activePreset === item[0], 2);
    });

    var slFp1 = ui.addSlider({
      label: L("第1極 f_p1", "Pole 1 f_p1"),
      min: 0, max: 1, step: 0.005, value: logUnmap(st.fp1, 1e3, 1e6),
      fmt: function (u) { return fmtFreq(logMap(u, 1e3, 1e6)); },
      onInput: function (u) { st.fp1 = logMap(u, 1e3, 1e6); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slFp2 = ui.addSlider({
      label: L("第2極 f_p2", "Pole 2 f_p2"),
      min: 0, max: 1, step: 0.005, value: logUnmap(st.fp2, 1e6, 200e6),
      fmt: function (u) { return fmtFreq(logMap(u, 1e6, 200e6)); },
      onInput: function (u) { st.fp2 = logMap(u, 1e6, 200e6); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slFz = ui.addSlider({
      label: L("零点 f_z", "Zero f_z"),
      min: 0, max: 1, step: 0.005, value: logUnmap(st.fz, 1e6, 300e6),
      fmt: function (u) { return fmtFreq(logMap(u, 1e6, 300e6)); },
      onInput: function (u) { st.fz = logMap(u, 1e6, 300e6); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slA0 = ui.addSlider({
      label: L("DC 利得 A_0", "DC Gain A_0"),
      min: 40, max: 80, step: 1, value: st.a0db,
      fmt: function (v) { return fmtNum(v, 0) + " dB"; },
      onInput: function (v) { st.a0db = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function evalTransfer() {
      var aLin = Math.pow(10, st.a0db / 20);
      var fp1 = st.fp1, fp2 = st.fp2, fz = st.fz, zm = st.zMode;

      function evalNoZ(f) {
        var d1 = Math.hypot(1, f / fp1);
        var d2 = Math.hypot(1, f / fp2);
        var mag = aLin / (d1 * d2);
        var db = 20 * Math.log10(Math.max(mag, 1e-12));
        var ph = (-Math.atan(f / fp1) - Math.atan(f / fp2)) * (180 / Math.PI);
        return { mag: mag, db: db, ph: ph };
      }

      function evalH(f) {
        var base = evalNoZ(f);
        if (zm === "none") return { mag: base.mag, db: base.db, ph: base.ph, zPh: 0 };
        var numMag = Math.hypot(1, f / fz);
        var zPh = (zm === "lhp" ? 1 : -1) * Math.atan(f / fz) * (180 / Math.PI);
        var mag = base.mag * numMag;
        var db = 20 * Math.log10(Math.max(mag, 1e-12));
        return { mag: mag, db: db, ph: base.ph + zPh, zPh: zPh };
      }

      var ugfLog = bisect(function (lf) {
        return evalH(Math.pow(10, lf)).db;
      }, 2, 12, 64);
      var ugf = Math.pow(10, ugfLog);
      var atUgf = evalH(ugf);
      var pm = 180 + atUgf.ph;

      return { evalNoZ: evalNoZ, evalH: evalH, ugf: ugf, pm: pm, zPhUgf: atUgf.zPh, phUgf: atUgf.ph };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 345, 620);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.40, 0.40);
      var pL = panels[0], pR = panels[1];

      var m = evalTransfer();
      var pmColor = m.pm >= 60 ? COL.green : (m.pm >= 30 ? COL.amber : COL.red);
      var zCol = st.zMode === "lhp" ? COL.green : (st.zMode === "rhp" ? COL.red : COL.muted);

      // ---- Left Panel: Complex s-Plane (Pseudo-Log Signed Real Axis) ----
      drawPanelFrame(ctx, pL, L("複素 s 平面（極 \u00D7 / 零点 \u25CB）", "Complex s-Plane (Poles \u00D7 / Zero \u25CB)"));

      var sBox = {
        x: pL.x + 12,
        y: pL.y + 28,
        w: pL.w - 24,
        h: pL.h - 28 - 32
      };
      var cx = sBox.x + sBox.w * 0.5;
      var cy = sBox.y + sBox.h * 0.50;
      var halfW = sBox.w * 0.5 - 6;
      var fRefLo = 300;
      var fRefHi = 5e8;
      var logSpan = Math.log10(fRefHi / fRefLo);

      function mapSigma(fSigned) {
        if (fSigned === 0) return cx;
        var a = Math.abs(fSigned);
        var u = clamp(Math.log10(Math.max(a, fRefLo) / fRefLo) / logSpan, 0, 1);
        return cx + (fSigned < 0 ? -1 : 1) * u * halfW;
      }

      // LHP green tint & RHP red danger tint
      ctx.save();
      ctx.fillStyle = "rgba(139, 195, 74, 0.08)";
      ctx.fillRect(sBox.x, sBox.y, sBox.w * 0.5, sBox.h);
      ctx.fillStyle = "rgba(240, 98, 98, 0.11)";
      ctx.fillRect(cx, sBox.y, sBox.w * 0.5, sBox.h);

      // Subtle vertical pseudo-log grid lines
      var sTicks = [
        { f: -1e8, l: "\u2212100M" },
        { f: -1e6, l: "\u22121M" },
        { f: -1e4, l: "\u221210k" },
        { f: 0,    l: "0" },
        { f: 1e4,  l: "+10k" },
        { f: 1e6,  l: "+1M" },
        { f: 1e8,  l: "+100M" }
      ];
      ctx.font = "500 8.5px " + FONT_MONO;
      var lastTickRight = -1e9;
      for (var ti = 0; ti < sTicks.length; ti++) {
        var tk = sTicks[ti];
        var tx = Math.round(mapSigma(tk.f)) + 0.5;
        ctx.strokeStyle = tk.f === 0 ? COL.axis : COL.grid;
        ctx.lineWidth = tk.f === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(tx, sBox.y); ctx.lineTo(tx, sBox.y + sBox.h);
        ctx.stroke();

        var tw = measureW(ctx, tk.l);
        var lx = clamp(tx, sBox.x + tw * 0.5, sBox.x + sBox.w - tw * 0.5);
        if (lx - tw * 0.5 >= lastTickRight + 5) {
          ctx.fillStyle = tk.f === 0 ? COL.fg : COL.muted;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillText(tk.l, lx, sBox.y + sBox.h + 4);
          lastTickRight = lx + tw * 0.5;
        }
      }

      // Real sigma axis
      ctx.strokeStyle = COL.axis;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sBox.x, Math.round(cy) + 0.5);
      ctx.lineTo(sBox.x + sBox.w, Math.round(cy) + 0.5);
      ctx.stroke();

      // Box border
      ctx.strokeStyle = COL.edge;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sBox.x + 0.5, sBox.y + 0.5, sBox.w - 1, sBox.h - 1);

      // LHP / RHP zone headers (left & right corners — zero collision)
      drawTextClamped(ctx, L("LHP (安定)", "LHP (Stable)"), sBox.x + 6, sBox.y + 5,
        { x: sBox.x, y: sBox.y, w: sBox.w * 0.46, h: 16 },
        { fs: 9.5, weight: "700", color: COL.green, align: "left", baseline: "top" });
      drawTextClamped(ctx, L("RHP (危険)", "RHP (Danger)"), sBox.x + sBox.w - 6, sBox.y + 5,
        { x: cx + 4, y: sBox.y, w: sBox.w * 0.46, h: 16 },
        { fs: 9.5, weight: "700", color: COL.red, align: "right", baseline: "top" });

      // jw axis label placed safely near top below zone headers
      drawTextClamped(ctx, "j\u03C9", cx + 4, sBox.y + 21,
        { x: cx, y: sBox.y + 18, w: 32, h: 14 },
        { fs: 9, weight: "700", color: COL.fg, mono: true, align: "left", baseline: "top" });

      // Axis caption at bottom right
      drawTextClamped(ctx, L("実部 \u03C3 [Hz 対数]", "Re \u03C3 [log Hz]"), sBox.x + sBox.w, sBox.y + sBox.h + 16,
        { x: sBox.x, y: sBox.y + sBox.h + 14, w: sBox.w, h: 14 },
        { fs: 9, weight: "600", color: COL.muted, align: "right", baseline: "top" });

      // Poles (Blue X markers at -fp1, -fp2)
      var xp1 = mapSigma(-st.fp1);
      var xp2 = mapSigma(-st.fp2);
      function drawPoleX(px, py, col) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(79, 195, 247, 0.22)";
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 5); ctx.lineTo(px + 5, py + 5);
        ctx.moveTo(px + 5, py - 5); ctx.lineTo(px - 5, py + 5);
        ctx.stroke();
        ctx.restore();
      }
      drawPoleX(xp1, cy, COL.blue);
      drawPoleX(xp2, cy, COL.teal);

      // Spread pole badges ABOVE real axis
      var pLabels = [
        { pos: xp1, lbl: "p1", col: COL.blue },
        { pos: xp2, lbl: "p2", col: COL.teal }
      ];
      spread1D(pLabels, 32, sBox.x + 18, cx - 16);
      for (var pli = 0; pli < pLabels.length; pli++) {
        drawBadge(ctx, pLabels[pli].lbl, pLabels[pli].pos, cy - 22, sBox, {
          color: pLabels[pli].col, border: pLabels[pli].col, mono: true, fs: 9, px: 4, py: 1.5
        });
      }

      // Glowing Zero O marker (Green on LHP, Red on RHP) + label BELOW real axis
      if (st.zMode !== "none") {
        var zSigned = st.zMode === "lhp" ? -st.fz : st.fz;
        var xz = mapSigma(zSigned);
        ctx.save();
        ctx.beginPath();
        ctx.arc(xz, cy, 11, 0, Math.PI * 2);
        ctx.fillStyle = st.zMode === "lhp" ? "rgba(139, 195, 74, 0.26)" : "rgba(240, 98, 98, 0.28)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(xz, cy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = COL.bg;
        ctx.fill();
        ctx.strokeStyle = zCol;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();

        var zTxt = st.zMode === "lhp"
          ? L("z (LHP +90\u00B0)", "z (LHP +90\u00B0)")
          : L("z (RHP \u221290\u00B0!)", "z (RHP \u221290\u00B0!)");
        drawBadge(ctx, zTxt, xz, cy + 24, sBox, {
          color: zCol, border: zCol, mono: true, fs: 9, px: 4.5, py: 2
        });
      } else {
        drawBadge(ctx, L("零点なし (2極のみ)", "No Zero (2-Pole Only)"), cx, cy + 26, sBox, {
          color: COL.muted, border: COL.edge, fs: 9, px: 6, py: 2
        });
      }
      ctx.restore();

      // ---- Right Panel: Dual Bode Plot (Top: Magnitude dB, Bottom: Phase deg) ----
      drawPanelFrame(ctx, pR, L("ボード線図（上: 利得 dB ／ 下: 位相 deg）", "Bode Plot (Top: Gain dB / Bottom: Phase deg)"));

      var legEnd = drawLegendRow(ctx, [
        { label: L("現在 (実線)", "Active (Solid)"), color: COL.blue, w: 2.2 },
        { label: L("零点なし基準", "No-Zero Ref"), color: COL.muted, w: 1.5, dash: [4, 3] },
        { label: st.zMode === "lhp" ? L("LHP 位相進み", "LHP Lead")
               : (st.zMode === "rhp" ? L("RHP 位相遅れ", "RHP Lag")
               : L("位相曲線", "Phase")),
          color: st.zMode === "none" ? COL.lavender : zCol, w: 2.2 }
      ], pR.x + 10, pR.y + 26, pR.w - 20);

      var innerTop = legEnd + 14;
      var innerBot = pR.y + pR.h - 28;
      var innerH = Math.max(120, innerBot - innerTop);
      var gapY = 18;
      var magH = Math.round((innerH - gapY) * 0.50);
      var phH = innerH - gapY - magH;

      var xTicksB = pR.w < 330
        ? [{ v: 1e2, l: "100" }, { v: 1e4, l: "10k" }, { v: 1e6, l: "1M" }, { v: 1e8, l: "100M" }, { v: 1e9, l: "1G" }]
        : [
            { v: 1e2, l: "100" }, { v: 1e3, l: "1k" }, { v: 1e4, l: "10k" }, { v: 1e5, l: "100k" },
            { v: 1e6, l: "1M" }, { v: 1e7, l: "10M" }, { v: 1e8, l: "100M" }, { v: 1e9, l: "1G" }
          ];

      var boxMag = { x: pR.x + 40, y: innerTop, w: pR.w - 50, h: magH };
      var plotMag = createPlot(ctx, boxMag, {
        xLog: true, xMin: 1e2, xMax: 1e9, yMin: -30, yMax: 90,
        xTicks: xTicksB, hideXLabels: true,
        yTicks: [{ v: -20, l: "\u221220" }, { v: 0, l: "0" }, { v: 40, l: "40" }, { v: 80, l: "80" }],
        yLabel: "dB"
      });

      var boxPh = { x: pR.x + 40, y: innerTop + magH + gapY, w: pR.w - 50, h: phH };
      var plotPh = createPlot(ctx, boxPh, {
        xLog: true, xMin: 1e2, xMax: 1e9, yMin: -255, yMax: 20,
        xTicks: xTicksB,
        yTicks: [{ v: -240, l: "\u2212240" }, { v: -180, l: "\u2212180" }, { v: -90, l: "\u221290" }, { v: 0, l: "0" }],
        xLabel: "f [Hz]", yLabel: "deg"
      });

      var magPts = [], magRefPts = [], phPts = [], phRefPts = [];
      var N = 160;
      for (var i = 0; i <= N; i++) {
        var f = logMap(i / N, 1e2, 1e9);
        var hx = plotMag.sx(f);
        var hv = m.evalH(f);
        var hr = m.evalNoZ(f);
        magPts.push([hx, plotMag.sy(hv.db)]);
        magRefPts.push([hx, plotMag.sy(hr.db)]);
        phPts.push([hx, plotPh.sy(hv.ph)]);
        phRefPts.push([hx, plotPh.sy(hr.ph)]);
      }

      // Magnitude subplot
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxMag.x, boxMag.y, boxMag.w, boxMag.h);
      ctx.clip();

      var y0db = plotMag.sy(0);
      var xUgf = plotMag.sx(clamp(m.ugf, 1e2, 1e9));
      ctx.strokeStyle = "rgba(247, 217, 111, 0.50)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxMag.x, y0db); ctx.lineTo(boxMag.x + boxMag.w, y0db);
      ctx.moveTo(xUgf, boxMag.y); ctx.lineTo(xUgf, boxMag.y + boxMag.h);
      ctx.stroke();
      ctx.setLineDash([]);

      if (st.zMode !== "none") {
        strokeCurve(ctx, magRefPts, "rgba(155, 162, 171, 0.55)", 1.5, [4, 3]);
      }
      strokeCurve(ctx, magPts, COL.blue, 2.3);

      // Pole/Zero dots & spread pills along top
      var pzItems = [
        { pos: plotMag.sx(st.fp1), f: st.fp1, lbl: "p1", col: COL.blue },
        { pos: plotMag.sx(st.fp2), f: st.fp2, lbl: "p2", col: COL.teal }
      ];
      if (st.zMode !== "none") {
        pzItems.push({ pos: plotMag.sx(st.fz), f: st.fz, lbl: st.zMode === "lhp" ? "z(LHP)" : "z(RHP)", col: zCol });
      }
      for (var pi = 0; pi < pzItems.length; pi++) {
        var pz = pzItems[pi];
        drawDot(ctx, plotMag.sx(pz.f), plotMag.syClamped(m.evalH(pz.f).db), 3.4, pz.col);
      }
      spread1D(pzItems, 44, boxMag.x + 22, boxMag.x + boxMag.w - 24);
      for (var pj = 0; pj < pzItems.length; pj++) {
        drawBadge(ctx, pzItems[pj].lbl, pzItems[pj].pos, boxMag.y + 11, boxMag, {
          color: pzItems[pj].col, border: pzItems[pj].col, mono: true, fs: 8.5, px: 3.5, py: 1.5
        });
      }
      if (m.ugf >= 1e2 && m.ugf <= 1e9) {
        drawDot(ctx, xUgf, y0db, 4.3, COL.gold, "rgba(247, 217, 111, 0.28)");
      }
      ctx.restore();

      // Phase subplot
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxPh.x, boxPh.y, boxPh.w, boxPh.h);
      ctx.clip();

      // Shaded phase delta band between No-Zero reference and active zero curve
      if (st.zMode !== "none") {
        ctx.fillStyle = st.zMode === "lhp" ? "rgba(139, 195, 74, 0.16)" : "rgba(240, 98, 98, 0.18)";
        ctx.beginPath();
        for (var si = 0; si <= N; si++) {
          if (si === 0) ctx.moveTo(phPts[si][0], phPts[si][1]);
          else ctx.lineTo(phPts[si][0], phPts[si][1]);
        }
        for (var sj = N; sj >= 0; sj--) {
          ctx.lineTo(phRefPts[sj][0], phRefPts[sj][1]);
        }
        ctx.closePath();
        ctx.fill();
        strokeCurve(ctx, phRefPts, "rgba(155, 162, 171, 0.62)", 1.5, [4, 3]);
      }

      var y180 = plotPh.sy(-180);
      ctx.strokeStyle = "rgba(240, 98, 98, 0.72)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(boxPh.x, y180); ctx.lineTo(boxPh.x + boxPh.w, y180);
      ctx.stroke();

      ctx.strokeStyle = "rgba(247, 217, 111, 0.52)";
      ctx.beginPath();
      ctx.moveTo(xUgf, boxPh.y); ctx.lineTo(xUgf, boxPh.y + boxPh.h);
      ctx.stroke();
      ctx.setLineDash([]);

      strokeCurve(ctx, phPts, st.zMode === "none" ? COL.lavender : zCol, 2.3);

      // PM bracket at UGF
      var yPhU = plotPh.syClamped(m.phUgf);
      ctx.strokeStyle = pmColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xUgf, y180); ctx.lineTo(xUgf, yPhU);
      ctx.stroke();
      drawDot(ctx, xUgf, yPhU, 4.2, pmColor);

      var pmBx = xUgf > boxPh.x + boxPh.w * 0.58 ? xUgf - 46 : xUgf + 46;
      drawBadge(ctx, "PM=" + fmtNum(m.pm, 1) + "\u00B0", pmBx, 0.5 * (y180 + yPhU), boxPh, {
        color: pmColor, border: pmColor, mono: true, fs: 9.5
      });
      ctx.restore();

      // ---- Metrics (4 cards) ----
      var pmState = m.pm >= 60 ? "ok" : (m.pm >= 30 ? "warn" : "bad");
      var stabText = m.pm >= 60
        ? L("\u25CE 安定", "Stable (OK)")
        : (m.pm >= 30 ? L("\u25B3 リンギング注意", "Ringing Risk") : L("\u00D7 不安定 / 発振!", "Unstable!"));
      var zState = st.zMode === "lhp" ? "ok" : (st.zMode === "rhp" ? "bad" : "");

      ui.renderMetrics([
        { label: "UGF", value: fmtFreq(m.ugf) },
        { label: L("零点の位相影響", "Zero Phase Shift"), value: fmtSigned(m.zPhUgf, 1) + "\u00B0", state: zState },
        { label: L("位相余裕 PM", "Phase Margin PM"), value: fmtNum(m.pm, 1) + "\u00B0", state: pmState },
        { label: L("安定判定", "Stability"), value: stabText, state: pmState }
      ]);

      // Dynamic explanatory note
      if (st.zMode === "rhp") {
        ui.noteEl.textContent = L(
          "RHP 零点（右半平面）は利得を +20 dB/dec 持ち上げつつ位相を " + fmtSigned(m.zPhUgf, 1) + "\u00B0 も遅らせる二重の罠！ 同じ周波数 f_z で LHP 零点へ切り替えると、利得曲線は完全に同一のまま位相だけが跳ね上がる様子を確かめよう。",
          "An RHP zero boosts gain (+20 dB/dec) while lagging phase by " + fmtSigned(m.zPhUgf, 1) + "\u00B0\u2014a double stability trap! Switch to LHP Zero at the exact same f_z to see the magnitude stay identical while phase jumps up."
        );
      } else if (st.zMode === "lhp") {
        ui.noteEl.textContent = L(
          "LHP 零点（左半平面）は UGF 付近で " + fmtSigned(m.zPhUgf, 1) + "\u00B0 の位相進みを供給し、第2極 f_p2 の位相遅れを打ち消します（PM = " + fmtNum(m.pm, 1) + "\u00B0）。",
          "The LHP zero injects " + fmtSigned(m.zPhUgf, 1) + "\u00B0 of phase lead near UGF, counteracting pole f_p2 lag and lifting phase margin to PM = " + fmtNum(m.pm, 1) + "\u00B0."
        );
      } else if (m.pm < 30) {
        ui.noteEl.textContent = L(
          "第1極 f_p1 と第2極 f_p2 が近接しているため、0 dB に届く前に位相が \u2212180\u00B0 近くまで落ち込み PM = " + fmtNum(m.pm, 1) + "\u00B0 で不安定になります。極を分離するか LHP 零点で位相を進めてみよう。",
          "Poles f_p1 and f_p2 are too close: phase nears \u2212180\u00B0 before 0 dB (PM = " + fmtNum(m.pm, 1) + "\u00B0). Split the poles apart or enable an LHP zero for phase lead."
        );
      } else {
        ui.noteEl.textContent = L(
          "2極モデル（零点なし）で UGF = " + fmtFreq(m.ugf) + "・PM = " + fmtNum(m.pm, 1) + "\u00B0。上のボタンで LHP / RHP 零点を有効化すると、破線（零点なし）との位相の差が緑／赤の帯で可視化されます。",
          "2-pole baseline (no zero): UGF = " + fmtFreq(m.ugf) + ", PM = " + fmtNum(m.pm, 1) + "\u00B0. Toggle LHP or RHP Zero above to compare the shaded phase lead/lag against the dashed no-zero curve."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // WIDGET 2: sky130_sizer_lab (Ep 12 — SKY130 2-Stage Op-Amp M1–M8 Sizing)
  // ===========================================================================
  function mountSky130SizerLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "SKY130 2段 CMOS オペアンプ（M1\u2013M8）サイジング ＆ 飽和余裕ダッシュボード",
      titleEn: "SKY130 2-Stage CMOS Op-Amp (M1\u2013M8) Sizing & Headroom Dashboard"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      r1:      { L: 0.50, iref: 5.0, m6: 6,  vcm: 0.72 },
      r3:      { L: 0.50, iref: 5.0, m6: 6,  vcm: 0.90 },
      r4:      { L: 0.50, iref: 5.0, m6: 10, vcm: 0.90 },
      short_l: { L: 0.15, iref: 5.0, m6: 10, vcm: 0.90 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "r4";
    var st = {
      L: PRESETS[initKey].L,
      iref: PRESETS[initKey].iref,
      m6: PRESETS[initKey].m6,
      vcm: PRESETS[initKey].vcm,
      activePreset: initKey
    };

    var pBtns = {};
    var presetDefs = [
      ["r1",      L("初期 R1 (m6=6, 低 V_CM)", "Initial R1 (m6=6, Low V_CM)")],
      ["r3",      L("R3 (m6=6, PM\u224860\u00B0)", "R3 (m6=6, PM\u224860\u00B0)")],
      ["r4",      L("最終 R4 (m6=10, 全合格\u25CE)", "Final R4 (m6=10, All Pass)")],
      ["short_l", L("短チャネル L=0.15\u00B5m (利得不足!)", "Short L=0.15\u00B5m (Low Gain!)")]
    ];

    function syncBtns() {
      for (var k in pBtns) ui.setBtnActive(pBtns[k], st.activePreset === k);
    }

    presetDefs.forEach(function (item) {
      pBtns[item[0]] = ui.addButton(item[1], function () {
        var pr = PRESETS[item[0]];
        st.L = pr.L;
        st.iref = pr.iref;
        st.m6 = pr.m6;
        st.vcm = pr.vcm;
        st.activePreset = item[0];
        slL.set(st.L);
        slIref.set(st.iref);
        slM6.set(st.m6);
        slVcm.set(st.vcm);
        syncBtns();
        draw();
      }, st.activePreset === item[0], 1);
    });

    var slL = ui.addSlider({
      label: L("チャネル長 L", "Channel L"),
      min: 0.15, max: 1.00, step: 0.01, value: st.L,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.L = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slIref = ui.addSlider({
      label: L("基準電流 I_ref", "Ref I_ref"),
      min: 2.5, max: 15.0, step: 0.5, value: st.iref,
      fmt: function (v) { return fmtNum(v, 1) + " \u00B5A"; },
      onInput: function (v) { st.iref = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slM6 = ui.addSlider({
      label: L("2段目並列数 m6", "Stage-2 m6"),
      min: 4, max: 16, step: 1, value: st.m6,
      fmt: function (v) { return "m=" + fmtNum(v, 0); },
      onInput: function (v) { st.m6 = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slVcm = ui.addSlider({
      label: L("同相電圧 V_CM", "Common V_CM"),
      min: 0.45, max: 1.55, step: 0.01, value: st.vcm,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vcm = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function evalSky130() {
      // Anchored SKY130 2-stage CMOS parameters (VDD=1.8V, Kn'=233uA/V^2, Kp'=59uA/V^2,
      // Vthn=0.58V, |Vthp|=0.95V at L=0.5um, CL=2.0pF, Cc=0.80pF)
      var Lval = st.L;
      var iref = st.iref;
      var m6 = st.m6;
      var vcm = st.vcm;
      var Cc = 0.80e-12;
      var C2 = (2.00 + 0.015 * m6) * 1e-12; // 2.15 pF at m6=10

      var sI = Math.sqrt(iref / 5.0);
      var vthn = 0.58 - 0.045 * (0.50 - Lval) / 0.35;
      var vthp = 0.95 - 0.065 * (0.50 - Lval) / 0.35;

      var vdsat1 = 0.130 * sI;
      var vdsat5 = 0.152 * sI;
      var vdsat3 = 0.175 * sI;
      var vdsat6 = 0.185 * sI;
      var vdsat7 = 0.155 * sI;

      var vgs1 = vthn + 0.040 * sI;
      var vtail = Math.max(0.01, vcm - vgs1);
      var vd1 = 1.80 - (vthp + 0.090 * sI);

      var m1 = (vd1 - vtail - vdsat1) * 1000;
      var m2 = m1 - 4;
      var m3 = ((1.80 - vd1) - vdsat3) * 1000;
      var m4 = m3 - 8;
      var m5 = (vtail - vdsat5) * 1000;
      var m6m = (0.90 - vdsat6) * 1000;
      var m7m = (0.90 - vdsat7) * 1000;
      var m8m = vthn * 1000;

      var devices = [
        { id: "M1", roleJa: "入力+", roleEn: "In+",  margin: m1 },
        { id: "M2", roleJa: "入力\u2212", roleEn: "In\u2212", margin: m2 },
        { id: "M3", roleJa: "負荷", roleEn: "Load", margin: m3 },
        { id: "M4", roleJa: "負荷", roleEn: "Load", margin: m4 },
        { id: "M5", roleJa: "テール", roleEn: "Tail", margin: m5 },
        { id: "M6", roleJa: "2段P", roleEn: "Stg2P", margin: m6m },
        { id: "M7", roleJa: "2段N", roleEn: "Stg2N", margin: m7m },
        { id: "M8", roleJa: "基準", roleEn: "Bias", margin: m8m }
      ];
      var minMargin = Infinity;
      var worstDev = "M5";
      for (var i = 0; i < devices.length; i++) {
        if (devices[i].margin < minMargin) {
          minMargin = devices[i].margin;
          worstDev = devices[i].id;
        }
      }

      // Tail current & triode degradation when M5 drops out of saturation
      var i5Sat = 2.0 * iref * 0.930; // 9.30 uA at Iref=5 -> SR = 11.6 V/us
      var i5Eff = i5Sat;
      if (vtail < vdsat5) {
        var u = clamp(vtail / Math.max(vdsat5, 0.02), 0.05, 1.0);
        i5Eff = i5Sat * clamp(u * (2 - u), 0.05, 1.0);
      }
      var i6 = m6 * iref;
      var idd = iref + i5Eff + i6 * (1.0 + 0.028 * Math.pow(0.50 / Lval, 0.5));

      // Transconductances
      var gm1 = 55.2 * (iref / 5.0) * Math.sqrt(i5Eff / Math.max(i5Sat, 1e-6));
      var gm6 = 570.0 * (i6 / 50.0);

      // Smooth L-anchored DC gain curve: exact 31.7 dB @ 0.15um, 71.6 dB @ 0.50um, 76.5 dB @ 1.00um
      var dcDb = (79.0890 - 2.5890 * Math.pow(Lval, -1.5324)) - 4.5 * Math.log10(iref / 5.0);
      if (minMargin < 0) {
        dcDb -= Math.min(28.0, Math.abs(minMargin) * 0.18);
      }
      dcDb = Math.max(10, dcDb);

      // UGF, non-dominant pole, RHP zero & Phase Margin
      var ugfHz = (gm1 * 1e-6) / (2 * Math.PI * Cc) * 0.944; // 10.37 MHz at R4
      var fp2Hz = (gm6 * 1e-6) / (2 * Math.PI * C2);
      var fzHz = (gm6 * 1e-6) / (2 * Math.PI * Cc);
      var pmDeg = 90.0
        - Math.atan(ugfHz / fp2Hz) * (180 / Math.PI)
        - Math.atan(ugfHz / fzHz) * (180 / Math.PI)
        - Math.atan(ugfHz / 400e6) * (180 / Math.PI);
      var sr = i5Eff / 0.80; // [V/us]

      // Valid V_CM window bounds
      var vcmMin = vgs1 + vdsat5;
      var vcmMax = vd1 + vgs1 - vdsat1;

      var specs = [
        {
          id: "gain",
          name: L("DC 利得", "DC Gain"),
          target: "\u226560 dB",
          valText: fmtNum(dcDb, 1) + " dB",
          pass: dcDb >= 60.0,
          frac: clamp(dcDb / 85, 0, 1),
          thrLo: 60 / 85, thrHi: 1.0
        },
        {
          id: "ugf",
          name: "UGF",
          target: "8\u201312 MHz",
          valText: fmtNum(ugfHz / 1e6, 1) + " MHz",
          pass: ugfHz >= 8e6 && ugfHz <= 12e6,
          frac: clamp((ugfHz / 1e6) / 24, 0, 1),
          thrLo: 8 / 24, thrHi: 12 / 24
        },
        {
          id: "pm",
          name: L("位相余裕 PM", "Phase Margin"),
          target: "\u226560\u00B0",
          valText: fmtNum(pmDeg, 1) + "\u00B0",
          pass: pmDeg >= 60.0,
          frac: clamp(pmDeg / 90, 0, 1),
          thrLo: 60 / 90, thrHi: 1.0
        },
        {
          id: "idd",
          name: L("総電流 I_DD", "Total I_DD"),
          target: "\u2264100 \u00B5A",
          valText: fmtNum(idd, 1) + " \u00B5A",
          pass: idd <= 100.0,
          frac: clamp(idd / 160, 0, 1),
          thrLo: 0.0, thrHi: 100 / 160
        },
        {
          id: "sr",
          name: L("スルーレート SR", "Slew Rate SR"),
          target: "\u22658 V/\u00B5s",
          valText: fmtNum(sr, 1) + " V/\u00B5s",
          pass: sr >= 8.0,
          frac: clamp(sr / 30, 0, 1),
          thrLo: 8 / 30, thrHi: 1.0
        },
        {
          id: "sat",
          name: L("全8素子飽和", "All 8 Saturated"),
          target: "\u22650 mV",
          valText: fmtSigned(minMargin, 0) + " mV",
          pass: minMargin >= 0,
          frac: clamp((minMargin + 150) / 450, 0, 1),
          thrLo: 150 / 450, thrHi: 1.0
        }
      ];

      var passCount = 0;
      for (var si = 0; si < specs.length; si++) {
        if (specs[si].pass) passCount++;
      }

      return {
        devices: devices, minMargin: minMargin, worstDev: worstDev,
        dcDb: dcDb, ugfMHz: ugfHz / 1e6, fp2MHz: fp2Hz / 1e6, fzMHz: fzHz / 1e6,
        pmDeg: pmDeg, idd: idd, sr: sr, vcmMin: vcmMin, vcmMax: vcmMax,
        specs: specs, passCount: passCount
      };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 345, 640);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.50, 0.50);
      var pL = panels[0], pR = panels[1];

      var r = evalSky130();

      // ---- Left Panel: All 8 Devices M1–M8 Saturation Margin Bars ----
      drawPanelFrame(ctx, pL, L("全 8 素子 飽和余裕 (V_DS \u2212 V_dsat [mV])", "M1\u2013M8 Saturation Margin (V_DS \u2212 V_dsat [mV])"));

      var lblW = pL.w < 330 ? 48 : 66;
      var valW = 54;
      var barX = pL.x + 10 + lblW;
      var barW = Math.max(80, pL.w - 20 - lblW - valW);
      var minM = -200, maxM = 950;
      function sxM(mv) {
        return barX + clamp((mv - minM) / (maxM - minM), 0, 1) * barW;
      }
      var xZero = sxM(0);
      var x50 = sxM(50);

      var areaTop = pL.y + 42;
      var areaBot = pL.y + pL.h - 26;
      var areaH = Math.max(120, areaBot - areaTop);
      var rowH = areaH / 8;

      // Zone backgrounds
      ctx.save();
      ctx.fillStyle = "rgba(240, 98, 98, 0.12)";
      ctx.fillRect(barX, areaTop - 2, xZero - barX, areaH + 4);
      ctx.fillStyle = "rgba(255, 183, 77, 0.08)";
      ctx.fillRect(xZero, areaTop - 2, x50 - xZero, areaH + 4);
      ctx.fillStyle = "rgba(22, 24, 29, 0.55)";
      ctx.fillRect(x50, areaTop - 2, barX + barW - x50, areaH + 4);

      // Header labels above bar zone (non-overlapping)
      drawTextClamped(ctx, L("線形", "Triode"), barX + (xZero - barX) * 0.5, pL.y + 27,
        { x: barX - 6, y: pL.y + 22, w: Math.max(32, xZero - barX + 6), h: 14 },
        { fs: 8.5, weight: "700", color: COL.red, align: "center", baseline: "top" });
      drawTextClamped(ctx, "0mV", xZero + 2, pL.y + 27,
        { x: xZero - 14, y: pL.y + 22, w: 36, h: 14 },
        { fs: 8.5, weight: "700", color: COL.gold, mono: true, align: "left", baseline: "top" });
      drawTextClamped(ctx, L("飽和域 (\u226550mV \u25CE)", "Sat. (\u226550mV)"), barX + barW, pL.y + 27,
        { x: xZero + 32, y: pL.y + 22, w: Math.max(40, barX + barW - xZero - 32), h: 14 },
        { fs: 8.5, weight: "700", color: COL.green, align: "right", baseline: "top" });

      // 0 mV boundary line
      ctx.strokeStyle = COL.gold;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(Math.round(xZero) + 0.5, areaTop - 3);
      ctx.lineTo(Math.round(xZero) + 0.5, areaBot + 3);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw each of M1–M8
      for (var di = 0; di < r.devices.length; di++) {
        var dev = r.devices[di];
        var ry = areaTop + di * rowH;
        var midY = ry + rowH * 0.5;
        var bh = Math.min(13, Math.max(8, rowH - 8));
        var dCol = dev.margin >= 50 ? COL.green : (dev.margin >= 0 ? COL.amber : COL.red);

        // Track
        ctx.fillStyle = COL.gridSub;
        roundRect(ctx, barX, midY - bh * 0.5, barW, bh, 3);
        ctx.fill();

        // Bar from 0 mV
        var xEnd = sxM(dev.margin);
        var bx0 = Math.min(xZero, xEnd);
        var bw0 = Math.max(2.5, Math.abs(xEnd - xZero));
        ctx.fillStyle = dCol;
        roundRect(ctx, bx0, midY - bh * 0.5, bw0, bh, 3);
        ctx.fill();

        // Left label
        var devLbl = pL.w < 330 ? dev.id : (dev.id + " " + (EN ? dev.roleEn : dev.roleJa));
        drawTextClamped(ctx, devLbl, pL.x + 8, midY,
          { x: pL.x + 6, y: ry, w: lblW, h: rowH },
          { fs: 9.5, weight: "700", color: dev.margin < 0 ? COL.red : COL.fg, mono: pL.w < 330, align: "left", baseline: "middle" });

        // Right fixed numeric readout (guaranteed zero overlap)
        var mvTxt = fmtSigned(dev.margin, 0) + "mV";
        drawTextClamped(ctx, mvTxt, pL.x + pL.w - 8, midY,
          { x: barX + barW + 2, y: ry, w: valW, h: rowH },
          { fs: 9, weight: "700", color: dCol, mono: true, align: "right", baseline: "middle" });
      }

      // Bottom V_CM saturation window status
      var vcmOk = st.vcm >= r.vcmMin && st.vcm <= r.vcmMax;
      var vcmMsg = L(
        "飽和 V_CM 範囲: " + fmtNum(r.vcmMin, 2) + "\u2013" + fmtNum(r.vcmMax, 2) + " V（現在 " + fmtNum(st.vcm, 2) + " V）",
        "Sat. V_CM Window: " + fmtNum(r.vcmMin, 2) + "\u2013" + fmtNum(r.vcmMax, 2) + " V (Now " + fmtNum(st.vcm, 2) + " V)"
      );
      drawTextClamped(ctx, vcmMsg, pL.x + pL.w * 0.5, pL.y + pL.h - 11,
        { x: pL.x + 8, y: pL.y + pL.h - 20, w: pL.w - 16, h: 18 },
        { fs: 9, weight: "600", color: vcmOk ? COL.teal : COL.red, align: "center", baseline: "middle" });
      ctx.restore();

      // ---- Right Panel: 6-Spec Verification Dashboard ----
      var scoreCol = r.passCount === 6 ? COL.green : (r.passCount >= 4 ? COL.amber : COL.red);
      drawPanelFrame(ctx, pR, L("6 大仕様 達成ゲージ", "6-Spec Verification"), 78);
      drawBadge(
        ctx,
        r.passCount + "/6 " + (r.passCount === 6 ? "PASS" : "FAIL"),
        pR.x + pR.w - 42, pR.y + 13,
        { x: pR.x + pR.w - 84, y: pR.y + 2, w: 80, h: 22 },
        { color: scoreCol, border: scoreCol, mono: true, fs: 9, px: 5, py: 2 }
      );

      var sTop = pR.y + 34;
      var sBot = pR.y + pR.h - 10;
      var sRowH = (sBot - sTop) / 6;
      var gPadX = 10;
      var gW = pR.w - gPadX * 2;

      for (var gi = 0; gi < r.specs.length; gi++) {
        var sp = r.specs[gi];
        var gy = sTop + gi * sRowH;
        var gCol = sp.pass ? COL.green : COL.red;
        var tagStr = sp.pass ? (EN ? "PASS" : "\u25CE PASS") : (EN ? "FAIL" : "\u00D7 FAIL");

        // Top text line: left = spec name + target, right = live value + status
        var rightStr = sp.valText + " " + tagStr;
        var rightW = Math.min(gW * 0.52, 128);
        drawTextClamped(ctx, sp.name + " (" + sp.target + ")", pR.x + gPadX, gy + 8,
          { x: pR.x + gPadX, y: gy, w: gW - rightW - 4, h: 16 },
          { fs: 9.5, weight: "700", color: COL.fg, align: "left", baseline: "middle" });
        drawTextClamped(ctx, rightStr, pR.x + pR.w - gPadX, gy + 8,
          { x: pR.x + gPadX + gW - rightW, y: gy, w: rightW, h: 16 },
          { fs: 9.5, weight: "700", color: gCol, mono: true, align: "right", baseline: "middle" });

        // Gauge track
        var ty = gy + Math.min(24, sRowH * 0.56);
        var th = 8;
        ctx.save();
        roundRect(ctx, pR.x + gPadX, ty, gW, th, 4);
        ctx.fillStyle = COL.bg;
        ctx.fill();
        ctx.strokeStyle = COL.edge;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Pass target zone highlight on track
        var zx0 = pR.x + gPadX + sp.thrLo * gW;
        var zx1 = pR.x + gPadX + sp.thrHi * gW;
        ctx.fillStyle = "rgba(139, 195, 74, 0.20)";
        ctx.fillRect(zx0, ty + 1, Math.max(2, zx1 - zx0), th - 2);

        // Filled bar
        var fw = Math.max(3, sp.frac * gW);
        roundRect(ctx, pR.x + gPadX, ty + 1, fw, th - 2, 3);
        ctx.fillStyle = gCol;
        ctx.fill();

        // Threshold vertical ticks
        ctx.strokeStyle = COL.gold;
        ctx.lineWidth = 1.4;
        if (sp.thrLo > 0.01) {
          ctx.beginPath(); ctx.moveTo(zx0, ty - 2); ctx.lineTo(zx0, ty + th + 2); ctx.stroke();
        }
        if (sp.thrHi < 0.99) {
          ctx.beginPath(); ctx.moveTo(zx1, ty - 2); ctx.lineTo(zx1, ty + th + 2); ctx.stroke();
        }
        ctx.restore();
      }

      // ---- Metrics (6 cards) ----
      var scoreState = r.passCount === 6 ? "ok" : (r.passCount >= 4 ? "warn" : "bad");
      ui.renderMetrics([
        { label: L("DC 利得", "DC Gain"), value: fmtNum(r.dcDb, 1) + " dB", state: r.dcDb >= 60 ? "ok" : "bad" },
        { label: "UGF", value: fmtNum(r.ugfMHz, 1) + " MHz", state: (r.ugfMHz >= 8 && r.ugfMHz <= 12) ? "ok" : "warn" },
        { label: L("位相余裕 PM", "Phase Margin"), value: fmtNum(r.pmDeg, 1) + "\u00B0", state: r.pmDeg >= 60 ? "ok" : (r.pmDeg >= 45 ? "warn" : "bad") },
        { label: L("総電流 I_DD", "Total I_DD"), value: fmtNum(r.idd, 1) + " \u00B5A", state: r.idd <= 100 ? "ok" : "bad" },
        { label: L("最小余裕 (" + r.worstDev + ")", "Min Margin (" + r.worstDev + ")"), value: fmtSigned(r.minMargin, 0) + " mV", state: r.minMargin >= 50 ? "ok" : (r.minMargin >= 0 ? "warn" : "bad") },
        { label: L("仕様合否", "Spec Check"), value: r.passCount + "/6 " + (r.passCount === 6 ? "PASS" : "FAIL"), state: scoreState }
      ]);

      // Dynamic physical note
      if (r.passCount === 6) {
        ui.noteEl.textContent = L(
          "全 6 仕様クリア（6/6 PASS）！ L = " + fmtNum(st.L, 2) + " \u00B5m・m6 = " + st.m6 + " 並列で DC 利得 " + fmtNum(r.dcDb, 1) + " dB・UGF " + fmtNum(r.ugfMHz, 1) + " MHz・PM " + fmtNum(r.pmDeg, 1) + "\u00B0・SR " + fmtNum(r.sr, 1) + " V/\u00B5s・全 8 素子飽和（最小 " + fmtSigned(r.minMargin, 0) + " mV）を達成。",
          "All 6 specs passed (6/6 PASS)! At L = " + fmtNum(st.L, 2) + " \u00B5m and m6 = " + st.m6 + ": DC Gain " + fmtNum(r.dcDb, 1) + " dB, UGF " + fmtNum(r.ugfMHz, 1) + " MHz, PM " + fmtNum(r.pmDeg, 1) + "\u00B0, SR " + fmtNum(r.sr, 1) + " V/\u00B5s, and all 8 MOSFETs saturated (min " + fmtSigned(r.minMargin, 0) + " mV)."
        );
      } else if (r.dcDb < 60 && st.L < 0.30) {
        ui.noteEl.textContent = L(
          "短チャネル L = " + fmtNum(st.L, 2) + " \u00B5m では出力抵抗 r_o が激減し、DC 利得が " + fmtNum(r.dcDb, 1) + " dB まで崩壊します！ アナログ設計では L \u2265 0.5 \u00B5m にして r_o を稼ぐのが鉄則。",
          "At short channel L = " + fmtNum(st.L, 2) + " \u00B5m, output resistance r_o collapses and DC gain drops to " + fmtNum(r.dcDb, 1) + " dB! Analog gain stages require longer L (\u2265 0.5 \u00B5m) to recover r_o."
        );
      } else if (r.minMargin < 0) {
        ui.noteEl.textContent = L(
          r.worstDev + " の飽和余裕が " + fmtSigned(r.minMargin, 0) + " mV と負（線形領域落ち）です！ V_CM を飽和範囲（" + fmtNum(r.vcmMin, 2) + "\u2013" + fmtNum(r.vcmMax, 2) + " V）内へ戻そう。",
          r.worstDev + " dropped into triode (" + fmtSigned(r.minMargin, 0) + " mV)! Move V_CM back inside the valid saturation window (" + fmtNum(r.vcmMin, 2) + "\u2013" + fmtNum(r.vcmMax, 2) + " V)."
        );
      } else if (r.pmDeg < 60) {
        ui.noteEl.textContent = L(
          "位相余裕 PM = " + fmtNum(r.pmDeg, 1) + "\u00B0 で 60\u00B0 未満！ 2段目並列数 m6 を 6 \u2192 10 へ増やすと DC 利得を保ったまま g_m6 だけ上がり、PM が約 70\u00B0 へ改善します。",
          "Phase margin PM = " + fmtNum(r.pmDeg, 1) + "\u00B0 is below 60\u00B0! Increasing stage-2 multiplicity m6 from 6 to 10 raises g_m6 at constant DC gain and pushes PM near 70\u00B0."
        );
      } else {
        ui.noteEl.textContent = L(
          "現在 " + r.passCount + "/6 合格（DC " + fmtNum(r.dcDb, 1) + " dB・UGF " + fmtNum(r.ugfMHz, 1) + " MHz・PM " + fmtNum(r.pmDeg, 1) + "\u00B0・I_DD " + fmtNum(r.idd, 1) + " \u00B5A）。赤色ゲージの仕様を調整してみよう。",
          "Currently " + r.passCount + "/6 specs passing (DC " + fmtNum(r.dcDb, 1) + " dB, UGF " + fmtNum(r.ugfMHz, 1) + " MHz, PM " + fmtNum(r.pmDeg, 1) + "\u00B0, I_DD " + fmtNum(r.idd, 1) + " \u00B5A). Tune sliders to clear any failing gauges."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // WIDGET 3: transistor_3d_lab (Ex 01 — Planar vs FinFET vs GAA Nanosheet)
  // ===========================================================================
  function mountTransistor3dLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "プレーナー vs FinFET vs GAA ナノシート 静電制御・DIBL シミュレータ",
      titleEn: "Planar vs FinFET vs GAA Nanosheet Electrostatic Control & DIBL Lab"
    };
    var ui = buildShell(host, spec, EN);

    var ARCH = {
      planar: { lam: 22.0, ss0: 67.0, css: 285.0, cdibl: 780.0, dibl0: 12.0, gmro0: 26.0, mob: 1.00, sides: 1 },
      finfet: { lam: 7.8,  ss0: 62.5, css: 105.0, cdibl: 360.0, dibl0: 5.0,  gmro0: 18.5, mob: 1.15, sides: 3 },
      gaa:    { lam: 4.6,  ss0: 61.0, css: 60.0,  cdibl: 240.0, dibl0: 3.0,  gmro0: 14.0, mob: 1.28, sides: 4 }
    };

    var PRESETS = {
      p180: { arch: "planar", lg: 180, vds: 0.80 },
      f16:  { arch: "finfet", lg: 16,  vds: 0.80 },
      g2:   { arch: "gaa",    lg: 12,  vds: 0.70 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "g2";
    var st = {
      arch: PRESETS[initKey].arch,
      lg: PRESETS[initKey].lg,
      vds: PRESETS[initKey].vds,
      activePreset: initKey
    };

    // Slider maps u in [0, 1] -> L_g from 180 nm DOWN to 12 nm (log scale)
    function lgFromU(u) { return logMap(1 - u, 12, 180); }
    function uFromLg(lg) { return 1 - logUnmap(lg, 12, 180); }

    var aBtns = {};
    var pBtns = {};
    var archDefs = [
      ["planar", L("プレーナー (1面制御)", "Planar (1-Side Gate)")],
      ["finfet", L("FinFET (3面制御)", "FinFET (3-Side Fin)")],
      ["gaa",    L("GAA ナノシート (4面全周)", "GAA Nanosheet (4-Side)")]
    ];
    var presetDefs = [
      ["p180", L("180nm プレーナー", "180nm Planar")],
      ["f16",  L("16nm FinFET", "16nm FinFET")],
      ["g2",   L("2nm GAA", "2nm GAA")]
    ];

    function syncBtns() {
      for (var ak in aBtns) ui.setBtnActive(aBtns[ak], st.arch === ak);
      for (var pk in pBtns) ui.setBtnActive(pBtns[pk], st.activePreset === pk);
    }

    archDefs.forEach(function (item) {
      aBtns[item[0]] = ui.addButton(item[1], function () {
        st.arch = item[0];
        st.activePreset = "";
        syncBtns();
        draw();
      }, st.arch === item[0], 1);
    });

    presetDefs.forEach(function (item) {
      pBtns[item[0]] = ui.addButton(item[1], function () {
        var pr = PRESETS[item[0]];
        st.arch = pr.arch;
        st.lg = pr.lg;
        st.vds = pr.vds;
        st.activePreset = item[0];
        slLg.set(uFromLg(st.lg));
        slVds.set(st.vds);
        syncBtns();
        draw();
      }, st.activePreset === item[0], 2);
    });

    var slLg = ui.addSlider({
      label: L("ゲート長 L_g", "Gate Length L_g"),
      min: 0, max: 1, step: 0.005, value: uFromLg(st.lg),
      fmt: function (u) {
        var v = lgFromU(u);
        return fmtNum(v, v >= 30 ? 0 : 1) + " nm";
      },
      onInput: function (u) { st.lg = lgFromU(u); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slVds = ui.addSlider({
      label: L("ドレイン電圧 V_DS", "Drain Bias V_DS"),
      min: 0.05, max: 1.00, step: 0.05, value: st.vds,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vds = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function evalDevice() {
      var p = ARCH[st.arch];
      var e = Math.exp(-st.lg / p.lam);
      var ss = p.ss0 + p.css * e;
      var dibl = p.dibl0 + p.cdibl * e;
      var vth0 = 0.36;
      var dvth = (dibl / 1000) * Math.max(0, st.vds - 0.05);

      function idOf(vgs, vd) {
        var dv = (dibl / 1000) * Math.max(0, vd - 0.05);
        var vt = vth0 - dv;
        var nSs = ss / 59.6;
        var ut = 0.02585;
        var u = (vgs - vt) / (2 * nSs * ut);
        var q = u > 35 ? u : Math.log(1 + Math.exp(Math.max(-60, u)));
        var fv = 1 - Math.exp(-vd / 0.14);
        var qEff = (q * q) / (1 + 0.32 * Math.pow(Math.max(q, 1e-9), 0.78));
        var iRef = 7.5e-6 * p.mob * Math.pow(16 / Math.max(st.lg, 10), 0.25);
        return Math.max(1e-12, iRef * qEff * fv);
      }

      var ion = idOf(0.95, st.vds);
      var ioff = idOf(0.0, st.vds);
      var ratio = ion / Math.max(ioff, 1e-15);
      var gmro = clamp(p.gmro0 * Math.pow(st.lg / 16, 0.38) / (1 + dibl / 85), 1.5, 90);

      // Find exact Vgs crossing at Id = 1 uA for visual DIBL arrow
      var iMark = 1e-6;
      var vLow = bisect(function (vg) { return Math.log10(idOf(vg, 0.05)) - Math.log10(iMark); }, -0.3, 1.0, 48);
      var vHi  = bisect(function (vg) { return Math.log10(idOf(vg, st.vds)) - Math.log10(iMark); }, -0.3, 1.0, 48);

      return {
        p: p, ss: ss, dibl: dibl, dvth: dvth,
        ion: ion, ioff: ioff, ratio: ratio, gmro: gmro,
        idOf: idOf, vLow: vLow, vHi: vHi, iMark: iMark
      };
    }

    function drawCrossSection(ctx, pL, m) {
      var box = { x: pL.x + 10, y: pL.y + 28, w: pL.w - 20, h: pL.h - 28 - 28 };
      var cx = box.x + box.w * 0.5;
      var leakSeverity = clamp((m.ss - 65) / 110, 0, 1);

      ctx.save();
      roundRect(ctx, box.x, box.y, box.w, box.h, 6);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = COL.grid;
      ctx.lineWidth = 1;
      ctx.stroke();

      var subY = box.y + box.h * 0.62;
      var subH = box.y + box.h - subY - 6;

      if (st.arch === "planar") {
        // Silicon Substrate
        ctx.fillStyle = "#262C38";
        ctx.fillRect(box.x + 12, subY, box.w - 24, subH);
        ctx.strokeStyle = COL.axis;
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 12, subY, box.w - 24, subH);

        // Active Channel pocket under top oxide
        var chW = Math.min(box.w * 0.54, 140);
        var chH = 18;
        ctx.fillStyle = "rgba(79, 195, 247, 0.30)";
        ctx.fillRect(cx - chW * 0.5, subY, chW, chH);
        ctx.strokeStyle = COL.blue;
        ctx.strokeRect(cx - chW * 0.5, subY, chW, chH);

        // Gate Oxide (thin teal layer on top)
        var oxH = 7;
        ctx.fillStyle = COL.teal;
        ctx.fillRect(cx - chW * 0.5, subY - oxH, chW, oxH);

        // Gate Metal (gold block on top ONLY — 1 side)
        var gmH = 26;
        ctx.fillStyle = COL.gold;
        roundRect(ctx, cx - chW * 0.5, subY - oxH - gmH, chW, gmH, 3);
        ctx.fill();

        // Top electric field arrows (1-sided control)
        for (var ai = -1; ai <= 1; ai++) {
          var ax = cx + ai * (chW * 0.28);
          ctx.strokeStyle = COL.blue;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ax, subY - oxH - 4);
          ctx.lineTo(ax, subY + 12);
          ctx.stroke();
          drawArrowHead(ctx, ax, subY, ax, subY + 14, 5, COL.blue);
        }

        // Bottom unguarded DIBL leakage path (brighter as L_g shrinks!)
        if (leakSeverity > 0.08) {
          var ly = subY + chH + 12;
          ctx.strokeStyle = "rgba(240, 98, 98, " + (0.35 + 0.65 * leakSeverity).toFixed(2) + ")";
          ctx.lineWidth = 1.4 + 1.8 * leakSeverity;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(cx - chW * 0.48, ly);
          ctx.quadraticCurveTo(cx, ly + 8, cx + chW * 0.48, ly);
          ctx.stroke();
          ctx.setLineDash([]);
          drawArrowHead(ctx, cx, ly + 4, cx + chW * 0.48, ly, 5.5, COL.red);
          drawTextClamped(ctx, L("DIBL 漏れ電流!", "DIBL Leakage!"), cx, ly + 15, box,
            { fs: 8.5, weight: "700", color: COL.red, align: "center", baseline: "top" });
        }

        // Labels
        drawTextClamped(ctx, L("ゲート (上面のみ)", "Gate (Top Only)"), cx, subY - oxH - gmH * 0.5, box,
          { fs: 9, weight: "700", color: "#16181D", align: "center", baseline: "middle" });
        drawTextClamped(ctx, L("Si 基板", "Si Substrate"), box.x + 18, box.y + box.h - 14, box,
          { fs: 8.5, weight: "600", color: COL.muted, align: "left", baseline: "middle" });
        drawBadge(ctx, L("1面制御", "1-Side Control"), cx, box.y + 14, box,
          { color: COL.coral, border: COL.coral, fs: 9, px: 6, py: 2 });

      } else if (st.arch === "finfet") {
        // STI oxide base
        ctx.fillStyle = "#242A36";
        ctx.fillRect(box.x + 12, subY + 8, box.w - 24, subH - 8);

        var finW = Math.min(34, box.w * 0.14);
        var finH = Math.min(82, box.h * 0.44);
        var finTop = subY + 8 - finH;
        var oxT = 6;
        var gmT = 22;

        // Inverted-U Gate Metal wrapping Left + Top + Right (3 sides!)
        ctx.fillStyle = COL.gold;
        roundRect(ctx, cx - finW * 0.5 - oxT - gmT, finTop - oxT - gmT, finW + 2 * (oxT + gmT), finH + oxT + gmT, 5);
        ctx.fill();

        // High-k Oxide sleeve
        ctx.fillStyle = COL.teal;
        roundRect(ctx, cx - finW * 0.5 - oxT, finTop - oxT, finW + 2 * oxT, finH + oxT, 3);
        ctx.fill();

        // Vertical Si Fin
        ctx.fillStyle = "#29465B";
        ctx.fillRect(cx - finW * 0.5, finTop, finW, finH + 14);
        ctx.strokeStyle = COL.blue;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(cx - finW * 0.5, finTop, finW, finH);

        // Electric field arrows from Left, Right, Top (3 sides)
        var arrY1 = finTop + finH * 0.35;
        var arrY2 = finTop + finH * 0.70;
        var lx0 = cx - finW * 0.5 - oxT - 12;
        var rx0 = cx + finW * 0.5 + oxT + 12;
        [arrY1, arrY2].forEach(function (ay) {
          ctx.strokeStyle = COL.blue;
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(lx0, ay); ctx.lineTo(cx - finW * 0.5 + 3, ay); ctx.stroke();
          drawArrowHead(ctx, lx0, ay, cx - finW * 0.5 + 5, ay, 4.8, COL.blue);
          ctx.beginPath(); ctx.moveTo(rx0, ay); ctx.lineTo(cx + finW * 0.5 - 3, ay); ctx.stroke();
          drawArrowHead(ctx, rx0, ay, cx + finW * 0.5 - 5, ay, 4.8, COL.blue);
        });
        ctx.strokeStyle = COL.blue;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx, finTop - oxT - 11); ctx.lineTo(cx, finTop + 5); ctx.stroke();
        drawArrowHead(ctx, cx, finTop - oxT - 11, cx, finTop + 7, 4.8, COL.blue);

        // Mild bottom neck leak indicator only at very short L_g
        if (leakSeverity > 0.14) {
          drawTextClamped(ctx, L("底部ネック漏れ", "Fin Neck Leak"), cx, subY + 24, box,
            { fs: 8.5, weight: "700", color: COL.amber, align: "center", baseline: "top" });
        }

        drawTextClamped(ctx, "Fin", cx, finTop + finH * 0.52, box,
          { fs: 9, weight: "700", color: COL.fg, mono: true, align: "center", baseline: "middle" });
        drawTextClamped(ctx, L("ゲート", "Gate"), cx, finTop - oxT - gmT * 0.52, box,
          { fs: 8.5, weight: "700", color: "#16181D", align: "center", baseline: "middle" });
        drawBadge(ctx, L("3面制御 (上+左右)", "3-Side Control"), cx, box.y + 14, box,
          { color: COL.amber, border: COL.amber, fs: 9, px: 6, py: 2 });

      } else {
        // GAA Nanosheet (3 stacked horizontal Si ribbons completely surrounded by Gate Metal!)
        ctx.fillStyle = "#242A36";
        ctx.fillRect(box.x + 12, subY + 18, box.w - 24, Math.max(12, subH - 18));

        var gW = Math.min(box.w * 0.64, 148);
        var gH = Math.min(box.h * 0.56, 112);
        var gTop = box.y + 30;
        var gLeft = cx - gW * 0.5;

        // Solid all-around Gate Metal block
        ctx.fillStyle = COL.gold;
        roundRect(ctx, gLeft, gTop, gW, gH, 6);
        ctx.fill();

        // 3 stacked horizontal Si nanosheets with teal oxide wrap
        var sheetW = gW * 0.60;
        var sheetH = Math.max(10, Math.round(gH * 0.14));
        var ox = 3.5;
        for (var si = 0; si < 3; si++) {
          var sy = gTop + gH * (0.20 + si * 0.30) - sheetH * 0.5;
          // Oxide ring
          ctx.fillStyle = COL.teal;
          roundRect(ctx, cx - sheetW * 0.5 - ox, sy - ox, sheetW + ox * 2, sheetH + ox * 2, 4);
          ctx.fill();
          // Si Nanosheet channel
          ctx.fillStyle = "#234966";
          roundRect(ctx, cx - sheetW * 0.5, sy, sheetW, sheetH, 2.5);
          ctx.fill();
          ctx.strokeStyle = COL.blue;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 4-side squeezing field arrows on middle sheet (and top/bottom on outer)
          if (si === 1) {
            var midY = sy + sheetH * 0.5;
            ctx.strokeStyle = "#16181D";
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(gLeft + 5, midY); ctx.lineTo(cx - sheetW * 0.5 - 4, midY); ctx.stroke();
            drawArrowHead(ctx, gLeft + 5, midY, cx - sheetW * 0.5 - 3, midY, 4.5, "#16181D");
            ctx.beginPath(); ctx.moveTo(gLeft + gW - 5, midY); ctx.lineTo(cx + sheetW * 0.5 + 4, midY); ctx.stroke();
            drawArrowHead(ctx, gLeft + gW - 5, midY, cx + sheetW * 0.5 + 3, midY, 4.5, "#16181D");
          }
          // Vertical arrows above & below
          ctx.strokeStyle = "#16181D";
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(cx, sy - ox - 7); ctx.lineTo(cx, sy - ox); ctx.stroke();
          drawArrowHead(ctx, cx, sy - ox - 7, cx, sy - 1, 3.8, "#16181D");
          if (si === 2) {
            ctx.beginPath(); ctx.moveTo(cx, sy + sheetH + ox + 8); ctx.lineTo(cx, sy + sheetH + ox); ctx.stroke();
            drawArrowHead(ctx, cx, sy + sheetH + ox + 8, cx, sy + sheetH + 1, 3.8, "#16181D");
          }
        }

        drawTextClamped(ctx, L("Si ナノシート×3 (全周ゲート)", "3x Si Nanosheets (All-Around)"), cx, gTop + gH + 10, box,
          { fs: 8.5, weight: "700", color: COL.blue, align: "center", baseline: "top" });
        drawBadge(ctx, L("4面全周制御 \u25CE", "4-Side All-Around"), cx, box.y + 14, box,
          { color: COL.green, border: COL.green, fs: 9, px: 6, py: 2 });
      }
      ctx.restore();

      // Bottom electrostatic length strip
      var foot = L(
        "静電自然長 \u03BB_el = " + fmtNum(m.p.lam, 1) + " nm \u00B7 L_g/\u03BB_el = " + fmtNum(st.lg / m.p.lam, 1),
        "Nat. Length \u03BB_el = " + fmtNum(m.p.lam, 1) + " nm \u00B7 L_g/\u03BB_el = " + fmtNum(st.lg / m.p.lam, 1)
      );
      drawTextClamped(ctx, foot, pL.x + pL.w * 0.5, pL.y + pL.h - 12,
        { x: pL.x + 8, y: pL.y + pL.h - 22, w: pL.w - 16, h: 18 },
        { fs: 9, weight: "600", color: COL.muted, mono: true, align: "center", baseline: "middle" });
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 345, 625);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.42, 0.44);
      var pL = panels[0], pR = panels[1];

      var m = evalDevice();
      var ssCol = m.ss < 75 ? COL.green : (m.ss < 105 ? COL.amber : COL.red);

      // ---- Left Panel: 3D Cross-Section Schematic ----
      drawPanelFrame(ctx, pL, L("断面構造とゲート電界制御", "Cross-Section & Gate Control"));
      drawCrossSection(ctx, pL, m);

      // ---- Right Panel: Log ID vs VGS Curve + DIBL Arrow ----
      drawPanelFrame(ctx, pR, L("片対数 I_D\u2013V_GS 曲線（SS ＆ DIBL シフト）", "Log I_D\u2013V_GS Transfer Curve (SS & DIBL)"));

      var legEnd = drawLegendRow(ctx, [
        { label: "V_DS=" + fmtNum(st.vds, 2) + "V", color: ssCol, w: 2.3 },
        { label: "V_DS=0.05V", color: COL.teal, w: 1.6, dash: [4, 3] },
        { label: L("理想 60mV/dec", "Ideal 60mV/dec"), color: COL.muted, w: 1.2, dash: [2, 3] }
      ], pR.x + 10, pR.y + 26, pR.w - 20);

      var boxP = {
        x: pR.x + 42,
        y: legEnd + 14,
        w: pR.w - 52,
        h: pR.y + pR.h - (legEnd + 14) - 30
      };
      var plotP = createPlot(ctx, boxP, {
        xMin: 0, xMax: 1.0, yLog: true, yMin: 1e-11, yMax: 1e-3,
        xTicks: [
          { v: 0, l: "0" }, { v: 0.2, l: "0.2" }, { v: 0.4, l: "0.4" },
          { v: 0.6, l: "0.6" }, { v: 0.8, l: "0.8" }, { v: 1.0, l: "1.0" }
        ],
        yTicks: [
          { v: 1e-11, l: "10p" }, { v: 1e-9, l: "1n" }, { v: 1e-7, l: "100n" },
          { v: 1e-5, l: "10\u00B5" }, { v: 1e-3, l: "1m" }
        ],
        xLabel: "V_GS [V]",
        yLabel: "I_D [A]"
      });

      var ptsLo = [], ptsHi = [], ptsIdeal = [];
      for (var i = 0; i <= 120; i++) {
        var vg = i / 120;
        ptsLo.push([plotP.sx(vg), plotP.syClamped(m.idOf(vg, 0.05))]);
        ptsHi.push([plotP.sx(vg), plotP.syClamped(m.idOf(vg, st.vds))]);
        // Ideal 60mV/dec reference slope anchored at (0.36V, 2e-6 A)
        var iIdeal = 2e-6 * Math.pow(10, (vg - 0.36) / 0.060);
        if (iIdeal >= 1e-11 && iIdeal <= 2e-4) {
          ptsIdeal.push([plotP.sx(vg), plotP.syClamped(iIdeal)]);
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxP.x, boxP.y, boxP.w, boxP.h);
      ctx.clip();

      strokeCurve(ctx, ptsIdeal, "rgba(155, 162, 171, 0.45)", 1.3, [2, 3]);
      strokeCurve(ctx, ptsLo, COL.teal, 1.8, [5, 3]);
      strokeCurve(ctx, ptsHi, ssCol, 2.5);

      // Horizontal DIBL shift arrow at I_D = 1 uA
      var placed = [];
      var xLo = plotP.sx(clamp(m.vLow, 0, 1));
      var xHi = plotP.sx(clamp(m.vHi, 0, 1));
      var yMark = plotP.sy(m.iMark);
      if (xLo - xHi >= 8) {
        ctx.strokeStyle = COL.gold;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(xLo, yMark);
        ctx.lineTo(xHi + 4, yMark);
        ctx.stroke();
        drawArrowHead(ctx, xLo, yMark, xHi, yMark, 5.5, COL.gold);
      }

      // I_OFF dot on left axis
      var yOff = plotP.syClamped(m.ioff);
      drawDot(ctx, plotP.sx(0), yOff, 4.2, m.ioff > 1e-8 ? COL.red : COL.green,
        m.ioff > 1e-8 ? "rgba(240, 98, 98, 0.30)" : "rgba(139, 195, 74, 0.25)");

      // Non-overlapping corner badges
      drawBadge(ctx, "SS=" + fmtNum(m.ss, 1) + "mV/dec", boxP.x + 56, boxP.y + 13, boxP,
        { color: ssCol, border: ssCol, mono: true, fs: 8.5, px: 4, py: 2 }, placed);
      drawBadge(ctx, "\u0394Vth=" + fmtNum(m.dvth * 1000, 0) + "mV", boxP.x + boxP.w - 46, boxP.y + 13, boxP,
        { color: COL.gold, border: COL.gold, mono: true, fs: 8.5, px: 4, py: 2 }, placed);
      drawBadge(ctx, "I_OFF=" + fmtCurrent(m.ioff), boxP.x + boxP.w - 52, boxP.y + boxP.h - 13, boxP,
        { color: m.ioff > 1e-8 ? COL.red : COL.teal, border: m.ioff > 1e-8 ? COL.red : COL.teal, mono: true, fs: 8.5, px: 4, py: 2 }, placed);
      ctx.restore();

      // ---- Metrics (4 cards) ----
      var ssState = m.ss < 75 ? "ok" : (m.ss < 105 ? "warn" : "bad");
      var diblState = m.dibl < 50 ? "ok" : (m.dibl < 120 ? "warn" : "bad");
      var ratState = m.ratio >= 1e5 ? "ok" : (m.ratio >= 1e3 ? "warn" : "bad");
      var anaState = m.gmro >= 25 ? "ok" : (m.gmro >= 10 ? "warn" : "bad");
      var anaTag = m.gmro >= 25 ? L("\u25CE 良好", "Good") : (m.gmro >= 10 ? L("\u25B3 短ch", "Short-ch") : L("\u00D7 低下", "Poor"));

      ui.renderMetrics([
        { label: L("サブスレッショルド SS", "Subthreshold SS"), value: fmtNum(m.ss, 1) + " mV/dec", state: ssState },
        { label: "DIBL", value: fmtNum(m.dibl, 0) + " mV/V", state: diblState },
        { label: L("I_ON / I_OFF 比", "I_ON / I_OFF Ratio"), value: fmtSci(m.ratio), state: ratState },
        { label: L("アナログ指標 g_m r_o", "Analog g_m r_o"), value: "~" + fmtNum(m.gmro, 0) + " " + anaTag, state: anaState }
      ]);

      // Dynamic physical note
      if (st.arch === "planar" && st.lg <= 32) {
        ui.noteEl.textContent = L(
          "ゲート長 " + fmtNum(st.lg, 0) + " nm のプレーナー構造は上面1面しか電界が効かず、SS = " + fmtNum(m.ss, 1) + " mV/dec・DIBL = " + fmtNum(m.dibl, 0) + " mV/V と短チャネル効果が爆発！ 上のボタンで FinFET や GAA に変えて比較しよう。",
          "At L_g = " + fmtNum(st.lg, 0) + " nm, 1-sided Planar control breaks down (SS = " + fmtNum(m.ss, 1) + " mV/dec, DIBL = " + fmtNum(m.dibl, 0) + " mV/V)! Switch to FinFET or GAA above to see 3D electrostatic confinement restore switching."
        );
      } else if (st.arch === "gaa") {
        ui.noteEl.textContent = L(
          "GAA ナノシートはチャネルの4面全周をゲートで包むため静電自然長 \u03BB_el が極小。L_g = " + fmtNum(st.lg, 1) + " nm でも SS = " + fmtNum(m.ss, 1) + " mV/dec・DIBL = " + fmtNum(m.dibl, 0) + " mV/V を維持（一方アナログ固有利得 g_m r_o は ~" + fmtNum(m.gmro, 0) + " と控えめ）。",
          "GAA nanosheets wrap the gate around all 4 sides (\u03BB_el = 4.6 nm), keeping SS = " + fmtNum(m.ss, 1) + " mV/dec and DIBL = " + fmtNum(m.dibl, 0) + " mV/V even at L_g = " + fmtNum(st.lg, 1) + " nm, though analog intrinsic gain g_m r_o stays modest (~" + fmtNum(m.gmro, 0) + ")."
        );
      } else if (st.arch === "finfet") {
        ui.noteEl.textContent = L(
          "FinFET は3面からチャネルを挟み込み 16 nm 世代の主役に。L_g = " + fmtNum(st.lg, 1) + " nm で SS = " + fmtNum(m.ss, 1) + " mV/dec・DIBL = " + fmtNum(m.dibl, 0) + " mV/V。さらに 12 nm 付近まで縮めると底部漏れが増え GAA が必要になります。",
          "FinFET wraps 3 sides of the fin, enabling 16 nm scaling (SS = " + fmtNum(m.ss, 1) + " mV/dec, DIBL = " + fmtNum(m.dibl, 0) + " mV/V at L_g = " + fmtNum(st.lg, 1) + " nm). Below ~12 nm, bottom leakage grows, motivating GAA."
        );
      } else {
        ui.noteEl.textContent = L(
          "長チャネル（L_g = " + fmtNum(st.lg, 0) + " nm）プレーナーは SS = " + fmtNum(m.ss, 1) + " mV/dec かつ固有利得 g_m r_o \u2248 " + fmtNum(m.gmro, 0) + " と高く、アナログ回路には今なお扱いやすい構造です。L_g を縮めると一気に崩壊する様子を試してみよう。",
          "Long-channel Planar (L_g = " + fmtNum(st.lg, 0) + " nm) achieves clean SS = " + fmtNum(m.ss, 1) + " mV/dec and high analog gain g_m r_o \u2248 " + fmtNum(m.gmro, 0) + ". Shrink L_g toward 28 nm to see short-channel effects erupt."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // WIDGET 4: roofline_hbm_lab (Ex 02 — AI Roofline Model & Memory Wall)
  // ===========================================================================
  function mountRooflineHbmLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "AI ルーフラインモデル ＆ メモリの壁（DDR5 vs HBM3E / HBM4 / HBF）シミュレータ",
      titleEn: "AI Roofline Model & Memory Wall (DDR5 vs HBM3E / HBM4 / HBF) Lab"
    };
    var ui = buildShell(host, spec, EN);

    var MEM_PRESETS = {
      ddr5:  { bw: 100,  name: "DDR5" },
      hbm3e: { bw: 4800, name: "HBM3E" },
      hbm4:  { bw: 8000, name: "HBM4" },
      hbf:   { bw: 3200, name: "HBF" }
    };
    var WORK_PRESETS = {
      decode1:  { ai: 2.0 },
      decode64: { ai: 64.0 },
      gemm:     { ai: 400.0 }
    };

    var initMem = MEM_PRESETS[presetOpt] ? presetOpt : "hbm4";
    var initWork = WORK_PRESETS[presetOpt] ? presetOpt : "decode1";
    var st = {
      memKey: initMem,
      workKey: initWork,
      ai: WORK_PRESETS[initWork].ai,
      peak: 1000,
      bw: MEM_PRESETS[initMem].bw
    };

    var mBtns = {};
    var wBtns = {};
    var memDefs = [
      ["ddr5",  L("DDR5 (100 GB/s)", "DDR5 (100 GB/s)")],
      ["hbm3e", L("HBM3E (4.8 TB/s)", "HBM3E (4.8 TB/s)")],
      ["hbm4",  L("HBM4 (8.0 TB/s)", "HBM4 (8.0 TB/s)")],
      ["hbf",   L("HBF 構想 (3.2 TB/s)", "HBF Concept (3.2 TB/s)")]
    ];
    var workDefs = [
      ["decode1",  L("LLM 推論 Batch=1 (AI\u22482)", "LLM Decode Batch=1 (AI\u22482)")],
      ["decode64", L("LLM Batch=64 (AI\u224864)", "LLM Batch=64 (AI\u224864)")],
      ["gemm",     L("学習 GEMM (AI\u2248400)", "Training GEMM (AI\u2248400)")]
    ];

    function syncBtns() {
      for (var mk in mBtns) ui.setBtnActive(mBtns[mk], st.memKey === mk);
      for (var wk in wBtns) ui.setBtnActive(wBtns[wk], st.workKey === wk);
    }

    memDefs.forEach(function (item) {
      mBtns[item[0]] = ui.addButton(item[1], function () {
        st.memKey = item[0];
        st.bw = MEM_PRESETS[item[0]].bw;
        slBw.set(logUnmap(st.bw, 50, 10000));
        syncBtns();
        draw();
      }, st.memKey === item[0], 1);
    });

    workDefs.forEach(function (item) {
      wBtns[item[0]] = ui.addButton(item[1], function () {
        st.workKey = item[0];
        st.ai = WORK_PRESETS[item[0]].ai;
        slAi.set(logUnmap(st.ai, 0.5, 1000));
        syncBtns();
        draw();
      }, st.workKey === item[0], 2);
    });

    var slAi = ui.addSlider({
      label: L("演算強度 AI", "Arith. Intensity AI"),
      min: 0, max: 1, step: 0.005, value: logUnmap(st.ai, 0.5, 1000),
      fmt: function (u) {
        var v = logMap(u, 0.5, 1000);
        return fmtNum(v, v >= 100 ? 0 : (v >= 10 ? 1 : 2)) + " FLOPs/B";
      },
      onInput: function (u) { st.ai = logMap(u, 0.5, 1000); st.workKey = ""; syncBtns(); draw(); }
    });
    var slPeak = ui.addSlider({
      label: L("GPU ピーク性能", "GPU Peak Perf."),
      min: 100, max: 2000, step: 50, value: st.peak,
      fmt: function (v) { return fmtNum(v, 0) + " TFLOPS"; },
      onInput: function (v) { st.peak = v; draw(); }
    });
    var slBw = ui.addSlider({
      label: L("メモリ帯域", "Memory BW"),
      min: 0, max: 1, step: 0.005, value: logUnmap(st.bw, 50, 10000),
      fmt: function (u) { return fmtBw(logMap(u, 50, 10000)); },
      onInput: function (u) { st.bw = logMap(u, 50, 10000); st.memKey = ""; syncBtns(); draw(); }
    });

    function evalRoofline() {
      var ridge = (st.peak * 1000) / Math.max(st.bw, 1e-6);
      var memRoof = (st.bw * st.ai) / 1000;
      var achievable = Math.min(st.peak, memRoof);
      var utilPct = (100 * achievable) / Math.max(st.peak, 1e-6);
      var isMemBound = st.ai < ridge;
      return { ridge: ridge, memRoof: memRoof, achievable: achievable, utilPct: utilPct, isMemBound: isMemBound };
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 355, 345);
      var ctx = cv.ctx;
      var p = { x: 10, y: 10, w: cv.W - 20, h: cv.H - 20 };

      var r = evalRoofline();
      var ptCol = r.isMemBound ? COL.red : COL.green;

      drawPanelFrame(ctx, p, L("Log-Log ルーフライン・グラフ（演算強度 AI vs 実効性能）", "Log-Log Roofline Chart (Arithmetic Intensity vs Performance)"));

      var legEnd = drawLegendRow(ctx, [
        { label: L("メモリ帯域の壁", "Memory Wall"), color: COL.gold, w: 2.6 },
        { label: L("計算天井", "Compute Ceiling"), color: COL.green, w: 2.6 },
        { label: "DDR5 / HBM3E", color: COL.muted, w: 1.5, dash: [4, 3] }
      ], p.x + 10, p.y + 26, p.w - 20);

      var boxR = {
        x: p.x + 44,
        y: legEnd + 14,
        w: p.w - 56,
        h: p.y + p.h - (legEnd + 14) - 32
      };

      var xTicksR = boxR.w < 330
        ? [{ v: 0.5, l: "0.5" }, { v: 2, l: "2" }, { v: 10, l: "10" }, { v: 100, l: "100" }, { v: 1000, l: "1k" }]
        : [
            { v: 0.5, l: "0.5" }, { v: 1, l: "1" }, { v: 2, l: "2" }, { v: 10, l: "10" },
            { v: 64, l: "64" }, { v: 100, l: "100" }, { v: 400, l: "400" }, { v: 1000, l: "1k" }
          ];

      var plotR = createPlot(ctx, boxR, {
        xLog: true, xMin: 0.5, xMax: 1000,
        yLog: true, yMin: 0.1, yMax: 3000,
        xTicks: xTicksR,
        yTicks: [
          { v: 0.1, l: "0.1" }, { v: 1, l: "1" }, { v: 10, l: "10" },
          { v: 100, l: "100" }, { v: 1000, l: "1k" }
        ],
        xLabel: L("演算強度 AI [FLOPs/Byte]", "Arith. Intensity [FLOPs/Byte]"),
        yLabel: "TFLOPS"
      });

      function roofPts(bwVal, peakVal) {
        var pts = [];
        for (var i = 0; i <= 120; i++) {
          var ai = logMap(i / 120, 0.5, 1000);
          var perf = Math.min(peakVal, (bwVal * ai) / 1000);
          pts.push([plotR.sx(ai), plotR.syClamped(Math.max(perf, 0.05))]);
        }
        return pts;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // Shaded Memory-Bound vs Compute-Bound regions under active roofline
      var xRidgeClamped = plotR.sx(clamp(r.ridge, 0.5, 1000));
      var yPeak = plotR.syClamped(st.peak);
      var yBot = boxR.y + boxR.h;

      if (r.ridge > 0.5) {
        ctx.fillStyle = "rgba(255, 183, 77, 0.08)";
        ctx.beginPath();
        ctx.moveTo(plotR.sx(0.5), yBot);
        ctx.lineTo(plotR.sx(0.5), plotR.syClamped(Math.min(st.peak, (st.bw * 0.5) / 1000)));
        ctx.lineTo(xRidgeClamped, plotR.syClamped(Math.min(st.peak, (st.bw * Math.min(r.ridge, 1000)) / 1000)));
        ctx.lineTo(xRidgeClamped, yBot);
        ctx.closePath();
        ctx.fill();
      }
      if (r.ridge < 1000) {
        ctx.fillStyle = "rgba(139, 195, 74, 0.08)";
        ctx.fillRect(xRidgeClamped, yPeak, plotR.sx(1000) - xRidgeClamped, yBot - yPeak);
      }

      // Faint ghost comparison roofs: DDR5 (100 GB/s) & HBM3E (4800 GB/s)
      strokeCurve(ctx, roofPts(100, st.peak), "rgba(239, 154, 154, 0.42)", 1.5, [4, 4]);
      strokeCurve(ctx, roofPts(4800, st.peak), "rgba(79, 195, 247, 0.45)", 1.5, [4, 4]);

      // Bold active roofline split cleanly into Memory-Wall (gold) + Compute-Ceiling (green)
      var memPts = [], cmpPts = [];
      for (var k = 0; k <= 140; k++) {
        var aik = logMap(k / 140, 0.5, 1000);
        var pk = Math.min(st.peak, (st.bw * aik) / 1000);
        var pt = [plotR.sx(aik), plotR.syClamped(pk)];
        if (aik <= r.ridge) memPts.push(pt);
        if (aik >= r.ridge) cmpPts.push(pt);
      }
      if (r.ridge >= 0.5 && r.ridge <= 1000) {
        var rPt = [plotR.sx(r.ridge), plotR.syClamped(st.peak)];
        memPts.push(rPt);
        cmpPts.unshift(rPt);
      }
      strokeCurve(ctx, memPts, COL.gold, 3.0);
      strokeCurve(ctx, cmpPts, COL.green, 3.0);

      // Vertical dashed Ridge Point line
      var placed = [];
      if (r.ridge >= 0.5 && r.ridge <= 1000) {
        ctx.strokeStyle = "rgba(247, 217, 111, 0.65)";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(xRidgeClamped, yPeak);
        ctx.lineTo(xRidgeClamped, yBot);
        ctx.stroke();
        ctx.setLineDash([]);
        drawDot(ctx, xRidgeClamped, yPeak, 4.2, COL.gold);
        drawBadge(
          ctx,
          L("リッジ点 ", "Ridge ") + fmtNum(r.ridge, r.ridge >= 100 ? 0 : 1),
          xRidgeClamped, Math.max(boxR.y + 13, yPeak - 15), boxR,
          { color: COL.gold, border: COL.gold, mono: true, fs: 8.5, px: 4.5, py: 2 },
          placed
        );
      }

      // Active workload dot + unused GPU headroom vertical gap
      var xOp = plotR.sx(st.ai);
      var yOp = plotR.syClamped(Math.max(r.achievable, 0.1));
      if (r.isMemBound && yOp - yPeak > 10) {
        ctx.strokeStyle = "rgba(240, 98, 98, 0.72)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(xOp, yPeak);
        ctx.lineTo(xOp, yOp);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawDot(ctx, xOp, yOp, 5.5, ptCol,
        r.isMemBound ? "rgba(240, 98, 98, 0.34)" : "rgba(139, 195, 74, 0.34)");

      var perfStr = fmtNum(r.achievable, r.achievable >= 100 ? 0 : (r.achievable >= 10 ? 1 : 2));
      var utilStr = fmtNum(r.utilPct, r.utilPct >= 10 ? 1 : 2) + "%";
      var callout = perfStr + " TFLOPS (" + utilStr + ") " + (r.isMemBound ? L("メモリ律速!", "Mem-Bound!") : L("計算律速\u25CE", "Compute-Bound"));
      var callX = xOp > boxR.x + boxR.w * 0.55 ? xOp - 88 : xOp + 88;
      var callY = yOp < boxR.y + 34 ? yOp + 22 : yOp - 20;
      drawBadge(ctx, callout, callX, callY, boxR,
        { color: ptCol, border: ptCol, mono: true, fs: 9, px: 5, py: 2.5 }, placed);

      // Ghost reference labels (auto-avoid all placed badges!)
      var yDdr = plotR.syClamped(Math.min(st.peak, (100 * 3.0) / 1000));
      var yHbm = plotR.syClamped(Math.min(st.peak, (4800 * 1.2) / 1000));
      drawBadge(ctx, "DDR5", plotR.sx(3.0), yDdr, boxR,
        { color: COL.coral, border: "rgba(239, 154, 154, 0.45)", bg: "rgba(22, 24, 29, 0.78)", mono: true, fs: 8, px: 3.5, py: 1 }, placed);
      drawBadge(ctx, "HBM3E", plotR.sx(1.2), yHbm, boxR,
        { color: COL.blue, border: "rgba(79, 195, 247, 0.45)", bg: "rgba(22, 24, 29, 0.78)", mono: true, fs: 8, px: 3.5, py: 1 }, placed);
      ctx.restore();

      // ---- Metrics (4 cards) ----
      var utilState = r.utilPct >= 70 ? "ok" : (r.utilPct >= 20 ? "warn" : "bad");
      ui.renderMetrics([
        { label: L("リッジ点 (Ridge)", "Ridge Point"), value: fmtNum(r.ridge, r.ridge >= 100 ? 0 : 1) + " FLOPs/B" },
        { label: L("実効性能", "Achievable Perf."), value: perfStr + " TFLOPS", state: utilState },
        { label: L("GPU 演算器稼働率", "GPU Compute Util."), value: utilStr, state: utilState },
        { label: L("ボトルネック判定", "Bottleneck"),
          value: r.isMemBound ? L("\u00D7 メモリ律速!", "Memory-Bound!") : L("\u25CE 計算律速!", "Compute-Bound"),
          state: r.isMemBound ? "bad" : "ok" }
      ]);

      // Dynamic physical note
      if (r.isMemBound) {
        ui.noteEl.textContent = L(
          "演算強度 AI = " + fmtNum(st.ai, st.ai >= 10 ? 1 : 2) + " がリッジ点（" + fmtNum(r.ridge, 1) + " FLOPs/B）より低いためメモリ律速！ GPU 演算器の " + fmtNum(100 - r.utilPct, 1) + "% がデータ待ちで遊んでいます。HBM4 化やバッチ拡大（Batch=64）で右・上へ押し上げよう。",
          "AI = " + fmtNum(st.ai, st.ai >= 10 ? 1 : 2) + " FLOPs/B lies below the Ridge Point (" + fmtNum(r.ridge, 1) + " FLOPs/B): Memory-Bound! " + fmtNum(100 - r.utilPct, 1) + "% of GPU compute sits idle waiting for bytes. Boost HBM bandwidth or increase batch size."
        );
      } else {
        ui.noteEl.textContent = L(
          "演算強度 AI = " + fmtNum(st.ai, st.ai >= 10 ? 0 : 1) + " がリッジ点（" + fmtNum(r.ridge, 1) + " FLOPs/B）を超え、計算律速に到達！ メモリ供給が追いつき GPU ピーク性能 " + fmtNum(st.peak, 0) + " TFLOPS を 100% 引き出せています。",
          "AI = " + fmtNum(st.ai, st.ai >= 10 ? 0 : 1) + " FLOPs/B exceeds the Ridge Point (" + fmtNum(r.ridge, 1) + " FLOPs/B): Compute-Bound! Memory keeps the tensor cores fed at 100% of " + fmtNum(st.peak, 0) + " TFLOPS peak."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // WIDGET 5: gm_id_lab (Ep 12 — Modern gm/ID Lookup Chart & Auto-Sizing Lab)
  // ===========================================================================
  function mountGmIdLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }

    var ui = buildShell(host, {
      titleJa: "g\u2098/I\u1D05 \u8A2D\u8A08\u30C1\u30E3\u30FC\u30C8\uFF06\u81EA\u52D5\u30B5\u30A4\u30B8\u30F3\u30B0\u30FB\u30E9\u30DC\uFF08130 nm CMOS \u8AAC\u660E\u7528\u30E2\u30C7\u30EB\uFF09",
      titleEn: "gm/ID Lookup Chart & Auto-Sizing Lab (130 nm CMOS Teaching Model)"
    }, EN);

    // Calibrated EKV / BSIM-inspired 130 nm NMOS teaching model (consistent with Ep 12 SKY130)
    // n = 1.42, UT = 25.85 mV => max gm/ID = 1 / (n * UT) = 27.24 V^-1
    var N_SUB = 1.42;
    var UT = 0.02585;
    var NUT = N_SUB * UT;         // 0.036707 V
    var I_SPEC_SQ = 0.42;         // uA (2 * n * mu * Cox * UT^2 for ~130 nm NMOS)
    var COX_FF = 11.2;            // fF/um^2
    var COV_FF = 0.36;            // fF/um (gate-drain/source overlap)

    function evalGmId(gmid, L_um) {
      gmid = clamp(gmid, 4.5, 25.5);
      L_um = clamp(L_um, 0.13, 1.20);
      // Exact EKV inverse: gm/ID = (1/nUT) / sqrt(IC + 0.5*sqrt(IC) + 1)
      var u = 1.0 / (NUT * gmid);
      var disc = Math.max(0, 0.25 + 4.0 * Math.max(0.001, u * u - 1.0));
      var s = 0.5 * (-0.5 + Math.sqrt(disc));
      var ic = Math.max(1e-4, s * s);
      // Current density ID/W [uA/um] with mild short-channel velocity saturation
      var vsat = 1.0 + 0.055 * s / L_um;
      var jd = (I_SPEC_SQ / L_um) * ic / vsat;
      // Gate capacitance density Cgg/W [fF/um] (smooth transition weak -> strong)
      var cFrac = 0.52 + 0.15 * (ic / (ic + 1.0));
      var cggW = cFrac * COX_FF * L_um + 2.0 * COV_FF;
      // Transit frequency fT [GHz] = (gm/W [uS/um]) / (2*pi * Cgg/W [fF/um])
      var gmW = gmid * jd; // uS/um
      var ftGHz = gmW / (2.0 * Math.PI * cggW); // uS / fF = 1e9 Hz = GHz
      // Early voltage VA(L) [V] + slight inversion dependence (matches Ep12 gds/ID ~ 0.08-0.15 V^-1 at L=0.5um)
      var va = 13.5 * Math.pow(L_um, 0.92) * (1.0 + 0.14 * Math.min(s, 3.0));
      var gdsId = 1.0 / va;
      var gmro = gmid / gdsId;
      var fom = gmid * ftGHz; // GHz / V (speed x power-efficiency)
      var vstar = 2000.0 / gmid; // mV (effective overdrive V* = 2/(gm/ID))
      var region = gmid >= 17.0 ? "weak" : (gmid >= 9.5 ? "mod" : "strong");
      return {
        ic: ic, jd: jd, cggW: cggW, gmW: gmW, ftGHz: ftGHz,
        va: va, gdsId: gdsId, gmro: gmro, gmroDb: 20.0 * Math.log10(Math.max(gmro, 1)),
        fom: fom, vstar: vstar, region: region
      };
    }

    var PRESETS = {
      ep12_m1: { gmid: 10.5, L: 0.50, gm: 50,  ja: "第12回 M1/M2 (50\u00B5S)", en: "Ep12 M1/M2 (50\u00B5S)" },
      ep12_m6: { gmid: 11.0, L: 0.50, gm: 550, ja: "第12回 2段目 M6 (550\u00B5S)", en: "Ep12 Stage2 M6 (550\u00B5S)" },
      weak_lp: { gmid: 21.0, L: 0.50, gm: 50,  ja: "超低電力・弱反転", en: "Ultra-Low-Power (Weak)" },
      strong_hs: { gmid: 7.5, L: 0.15, gm: 500, ja: "高速・強反転 (短L)", en: "High-Speed (Strong, Short L)" }
    };

    var initKey = PRESETS[presetOpt] ? presetOpt : "ep12_m1";
    var st = {
      gmid: PRESETS[initKey].gmid,
      L:    PRESETS[initKey].L,
      gm:   PRESETS[initKey].gm
    };

    var presetBtns = {};
    var pKeys = ["ep12_m1", "ep12_m6", "weak_lp", "strong_hs"];
    function applyPreset(key) {
      var p = PRESETS[key];
      if (!p) return;
      st.gmid = p.gmid; st.L = p.L; st.gm = p.gm;
      slGmid.set(st.gmid); slL.set(st.L); slGm.set(st.gm);
      for (var k in presetBtns) ui.setBtnActive(presetBtns[k], k === key);
      draw();
    }
    function clearPresetBtns() {
      for (var k in presetBtns) ui.setBtnActive(presetBtns[k], false);
    }
    for (var pi = 0; pi < pKeys.length; pi++) {
      (function (k) {
        presetBtns[k] = ui.addButton(L(PRESETS[k].ja, PRESETS[k].en), function () { applyPreset(k); }, k === initKey);
      })(pKeys[pi]);
    }

    var slGmid = ui.addSlider({
      label: L("gm/ID (反転度)", "gm/ID (Inversion)"),
      min: 5.0, max: 24.0, step: 0.5, value: st.gmid,
      fmt: function (v) { return fmtNum(v, 1) + " V\u207B\u00B9"; },
      onInput: function (v) { st.gmid = v; clearPresetBtns(); draw(); }
    });
    var slL = ui.addSlider({
      label: L("チャネル長 L", "Length L"),
      min: 0.15, max: 1.00, step: 0.05, value: st.L,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.L = v; clearPresetBtns(); draw(); }
    });
    var slGm = ui.addSlider({
      label: L("目標 gm", "Target gm"),
      min: 20, max: 800, step: 10, value: st.gm,
      fmt: function (v) { return fmtNum(v, 0) + " \u00B5S"; },
      onInput: function (v) { st.gm = v; clearPresetBtns(); draw(); }
    });

    function shadeBands(ctx, plot, box) {
      var x5 = plot.sx(5), x95 = plot.sx(9.5), x17 = plot.sx(17), x24 = plot.sx(24);
      ctx.save();
      ctx.fillStyle = "rgba(79, 195, 247, 0.06)";
      ctx.fillRect(x5, box.y, x95 - x5, box.h);
      ctx.fillStyle = "rgba(139, 195, 74, 0.08)";
      ctx.fillRect(x95, box.y, x17 - x95, box.h);
      ctx.fillStyle = "rgba(255, 183, 77, 0.07)";
      ctx.fillRect(x17, box.y, x24 - x17, box.h);
      ctx.restore();
    }

    function drawMiniChart(ctx, p, cfg, refCurves, activePts, opVal, valStr) {
      drawPanelFrame(ctx, p, cfg.title, 0);
      var box = { x: p.x + 42, y: p.y + 25, w: Math.max(80, p.w - 52), h: Math.max(62, p.h - 52) };
      var plot = createPlot(ctx, box, {
        xMin: 5, xMax: 24,
        yMin: cfg.yMin, yMax: cfg.yMax, yLog: !!cfg.yLog,
        xTicks: [{ v: 5, l: "5" }, { v: 10, l: "10" }, { v: 15, l: "15" }, { v: 20, l: "20" }, { v: 24, l: "24" }],
        yTicks: cfg.yTicks,
        xLabel: "gm/ID [V\u207B\u00B9]",
        yLabel: cfg.yLabel
      });

      shadeBands(ctx, plot, box);

      // Tiny region watermark along top edge (strong / moderate / weak)
      if (box.w >= 170) {
        drawTextClamped(ctx, L("強", "Str"), plot.sx(7.2), box.y + 8, box, { fs: 8.5, color: "rgba(79,195,247,0.7)", align: "center" });
        drawTextClamped(ctx, L("中反転", "Mod"), plot.sx(13.2), box.y + 8, box, { fs: 8.5, color: "rgba(139,195,74,0.85)", align: "center" });
        drawTextClamped(ctx, L("弱", "Wk"), plot.sx(20.5), box.y + 8, box, { fs: 8.5, color: "rgba(255,183,77,0.8)", align: "center" });
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();

      // Ghost reference L curves (0.15, 0.50, 1.00 um)
      for (var ri = 0; ri < refCurves.length; ri++) {
        var rc = refCurves[ri];
        var ptsR = rc.pts.map(function (q) { return [plot.sx(q[0]), plot.syClamped(q[1])]; });
        strokeCurve(ctx, ptsR, rc.color, 1.25, [3, 3]);
      }
      // Active L curve
      var ptsA = activePts.map(function (q) { return [plot.sx(q[0]), plot.syClamped(q[1])]; });
      strokeCurve(ctx, ptsA, cfg.color, 2.5);

      // Vertical cursor line at current gm/ID
      var xOp = plot.sx(st.gmid);
      var yOp = plot.syClamped(opVal);
      strokeCurve(ctx, [[xOp, box.y], [xOp, box.y + box.h]], "rgba(247, 217, 111, 0.40)", 1.1, [3, 3]);
      drawDot(ctx, xOp, yOp, 4.5, COL.gold, "rgba(247, 217, 111, 0.28)");

      var placed = [];
      var bx = xOp > box.x + box.w * 0.55 ? xOp - 44 : xOp + 44;
      var by = yOp < box.y + 26 ? yOp + 18 : yOp - 16;
      drawBadge(ctx, valStr, bx, by, box,
        { color: COL.gold, border: COL.gold, mono: true, fs: 8.8, px: 4.5, py: 2 }, placed);
      ctx.restore();
    }

    function draw() {
      var sc = setupCanvas(ui.canvas, ui.canvasWrap, 456, 760);
      var ctx = sc.ctx, W = sc.W, H = sc.H, stacked = sc.stacked;

      var pad = 10, gap = 10;
      var legH = 20;
      var topY = pad + legH;
      var panels;
      if (stacked) {
        var ph = Math.floor((H - topY - pad - gap * 3) / 4);
        panels = [0, 1, 2, 3].map(function (i) {
          return { x: pad, y: topY + i * (ph + gap), w: W - 2 * pad, h: ph };
        });
      } else {
        var pw = Math.floor((W - 2 * pad - gap) / 2);
        var ph2 = Math.floor((H - topY - pad - gap) / 2);
        panels = [
          { x: pad,            y: topY,            w: pw, h: ph2 },
          { x: pad + pw + gap, y: topY,            w: W - 2 * pad - gap - pw, h: ph2 },
          { x: pad,            y: topY + ph2 + gap, w: pw, h: H - topY - pad - gap - ph2 },
          { x: pad + pw + gap, y: topY + ph2 + gap, w: W - 2 * pad - gap - pw, h: H - topY - pad - gap - ph2 }
        ];
      }

      // Top compact legend showing active L vs dashed reference lengths
      drawLegendRow(ctx, [
        { label: L("選択 L = " + fmtNum(st.L, 2) + " \u00B5m", "Active L = " + fmtNum(st.L, 2) + " \u00B5m"), color: COL.gold, w: 2.6 },
        { label: "L=0.15\u00B5m", color: "rgba(239,154,154,0.65)", w: 1.3, dash: [3, 3] },
        { label: "L=0.50\u00B5m", color: "rgba(79,195,247,0.65)", w: 1.3, dash: [3, 3] },
        { label: "L=1.00\u00B5m", color: "rgba(179,157,219,0.65)", w: 1.3, dash: [3, 3] }
      ], pad + 4, pad + 8, W - 2 * pad - 8);

      var xs = [];
      for (var g = 5.0; g <= 24.01; g += 0.5) xs.push(g);
      var refLs = [
        { L: 0.15, color: "rgba(239,154,154,0.50)" },
        { L: 0.50, color: "rgba(79,195,247,0.50)" },
        { L: 1.00, color: "rgba(179,157,219,0.50)" }
      ];

      function sampleCurve(L_val, key) {
        return xs.map(function (gv) { return [gv, evalGmId(gv, L_val)[key]]; });
      }
      function refSet(key) {
        return refLs.map(function (r) { return { color: r.color, pts: sampleCurve(r.L, key) }; });
      }

      var cur = evalGmId(st.gmid, st.L);
      var id_uA = st.gm / st.gmid;        // uS / (V^-1) = uA
      var w_um = id_uA / cur.jd;          // uA / (uA/um) = um
      var wl = w_um / st.L;

      // 1) Intrinsic Gain gm*ro
      drawMiniChart(ctx, panels[0], {
        title: L("\u2460 固有利得 gm\u00B7ro（大きいほど高利得）", "1. Intrinsic Gain gm\u00B7ro"),
        yMin: 0, yMax: 240, yLog: false,
        yTicks: [{ v: 0, l: "0" }, { v: 60, l: "60" }, { v: 120, l: "120" }, { v: 180, l: "180" }, { v: 240, l: "240" }],
        yLabel: "V/V", color: COL.blue
      }, refSet("gmro"), sampleCurve(st.L, "gmro"), cur.gmro,
      fmtNum(cur.gmro, 0) + " (" + fmtNum(cur.gmroDb, 1) + "dB)");

      // 2) Transit frequency fT (log)
      drawMiniChart(ctx, panels[1], {
        title: L("\u2461 遷移周波数 fT（高いほど高速）", "2. Transit Frequency fT"),
        yMin: 0.05, yMax: 30, yLog: true,
        yTicks: [{ v: 0.1, l: "0.1" }, { v: 1, l: "1" }, { v: 10, l: "10" }],
        yLabel: "GHz", color: COL.teal
      }, refSet("ftGHz"), sampleCurve(st.L, "ftGHz"), cur.ftGHz,
      cur.ftGHz >= 1 ? (fmtNum(cur.ftGHz, 2) + " GHz") : (fmtNum(cur.ftGHz * 1000, 0) + " MHz"));

      // 3) Current density ID/W (log)
      drawMiniChart(ctx, panels[2], {
        title: L("\u2462 電流密度 ID/W（幅 W の逆算カギ）", "3. Current Density ID/W"),
        yMin: 0.03, yMax: 150, yLog: true,
        yTicks: [{ v: 0.1, l: "0.1" }, { v: 1, l: "1" }, { v: 10, l: "10" }, { v: 100, l: "100" }],
        yLabel: "\u00B5A/\u00B5m", color: COL.amber
      }, refSet("jd"), sampleCurve(st.L, "jd"), cur.jd,
      fmtNum(cur.jd, cur.jd >= 10 ? 1 : 2) + " \u00B5A/\u00B5m");

      // 4) Speed x Power-Efficiency FoM (gm/ID)*fT
      var activeFomPts = sampleCurve(st.L, "fom");
      var maxFom = 1;
      for (var fi = 0; fi < activeFomPts.length; fi++) maxFom = Math.max(maxFom, activeFomPts[fi][1]);
      var refFom = refSet("fom");
      var topFom = Math.max(maxFom * 1.25, 16);
      var fomMax = topFom > 80 ? 140 : (topFom > 35 ? 80 : 32);
      var fStep = fomMax / 4;
      drawMiniChart(ctx, panels[3], {
        title: L("\u2463 電力効率\u00D7速度 FoM = (gm/ID)\u00B7fT", "4. Efficiency \u00D7 Speed FoM"),
        yMin: 0, yMax: fomMax, yLog: false,
        yTicks: [0, 1, 2, 3, 4].map(function (k) { return { v: k * fStep, l: String(Math.round(k * fStep)) }; }),
        yLabel: "GHz/V", color: COL.green
      }, refFom, activeFomPts, cur.fom,
      fmtNum(cur.fom, 1) + " GHz/V");

      var regJa = cur.region === "weak" ? "弱反転 (省電力)" : (cur.region === "mod" ? "中反転 (最適帯\u25CE)" : "強反転 (高速)");
      var regEn = cur.region === "weak" ? "Weak Inv." : (cur.region === "mod" ? "Moderate (Sweet Spot)" : "Strong Inv.");
      var wStr = w_um >= 100 ? (fmtNum(w_um, 0) + " \u00B5m") : (fmtNum(w_um, w_um >= 10 ? 1 : 2) + " \u00B5m");

      ui.renderMetrics([
        { label: L("必要電流 ID = gm/(gm/ID)", "Required ID = gm/(gm/ID)"), value: fmtNum(id_uA, id_uA >= 10 ? 1 : 2) + " \u00B5A", state: "ok" },
        { label: L("自動逆算幅 W = ID/(ID/W)", "Sized Width W = ID/(ID/W)"), value: wStr + " (W/L=" + fmtNum(wl, wl >= 10 ? 0 : 1) + ")", state: w_um > 150 ? "warn" : "ok" },
        { label: L("固有利得 gm\u00B7ro", "Intrinsic Gain gm\u00B7ro"), value: fmtNum(cur.gmro, 0) + " (" + fmtNum(cur.gmroDb, 1) + " dB)", state: cur.gmroDb >= 30 ? "ok" : "warn" },
        { label: L("実効 V* = 2/(gm/ID)", "Eff. V* = 2/(gm/ID)"), value: fmtNum(cur.vstar, 0) + " mV \u00B7 " + L(regJa, regEn), state: cur.region === "mod" ? "ok" : "" }
      ]);

      if (cur.region === "weak") {
        ui.noteEl.textContent = L(
          "弱反転（gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹）：必要な電流はわずか " + fmtNum(id_uA, 2) + " µA と超省電力ですが、電流密度 ID/W が急落するため幅 W が " + wStr + " まで肥大し、fT も " + (cur.ftGHz >= 1 ? fmtNum(cur.ftGHz, 2) + " GHz" : fmtNum(cur.ftGHz * 1000, 0) + " MHz") + " へ低下します。",
          "Weak inversion (gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹): tiny bias current (" + fmtNum(id_uA, 2) + " µA), but low current density ID/W inflates width W to " + wStr + " and slows fT down."
        );
      } else if (cur.region === "mod") {
        ui.noteEl.textContent = L(
          "中反転スイートスポット（gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹）：右下グラフの FoM = (gm/ID)·fT の山頂付近！ 目標 gm = " + fmtNum(st.gm, 0) + " µS を ID = " + fmtNum(id_uA, 1) + " µA・幅 W = " + wStr + " で無理なく実現し、利得・速度・面積のバランスが最良です。",
          "Moderate-inversion sweet spot (gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹): near the peak of the efficiency×speed FoM bell curve! Achieves gm = " + fmtNum(st.gm, 0) + " µS at ID = " + fmtNum(id_uA, 1) + " µA and W = " + wStr + "."
        );
      } else {
        ui.noteEl.textContent = L(
          "強反転（gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹）：fT が最大化し幅 W も " + wStr + " と小型になりますが、同じ gm を得るのに ID = " + fmtNum(id_uA, 1) + " µA と電流を多く食い、V* = " + fmtNum(cur.vstar, 0) + " mV のヘッドルームも消費します。カレントミラーや超高速段向き。",
          "Strong inversion (gm/ID = " + fmtNum(st.gmid, 1) + " V⁻¹): maximum fT and compact width W = " + wStr + ", at the cost of higher current ID = " + fmtNum(id_uA, 1) + " µA and larger overdrive V* = " + fmtNum(cur.vstar, 0) + " mV. Ideal for current mirrors and high-speed stages."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // WIDGET 6: tau_scaling_lab (Ex 03 — 3D Hybrid Bonding Gear Ratio, P=αCV²f & W2W Yield)
  // ===========================================================================
  function mountTauScalingLab(host, presetOpt, EN) {
    var L = function (ja, en) { return EN ? en : ja; };

    var PRESETS = {
      npu: {
        ja: "NPU 4コア並列 (1.5µm / 0.55V)",
        en: "NPU 4-Core Parallel (1.5µm / 0.55V)",
        pitch: 1.5, vdd: 0.55, areaRatio: 1.70, dieYield: 85
      },
      gpu: {
        ja: "GPU ゲーム負荷 (1.5µm / 0.60V)",
        en: "GPU Gaming Load (1.5µm / 0.60V)",
        pitch: 1.5, vdd: 0.60, areaRatio: 0.96, dieYield: 85
      },
      dsp_trap: {
        ja: "1世代目DSPの罠 (面積0.60×)",
        en: "Gen-1 DSP Thermal Trap (Area 0.60×)",
        pitch: 1.5, vdd: 0.78, areaRatio: 0.60, dieYield: 85
      },
      cpu: {
        ja: "CPU 重負荷 (1.5µm / 1.00V)",
        en: "CPU Heavy Load (1.5µm / 1.00V)",
        pitch: 1.5, vdd: 1.00, areaRatio: 0.78, dieYield: 85
      },
      birdcage: {
        ja: "粗い接合 10µm（鳥かご配線）",
        en: "Coarse 10µm Pitch (Birdcage Routing)",
        pitch: 10.0, vdd: 0.85, areaRatio: 1.00, dieYield: 92
      }
    };

    var initKey = PRESETS[presetOpt] ? presetOpt : "npu";
    var st = {
      preset: initKey,
      pitch: PRESETS[initKey].pitch,
      vdd: PRESETS[initKey].vdd,
      areaRatio: PRESETS[initKey].areaRatio,
      dieYield: PRESETS[initKey].dieYield
    };

    var ui = buildShell(host, {
      titleJa: "3D ハイブリッド接合（ギア比・鳥かご配線）＆ 電力密度・W2W 歩留まりシミュレータ",
      titleEn: "3D Hybrid-Bonding Gear Ratio, Power Density & W2W Yield Simulator"
    }, EN);

    var pBtns = {};
    var pKeys = ["npu", "gpu", "dsp_trap", "cpu", "birdcage"];
    for (var i = 0; i < pKeys.length; i++) {
      (function (k) {
        pBtns[k] = ui.addButton(L(PRESETS[k].ja, PRESETS[k].en), function () {
          st.preset = k;
          st.pitch = PRESETS[k].pitch;
          st.vdd = PRESETS[k].vdd;
          st.areaRatio = PRESETS[k].areaRatio;
          st.dieYield = PRESETS[k].dieYield;
          slPitch.set(st.pitch);
          slVdd.set(st.vdd);
          slArea.set(st.areaRatio);
          slYield.set(st.dieYield);
          syncPresetBtns();
          draw();
        }, k === initKey);
      })(pKeys[i]);
    }

    function syncPresetBtns() {
      for (var j = 0; j < pKeys.length; j++) {
        ui.setBtnActive(pBtns[pKeys[j]], pKeys[j] === st.preset);
      }
    }

    var slPitch = ui.addSlider({
      label: L("縦柱ピッチ (µm)", "Bond Pitch (µm)"),
      min: 0.72, max: 10.0, step: 0.02, value: st.pitch,
      fmt: function (v) { return fmtNum(v, 2) + " µm"; },
      onInput: function (v) { st.pitch = v; st.preset = ""; syncPresetBtns(); draw(); }
    });
    var slVdd = ui.addSlider({
      label: L("動作電圧 V_DD (V)", "Supply V_DD (V)"),
      min: 0.50, max: 1.05, step: 0.01, value: st.vdd,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vdd = v; st.preset = ""; syncPresetBtns(); draw(); }
    });
    var slArea = ui.addSlider({
      label: L("投影面積比 (対2D)", "Footprint Ratio"),
      min: 0.55, max: 1.80, step: 0.02, value: st.areaRatio,
      fmt: function (v) { return fmtNum(v, 2) + "×"; },
      onInput: function (v) { st.areaRatio = v; st.preset = ""; syncPresetBtns(); draw(); }
    });
    var slYield = ui.addSlider({
      label: L("単層ダイ歩留まり", "Single-Die Yield"),
      min: 65, max: 96, step: 1, value: st.dieYield,
      fmt: function (v) { return fmtNum(v, 0) + "%"; },
      onInput: function (v) { st.dieYield = v; st.preset = ""; syncPresetBtns(); draw(); }
    });

    function compute() {
      var mPitch = 0.72; // 720 nm horizontal routing pitch
      var gear = st.pitch / mPitch;
      var viaDensityK = 1000.0 / (st.pitch * st.pitch); // k-vias / mm^2
      // Wire length factor relative to 2D baseline:
      // At gear <= 2.5, folding cuts long wires (~0.62x avg C_eff); at large gear, birdcage detour adds overhead.
      var detour = Math.max(0, (gear - 2.5) * 0.042);
      var wireFactor = clamp(0.62 + detour, 0.55, 1.35);
      // Relative dynamic power P / P_2D = wireFactor * (Vdd / 0.85)^2
      var vRef = 0.85;
      var vFactor = (st.vdd / vRef) * (st.vdd / vRef);
      var relPower = wireFactor * vFactor;
      // Power density ratio relative to 2D baseline = relPower / footprintRatio
      var relDensity = relPower / st.areaRatio;
      // Composite W2W yield = Y_die^2 * Y_bond (0.95)
      var ySingle = st.dieYield / 100.0;
      var yW2W = ySingle * ySingle * 0.95;
      var yD2W = ySingle * 0.97; // KGD pre-tested
      return {
        gear: gear,
        viaDensityK: viaDensityK,
        wireFactor: wireFactor,
        relPower: relPower,
        relDensity: relDensity,
        yW2W: yW2W,
        yD2W: yD2W
      };
    }

    function draw() {
      var res = compute();
      var sc = setupCanvas(ui.canvas, ui.canvasWrap, 290, 490);
      var ctx = sc.ctx;
      var panels = splitTwoPanels(sc.W, sc.H, sc.stacked, 0.52, 0.50);
      var pL = panels[0];
      var pR = panels[1];

      // --- Left Panel: 3D Cross-section & Gear Ratio / Birdcage Visualization ---
      drawPanelFrame(ctx, pL, L("縦柱ピッチと「鳥かご配線」断面", "Bond Pitch & Routing Detour Cross-Section"));
      var lx = pL.x + 14;
      var lw = pL.w - 28;
      var topY = pL.y + 42;
      var tierH = 42;
      var gapH = 66;
      var botY = topY + tierH + gapH;

      // Top & Bottom active silicon tiers
      roundRect(ctx, lx, topY, lw, tierH, 6);
      ctx.fillStyle = "rgba(79,195,247,0.16)";
      ctx.fill();
      ctx.strokeStyle = COL.blue;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawTextClamped(ctx, L("上層ダイ（ロジック半分）", "Top Die (Folded Logic)"), lx + lw * 0.5, topY + tierH * 0.5, { x: lx, y: topY, w: lw, h: tierH }, { fs: 10.5, weight: "700", color: COL.blue, align: "center" });

      roundRect(ctx, lx, botY, lw, tierH, 6);
      ctx.fillStyle = "rgba(128,203,196,0.16)";
      ctx.fill();
      ctx.strokeStyle = COL.teal;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawTextClamped(ctx, L("下層ダイ（ロジック半分）", "Bottom Die (Folded Logic)"), lx + lw * 0.5, botY + tierH * 0.5, { x: lx, y: botY, w: lw, h: tierH }, { fs: 10.5, weight: "700", color: COL.teal, align: "center" });

      // Number of pillars shown inversely scales with pitch
      var nPillars = clamp(Math.round(14 / Math.sqrt(st.pitch)), 2, 16);
      var stepX = lw / (nPillars + 1);
      var pillarW = clamp(Math.round(stepX * 0.24), 4, 14);
      var isDirect = res.gear < 3.0;
      var viaCol = isDirect ? COL.gold : (res.gear < 6.5 ? COL.amber : COL.coral);

      // Draw Cu-Cu pillars
      for (var k = 1; k <= nPillars; k++) {
        var cx = lx + k * stepX;
        ctx.fillStyle = viaCol;
        ctx.fillRect(cx - pillarW * 0.5, topY + tierH + 6, pillarW, gapH - 12);
        // Bonding seam line
        ctx.strokeStyle = COL.bg;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - pillarW * 0.5 - 1, topY + tierH + gapH * 0.5);
        ctx.lineTo(cx + pillarW * 0.5 + 1, topY + tierH + gapH * 0.5);
        ctx.stroke();
      }

      // Draw signal routing path from a logic cell on top-left to bottom-left
      var cellX = lx + lw * 0.23;
      // Find nearest pillar to cellX
      var bestX = lx + stepX;
      var bestDist = 1e9;
      for (var m = 1; m <= nPillars; m++) {
        var px = lx + m * stepX;
        if (Math.abs(px - cellX) < bestDist) {
          bestDist = Math.abs(px - cellX);
          bestX = px;
        }
      }
      ctx.save();
      ctx.strokeStyle = isDirect ? COL.green : COL.red;
      ctx.lineWidth = 2.4;
      ctx.setLineDash(isDirect ? [] : [4, 3]);
      ctx.beginPath();
      ctx.moveTo(cellX, topY + tierH - 4);
      ctx.lineTo(cellX, topY + tierH + 5);
      ctx.lineTo(bestX, topY + tierH + 5);
      ctx.lineTo(bestX, botY - 5);
      ctx.lineTo(cellX, botY - 5);
      ctx.lineTo(cellX, botY + 4);
      ctx.stroke();
      ctx.restore();

      // Status caption inside left panel
      var capY = botY + tierH + 18;
      var gearStatus = isDirect
        ? L("直通階段モード（ギア比 " + fmtNum(res.gear, 1) + "× < 3）", "Direct Staircase (Gear " + fmtNum(res.gear, 1) + "× < 3)")
        : L("鳥かご迂回発生（ギア比 " + fmtNum(res.gear, 1) + "×）", "Birdcage Detour (Gear " + fmtNum(res.gear, 1) + "×)");
      drawTextClamped(ctx, gearStatus, lx + lw * 0.5, capY, { x: pL.x, y: capY - 10, w: pL.w, h: 20 }, { fs: 11, weight: "700", color: isDirect ? COL.green : COL.coral, align: "center" });

      var subCap = L("縦柱密度：" + fmtNum(res.viaDensityK, res.viaDensityK >= 100 ? 0 : 1) + " 千本/mm²（6µm比 " + fmtNum(36 / (st.pitch * st.pitch), 1) + "倍）",
                     "Via density: " + fmtNum(res.viaDensityK, res.viaDensityK >= 100 ? 0 : 1) + "k /mm² (" + fmtNum(36 / (st.pitch * st.pitch), 1) + "× vs 6µm)");
      drawTextClamped(ctx, subCap, lx + lw * 0.5, capY + 20, { x: pL.x, y: capY + 10, w: pL.w, h: 20 }, { fs: 9.8, mono: true, color: COL.muted, align: "center" });

      // --- Right Panel: Relative Power, Power Density & W2W Yield Bars ---
      drawPanelFrame(ctx, pR, L("電力・発熱密度・歩留まり（対2D基準）", "Power, Thermal Density & W2W Yield"));
      var rx = pR.x + 14;
      var rw = pR.w - 28;
      var bars = [
        {
          lbl: L("消費電力（P ∝ C·V²）", "Dynamic Power (∝ C·V²)"),
          val: res.relPower,
          max: 1.6,
          txt: fmtNum(res.relPower * 100, 0) + "%",
          col: res.relPower <= 0.65 ? COL.green : (res.relPower <= 1.0 ? COL.blue : COL.coral),
          refAt: 1.0
        },
        {
          lbl: L("発熱密度（電力 ÷ 投影面積）", "Thermal Density (P / Area)"),
          val: res.relDensity,
          max: 1.6,
          txt: fmtNum(res.relDensity, 2) + "×",
          col: res.relDensity <= 0.85 ? COL.teal : (res.relDensity <= 1.05 ? COL.amber : COL.red),
          refAt: 1.0
        },
        {
          lbl: L("W2W 総合歩留まり（Y²×0.95）", "W2W Composite Yield (Y²×0.95)"),
          val: res.yW2W,
          max: 1.0,
          txt: fmtNum(res.yW2W * 100, 1) + "%",
          col: res.yW2W >= 0.72 ? COL.blue : (res.yW2W >= 0.60 ? COL.amber : COL.coral),
          refAt: null
        },
        {
          lbl: L("参考：D2W 良品選別（KGD）", "Ref: D2W Known-Good-Die"),
          val: res.yD2W,
          max: 1.0,
          txt: fmtNum(res.yD2W * 100, 1) + "%",
          col: COL.lavender,
          refAt: null
        }
      ];

      var rowStart = pR.y + 40;
      var rowStep = Math.floor((pR.h - 54) / bars.length);
      for (var bi = 0; bi < bars.length; bi++) {
        var b = bars[bi];
        var by = rowStart + bi * rowStep;
        drawTextClamped(ctx, b.lbl, rx, by + 6, { x: rx, y: by, w: rw - 56, h: 14 }, { fs: 10, color: COL.fg });
        drawTextClamped(ctx, b.txt, rx + rw, by + 6, { x: rx, y: by, w: rw, h: 14 }, { fs: 10.5, weight: "700", mono: true, color: b.col, align: "right" });
        var barY = by + 17;
        var barH = 14;
        roundRect(ctx, rx, barY, rw, barH, 4);
        ctx.fillStyle = COL.grid;
        ctx.fill();
        var fillW = clamp(b.val / b.max, 0.02, 1.0) * rw;
        roundRect(ctx, rx, barY, fillW, barH, 4);
        ctx.fillStyle = b.col;
        ctx.fill();
        if (b.refAt !== null) {
          var refX = rx + (b.refAt / b.max) * rw;
          ctx.strokeStyle = COL.fg;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(refX, barY - 2);
          ctx.lineTo(refX, barY + barH + 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Metrics strip
      var powDeltaPct = (res.relPower - 1.0) * 100;
      ui.renderMetrics([
        {
          label: L("ギア比 (対720nm)", "Gear Ratio (vs 720nm)"),
          value: fmtNum(res.gear, 2) + "×",
          state: isDirect ? "ok" : "warn"
        },
        {
          label: L("電力変化 (対2D)", "Power vs 2D"),
          value: fmtSigned(powDeltaPct, 0) + "%",
          state: res.relPower <= 0.75 ? "ok" : (res.relPower > 1.05 ? "bad" : "")
        },
        {
          label: L("電力密度 (対2D)", "Thermal Density"),
          value: fmtNum(res.relDensity, 2) + "×",
          state: res.relDensity <= 0.90 ? "ok" : (res.relDensity > 1.05 ? "bad" : "warn")
        },
        {
          label: L("W2W 総合歩留まり", "W2W Yield"),
          value: fmtNum(res.yW2W * 100, 1) + "%",
          state: res.yW2W >= 0.70 ? "" : "warn"
        }
      ]);

      // Dynamic physical commentary
      if (!isDirect) {
        ui.noteEl.textContent = L(
          "ギア比が " + fmtNum(res.gear, 1) + " 倍と粗いため、横配線から縦柱へ迂回する「鳥かご配線」が発生し、抵抗 R と容量 C が増えて 3D 化の利点が薄れます。ロジック内部を 2 階建てに折るにはギア比 3 未満（1.5 µm 級）が境界線です。",
          "At a gear ratio of " + fmtNum(res.gear, 1) + "×, signals detour horizontally to reach coarse vias ('birdcage routing'), increasing RC and erasing 3D gains. Sub-3× gear ratio (~1.5 µm) is the threshold for true intra-logic folding."
        );
      } else if (res.relDensity > 1.05) {
        ui.noteEl.textContent = L(
          "要注意：3D 化で電力が " + fmtNum(res.relPower * 100, 0) + "% になっても、投影面積が " + fmtNum(st.areaRatio, 2) + " 倍まで縮む（または電圧 " + fmtNum(st.vdd, 2) + " V が高いまま）と、電力密度は平面比 " + fmtNum(res.relDensity, 2) + " 倍へ悪化します。1世代目 DSP や CPU ターボ時と同じ発熱の罠です。",
          "Thermal trap: even if total power drops, shrinking footprint to " + fmtNum(st.areaRatio, 2) + "× or running at " + fmtNum(st.vdd, 2) + " V pushes power density to " + fmtNum(res.relDensity, 2) + "× planar—just like the Gen-1 DSP or turbo CPU."
        );
      } else {
        ui.noteEl.textContent = L(
          "ギア比 " + fmtNum(res.gear, 2) + "× で配線を短縮しつつ、V_DD = " + fmtNum(st.vdd, 2) + " V へ低電圧化できたため、電力は平面比 " + fmtNum(res.relPower * 100, 0) + "%・電力密度は " + fmtNum(res.relDensity, 2) + " 倍へ低減。ただし W2W は単層 " + fmtNum(st.dieYield, 0) + "% でも総合歩留まり " + fmtNum(res.yW2W * 100, 1) + "%（D2W なら " + fmtNum(res.yD2W * 100, 1) + "%）まで落ちるコスト課題が残ります。",
          "Sub-3× gear ratio (" + fmtNum(res.gear, 2) + "×) plus voltage scaling to " + fmtNum(st.vdd, 2) + " V cuts power to " + fmtNum(res.relPower * 100, 0) + "% and thermal density to " + fmtNum(res.relDensity, 2) + "× planar—though W2W composite yield drops to " + fmtNum(res.yW2W * 100, 1) + "% vs " + fmtNum(res.yD2W * 100, 1) + "% for D2W."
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
    spole_bode_lab:    mountSpoleBodeLab,
    sky130_sizer_lab:  mountSky130SizerLab,
    transistor_3d_lab: mountTransistor3dLab,
    roofline_hbm_lab:  mountRooflineHbmLab,
    gm_id_lab:         mountGmIdLab,
    tau_scaling_lab:   mountTauScalingLab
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
  if (root) root.ZAnalogDemosExt2 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

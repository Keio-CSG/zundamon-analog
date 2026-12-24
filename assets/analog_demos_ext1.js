/* ============================================================================
 * ずんだもんと学ぶアナログ回路 — Extended Interactive CMOS Lab Suite (Ext 1)
 * Zero-dependency, bilingual (JA / EN), HiDPI Canvas2D, responsive (340px–740px+)
 *
 * Host markup:
 *   <div class="z-demo-card" data-zdemo="DEMO_ID" data-preset="OPTIONAL_PRESET">
 *     ... <div class="z-demo-mount"></div> ...
 *   </div>
 *
 * Supported DEMO_IDs:
 *   1. body_effect_lab  (Ep 02)
 *   2. gm_tangent_lab   (Ep 03)
 *   3. mirror_lab       (Ep 04)
 *   4. noise_scope_lab  (Ep 09)
 *   5. miller_cap_lab   (Ep 10)
 * ============================================================================ */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Teaching CMOS Device Constants & Oscilloscope Color Palette
  // ---------------------------------------------------------------------------
  var DEV = {
    VDD: 1.8,        // Supply voltage [V]
    K: 2.0,          // Base NMOS mu_n*Cox*(W/L) [mA/V^2]
    VTH0: 0.40,      // Zero-bias threshold voltage [V]
    LAM0: 0.10,      // Channel-length modulation at L0=0.18um [V^-1]
    L0: 0.18,        // Reference minimum channel length [um]
    GAMMA_B: 0.45,   // Body-effect coefficient [V^0.5]
    PHI2F: 0.70      // Surface potential 2*phi_F [V]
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
  // 2. Numeric, Formatting & Scaling Helpers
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
    digits = digits === undefined ? 2 : digits;
    v = fin(v, 0);
    var eps = 0.5 * Math.pow(10, -digits);
    if (Math.abs(v) < eps) v = 0;
    var s = Math.abs(v).toFixed(digits);
    return (v < 0 ? "\u2212" : "+") + s;
  }

  function fmtOhmK(kOhm) {
    if (!isFinite(kOhm) || kOhm > 1e8) return "\u221E";
    if (kOhm >= 1000) return fmtNum(kOhm / 1000, kOhm >= 10000 ? 1 : 2) + " M\u03A9";
    if (kOhm >= 1) return fmtNum(kOhm, kOhm >= 100 ? 0 : (kOhm >= 10 ? 1 : 2)) + " k\u03A9";
    return fmtNum(kOhm * 1000, 0) + " \u03A9";
  }

  function fmtFreq(hz) {
    if (!isFinite(hz) || hz <= 0) return "\u221E";
    if (hz >= 1e9) return fmtNum(hz / 1e9, hz >= 100e9 ? 0 : (hz >= 10e9 ? 1 : 2)) + " GHz";
    if (hz >= 1e6) return fmtNum(hz / 1e6, hz >= 100e6 ? 0 : (hz >= 10e6 ? 1 : 2)) + " MHz";
    if (hz >= 1e3) return fmtNum(hz / 1e3, hz >= 100e3 ? 0 : (hz >= 10e3 ? 1 : 2)) + " kHz";
    return fmtNum(hz, hz >= 100 ? 0 : 1) + " Hz";
  }

  function fmtCurrMa(iMa) {
    iMa = fin(iMa, 0);
    if (Math.abs(iMa) >= 0.1) return fmtNum(iMa, 3) + " mA";
    return fmtNum(iMa * 1000, 1) + " \u00B5A";
  }

  function fmtCurrUa(uA) {
    uA = fin(uA, 0);
    if (Math.abs(uA) >= 1000) return fmtNum(uA / 1000, 2) + " mA";
    return fmtNum(uA, Math.abs(uA) >= 100 ? 1 : 1) + " \u00B5A";
  }

  function fmtCurrUaCompact(uA) {
    uA = fin(uA, 0);
    if (Math.abs(uA) >= 1000) return fmtNum(uA / 1000, 2) + "mA";
    return fmtNum(uA, Math.abs(uA) >= 100 ? 0 : 1) + "\u00B5A";
  }

  function logMap(u01, lo, hi) {
    return lo * Math.pow(hi / lo, clamp(u01, 0, 1));
  }

  function logUnmap(val, lo, hi) {
    return clamp(Math.log(Math.max(val, lo) / lo) / Math.log(hi / lo), 0, 1);
  }

  function niceCeil(val) {
    val = Math.max(fin(val, 1), 1e-9);
    var exp = Math.floor(Math.log10(val));
    var base = Math.pow(10, exp);
    var f = val / base;
    var nf = f <= 1 ? 1 : (f <= 1.2 ? 1.2 : (f <= 1.5 ? 1.5 : (f <= 2 ? 2 : (f <= 2.5 ? 2.5 : (f <= 3 ? 3 : (f <= 4 ? 4 : (f <= 5 ? 5 : (f <= 6 ? 6 : (f <= 8 ? 8 : 10)))))))));
    return nf * base;
  }

  function fmtTick(v) {
    var av = Math.abs(v);
    if (av < 1e-12) return "0";
    if (av >= 100) return fmtNum(v, 0);
    if (av >= 10) return Math.abs(v - Math.round(v)) < 1e-6 ? fmtNum(v, 0) : fmtNum(v, 1);
    if (av >= 1) return Math.abs(v - Math.round(v)) < 1e-6 ? fmtNum(v, 0) : (Math.abs(v * 10 - Math.round(v * 10)) < 1e-5 ? fmtNum(v, 1) : fmtNum(v, 2));
    return Math.abs(v * 10 - Math.round(v * 10)) < 1e-5 ? fmtNum(v, 1) : fmtNum(v, 2);
  }

  // Deterministic seeded Gaussian array (mean = 0, exact RMS = 1.0)
  function buildUnitGaussianNoise(n, seed) {
    var s = (seed >>> 0) || 133791;
    function nextU() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var arr = new Array(n);
    var sum = 0;
    for (var i = 0; i < n; i += 2) {
      var u1 = Math.max(1e-7, nextU());
      var u2 = nextU();
      var r = Math.sqrt(-2 * Math.log(u1));
      var g0 = r * Math.cos(2 * Math.PI * u2);
      var g1 = r * Math.sin(2 * Math.PI * u2);
      arr[i] = g0;
      sum += g0;
      if (i + 1 < n) {
        arr[i + 1] = g1;
        sum += g1;
      }
    }
    var mean = sum / n;
    var sq = 0;
    for (var j = 0; j < n; j++) {
      arr[j] -= mean;
      sq += arr[j] * arr[j];
    }
    var rms = Math.sqrt(sq / n) || 1;
    for (var k = 0; k < n; k++) arr[k] /= rms;
    return arr;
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
      var tf = ratioTop || 0.50;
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
    if (maxW <= 12) return "";
    if (measureW(ctx, str) <= maxW) return str;
    var out = str;
    while (out.length > 1 && measureW(ctx, out + "\u2026") > maxW) {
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
      var maxTitleW = Math.max(40, p.w - 20 - (rightReserve || 0));
      ctx.fillText(truncateText(ctx, title, maxTitleW), p.x + 10, p.y + 7);
      ctx.restore();
    }
  }

  function rectsOverlap(a, b, pad) {
    pad = pad || 0;
    return !(
      a.x + a.w + pad <= b.x ||
      b.x + b.w + pad <= a.x ||
      a.y + a.h + pad <= b.y ||
      b.y + b.h + pad <= a.y
    );
  }

  function drawTextClamped(ctx, text, x, y, bounds, opts) {
    opts = opts || {};
    var fs = opts.fs || 10;
    var font = (opts.weight ? opts.weight + " " : "") + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    ctx.save();
    ctx.font = font;
    var maxW = Math.max(16, bounds.w - 6);
    var txt = truncateText(ctx, text, opts.maxW ? Math.min(opts.maxW, maxW) : maxW);
    ctx.fillStyle = opts.color || COL.fg;
    ctx.textBaseline = opts.baseline || "middle";
    var align = opts.align || "left";
    var tw = measureW(ctx, txt);
    var pad = 3;
    var tx = fin(x, bounds.x + pad);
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
    var minY = bounds.y + (opts.baseline === "top" ? 2 : (opts.baseline === "bottom" ? fs + 2 : fs * 0.6 + 1));
    var maxY = bounds.y + bounds.h - (opts.baseline === "bottom" ? 2 : (opts.baseline === "top" ? fs + 2 : fs * 0.6 + 1));
    ty = clamp(ty, minY, maxY);
    ctx.textAlign = align;
    ctx.fillText(txt, tx, ty);
    ctx.restore();
    var rx = align === "center" ? tx - tw * 0.5 : (align === "right" ? tx - tw : tx);
    var ry = opts.baseline === "top" ? ty : (opts.baseline === "bottom" ? ty - fs : ty - fs * 0.5);
    return { x: rx, y: ry, w: tw, h: fs };
  }

  function drawBadge(ctx, text, cx, cy, bounds, opts) {
    opts = opts || {};
    var fs = opts.fs || 9.5;
    var px = opts.px || 5;
    var py = opts.py || 2.5;
    ctx.save();
    ctx.font = "700 " + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    var maxTxtW = Math.max(20, bounds.w - px * 2 - 6);
    var txt = truncateText(ctx, text, maxTxtW);
    var tw = measureW(ctx, txt);
    var bw = tw + px * 2;
    var bh = fs + py * 2;
    var bx = clamp(fin(cx, bounds.x) - bw * 0.5, bounds.x + 2, bounds.x + bounds.w - bw - 2);
    var by = clamp(fin(cy, bounds.y) - bh * 0.5, bounds.y + 2, bounds.y + bounds.h - bh - 2);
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
    ctx.fillText(txt, bx + bw * 0.5, by + bh * 0.5 + 0.3);
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }

  function placeBadgeSafe(ctx, text, candidates, bounds, usedRects, opts) {
    opts = opts || {};
    var fs = opts.fs || 9.5;
    var px = opts.px || 5;
    var py = opts.py || 2.5;
    ctx.save();
    ctx.font = "700 " + fs + "px " + (opts.mono ? FONT_MONO : FONT_SANS);
    var maxTxtW = Math.max(20, bounds.w - px * 2 - 6);
    var txt = truncateText(ctx, text, maxTxtW);
    var tw = measureW(ctx, txt);
    ctx.restore();
    var bw = tw + px * 2;
    var bh = fs + py * 2;
    var chosen = null;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var bx = clamp(fin(c[0], bounds.x) - bw * 0.5, bounds.x + 3, bounds.x + bounds.w - bw - 3);
      var by = clamp(fin(c[1], bounds.y) - bh * 0.5, bounds.y + 3, bounds.y + bounds.h - bh - 3);
      var rect = { x: bx, y: by, w: bw, h: bh };
      var hit = false;
      for (var j = 0; j < usedRects.length; j++) {
        if (rectsOverlap(rect, usedRects[j], 3)) { hit = true; break; }
      }
      if (!hit) { chosen = [bx + bw * 0.5, by + bh * 0.5]; break; }
    }
    if (!chosen) {
      var fb = candidates[0] || [bounds.x + bounds.w * 0.5, bounds.y + 14];
      chosen = [fb[0], fb[1]];
    }
    var drawn = drawBadge(ctx, txt, chosen[0], chosen[1], bounds, opts);
    usedRects.push(drawn);
    return drawn;
  }

  function drawLegendRow(ctx, items, x, y, maxW) {
    ctx.save();
    ctx.font = "600 9.5px " + FONT_SANS;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var cx = x;
    var cy = y;
    var lineH = 14;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var lbl = truncateText(ctx, it.label, Math.max(24, maxW - 18));
      var tw = measureW(ctx, lbl);
      var segW = 15 + tw + 10;
      if (cx > x && cx + segW > x + maxW) {
        cx = x;
        cy += lineH;
      }
      ctx.save();
      if (it.swatch) {
        ctx.fillStyle = it.color;
        ctx.fillRect(cx, cy - 3.5, 10, 7);
      } else {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = it.w || 2;
        if (it.dash) ctx.setLineDash(it.dash);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 11, cy);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = COL.muted;
      ctx.fillText(lbl, cx + 14, cy + 0.5);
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

  function drawArrowHead(ctx, x, y, dx, dy, size, color) {
    var len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len;
    var px = -uy, py = ux;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - ux * size + px * size * 0.5, y - uy * size + py * size * 0.5);
    ctx.lineTo(x - ux * size - px * size * 0.5, y - uy * size - py * size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
    var lastYLabel = 1e9;
    var maxYTxtW = Math.max(18, (cfg.panelX !== undefined ? (box.x - cfg.panelX - 8) : 36));
    for (var j = 0; j < yTicks.length; j++) {
      var yv = yTicks[j].v !== undefined ? yTicks[j].v : yTicks[j];
      var yl = yTicks[j].l !== undefined ? yTicks[j].l : String(yv);
      var py = Math.round(sy(yv)) + 0.5;
      if (py < box.y - 1 || py > box.y + box.h + 1) continue;
      ctx.strokeStyle = (cfg.zeroLine && Math.abs(yv) < 1e-12) ? COL.axis : COL.grid;
      ctx.lineWidth = (cfg.zeroLine && Math.abs(yv) < 1e-12) ? 1.1 : 1;
      ctx.beginPath();
      ctx.moveTo(box.x, py);
      ctx.lineTo(box.x + box.w, py);
      ctx.stroke();
      if (!cfg.hideYLabels && Math.abs(py - lastYLabel) >= 14) {
        var yTxt = truncateText(ctx, yl, maxYTxtW);
        ctx.fillStyle = COL.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yTxt, box.x - 5, py);
        lastYLabel = py;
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
      ctx.fillText(truncateText(ctx, cfg.xLabel, box.w), box.x + box.w, box.y + box.h + 17);
    }
    if (cfg.yLabel) {
      ctx.font = "600 9.5px " + FONT_SANS;
      ctx.fillStyle = COL.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(truncateText(ctx, cfg.yLabel, box.w), box.x, box.y - 3);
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
      var id = "zdx-" + (++uidCounter);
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
  // DEMO 1: body_effect_lab (Ep 02 — Body Effect & Intrinsic Gain vs L)
  // ===========================================================================
  function mountBodyEffectLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "\u57FA\u677F\u52B9\u679C\uFF08V_th \u30B7\u30D5\u30C8\uFF09\uFF06 \u30C1\u30E3\u30CD\u30EB\u9577\u5909\u8ABF\u30FB\u56FA\u6709\u5229\u5F97\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF",
      titleEn: "Body Effect (V_th Shift) & Intrinsic Gain vs Channel Length Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      zero:   { vsb: 0.00, chL: 0.18, id: 0.20 },
      lifted: { vsb: 0.60, chL: 0.18, id: 0.20 },
      long_l: { vsb: 0.00, chL: 0.72, id: 0.20 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "zero";
    var st = {
      vsb: PRESETS[initKey].vsb,
      chL: PRESETS[initKey].chL,
      id: PRESETS[initKey].id,
      activePreset: initKey
    };

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["zero",   L("\u57FA\u677F=\u30BD\u30FC\u30B9 (V_SB=0)", "Bulk = Source (V_SB=0)")],
      ["lifted", L("\u30BD\u30FC\u30B9\u6D6E\u304D (V_SB=0.6V)", "Lifted Source (V_SB=0.6V)")],
      ["long_l", L("\u9577\u30C1\u30E3\u30CD\u30EB (L=0.72\u00B5m)", "Long Channel (L=0.72 \u00B5m)")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.vsb = c.vsb; st.chL = c.chL; st.id = c.id;
        st.activePreset = p[0];
        slVsb.set(st.vsb);
        slL.set(st.chL);
        slId.set(st.id);
        syncBtns();
        draw();
      }, initKey === p[0]);
    });

    var slVsb = ui.addSlider({
      label: "V_SB",
      min: 0.00, max: 1.20, step: 0.02, value: st.vsb,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vsb = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slL = ui.addSlider({
      label: L("\u30C1\u30E3\u30CD\u30EB\u9577 L", "Channel L"),
      min: 0.18, max: 1.00, step: 0.02, value: st.chL,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.chL = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slId = ui.addSlider({
      label: L("\u30D0\u30A4\u30A2\u30B9\u96FB\u6D41 I_D", "Bias I_D"),
      min: 0.05, max: 0.50, step: 0.01, value: st.id,
      fmt: function (v) { return fmtNum(v, 2) + " mA"; },
      onInput: function (v) { st.id = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 305, 540);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.50, 0.50);
      var pL = panels[0], pR = panels[1];

      // Physics
      var vth = DEV.VTH0 + DEV.GAMMA_B * (Math.sqrt(DEV.PHI2F + st.vsb) - Math.sqrt(DEV.PHI2F));
      var dvth = vth - DEV.VTH0;
      var eta = DEV.GAMMA_B / (2 * Math.sqrt(DEV.PHI2F + st.vsb));
      var lam = DEV.LAM0 * (DEV.L0 / st.chL);
      var ro = 1 / (lam * st.id); // kOhm
      var vov = Math.sqrt((2 * st.id) / DEV.K);
      var gm = (2 * st.id) / vov; // mS
      var gmro = 2 / (lam * vov);
      var gmroDb = 20 * Math.log10(Math.max(gmro, 1e-6));
      var vgsRef = DEV.VTH0 + vov;
      var vgsOp = vth + vov;

      // ---- Left Panel: I_D - V_GS Threshold Shift Comparison ----
      drawPanelFrame(ctx, pL, L("I_D\u2013V_GS \u30B7\u30D5\u30C8\u6BD4\u8F03\uFF08\u57FA\u677F\u52B9\u679C\uFF09", "I_D\u2013V_GS Shift (Body Effect)"));
      var legL = drawLegendRow(ctx, [
        { label: "V_SB=0V", color: COL.muted, w: 1.6, dash: [4, 3] },
        { label: "V_SB=" + fmtNum(st.vsb, 2) + "V", color: COL.blue, w: 2.3 },
        { label: "V_th0 \u2192 V_th", color: COL.gold, w: 2.0 }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var boxTopL = Math.max(pL.y + 46, legL + 16);
      var boxL = {
        x: pL.x + 42,
        y: boxTopL,
        w: pL.w - 54,
        h: Math.max(90, pL.y + pL.h - boxTopL - 32)
      };
      var plotL = createPlot(ctx, boxL, {
        panelX: pL.x,
        xMin: 0, xMax: 1.5, yMin: 0, yMax: 0.80,
        xTicks: pL.w < 280
          ? [{ v: 0, l: "0" }, { v: 0.5, l: "0.5" }, { v: 1.0, l: "1.0" }, { v: 1.5, l: "1.5" }]
          : [{ v: 0, l: "0" }, { v: 0.3, l: "0.3" }, { v: 0.6, l: "0.6" }, { v: 0.9, l: "0.9" }, { v: 1.2, l: "1.2" }, { v: 1.5, l: "1.5" }],
        yTicks: [
          { v: 0, l: "0" }, { v: 0.2, l: "0.20" }, { v: 0.4, l: "0.40" },
          { v: 0.6, l: "0.60" }, { v: 0.8, l: "0.80" }
        ],
        xLabel: "V_GS [V]", yLabel: "I_D [mA]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      // Reference V_SB=0 curve (dashed gray) & shifted curve (solid sky-blue)
      var refPts = [], shiftPts = [];
      for (var i = 0; i <= 90; i++) {
        var vg = (1.5 * i) / 90;
        var id0 = vg > DEV.VTH0 ? 0.5 * DEV.K * Math.pow(vg - DEV.VTH0, 2) : 0;
        var idS = vg > vth ? 0.5 * DEV.K * Math.pow(vg - vth, 2) : 0;
        refPts.push([plotL.sx(vg), plotL.sy(id0)]);
        shiftPts.push([plotL.sx(vg), plotL.sy(idS)]);
      }
      strokeCurve(ctx, refPts, COL.muted, 1.7, [4, 3]);
      strokeCurve(ctx, shiftPts, COL.blue, 2.4);

      // Horizontal bias current guide & shift arrow at current I_D
      var yId = plotL.sy(st.id);
      var xRefOp = plotL.sx(vgsRef);
      var xCurOp = plotL.sx(vgsOp);
      ctx.save();
      ctx.strokeStyle = "rgba(247, 217, 111, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(boxL.x, yId);
      ctx.lineTo(xCurOp, yId);
      ctx.stroke();
      ctx.restore();

      if (xCurOp - xRefOp > 6) {
        ctx.save();
        ctx.strokeStyle = COL.gold;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(xRefOp + 4, yId);
        ctx.lineTo(xCurOp - 6, yId);
        ctx.stroke();
        ctx.restore();
        drawArrowHead(ctx, xCurOp - 4, yId, 1, 0, 6, COL.gold);
      }

      // Threshold markers along bottom axis: V_th0 -> V_th
      var xVth0 = plotL.sx(DEV.VTH0);
      var xVth = plotL.sx(vth);
      var yBase = boxL.y + boxL.h - 4;
      if (xVth - xVth0 > 6) {
        ctx.save();
        ctx.strokeStyle = COL.gold;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(xVth0 + 3, yBase);
        ctx.lineTo(xVth - 5, yBase);
        ctx.stroke();
        ctx.restore();
        drawArrowHead(ctx, xVth - 3, yBase, 1, 0, 5.5, COL.gold);
      }
      drawDot(ctx, xVth0, yBase, 3.2, COL.muted);
      drawDot(ctx, xVth, yBase, 4.2, COL.gold, "rgba(247, 217, 111, 0.25)");

      // Operating-point dots on curves at current I_D
      drawDot(ctx, xRefOp, yId, 3.3, COL.muted);
      drawDot(ctx, xCurOp, yId, 5.0, COL.gold, "rgba(247, 217, 111, 0.30)");

      // Single crisp badge in open upper-left quadrant (always curve-free!)
      var shiftText = dvth < 0.001
        ? "V_th = 0.400V (\u0394=0)"
        : "V_th: 0.40\u2192" + fmtNum(vth, 2) + "V (+" + fmtNum(dvth * 1000, 0) + "mV)";
      drawBadge(ctx, shiftText, boxL.x + boxL.w * 0.42, boxL.y + 15, boxL, {
        color: dvth < 0.001 ? COL.teal : COL.gold,
        border: dvth < 0.001 ? COL.teal : COL.gold,
        mono: true, fs: 9
      });
      ctx.restore();

      // ---- Right Panel: Intrinsic Gain g_m*r_o vs Channel Length L ----
      drawPanelFrame(ctx, pR, L("\u56FA\u6709\u5229\u5F97 g_m\u00B7r_o vs \u30C1\u30E3\u30CD\u30EB\u9577 L", "Intrinsic Gain g_m\u00B7r_o vs L"));
      var legR = drawLegendRow(ctx, [
        { label: "g_m\u00B7r_o(L)", color: COL.teal, w: 2.3 },
        { label: L("\u6700\u5C0F L=0.18\u00B5m", "Min L=0.18\u00B5m"), color: COL.muted, w: 1.4, dash: [4, 3] }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var gmroMinL = 2 / (DEV.LAM0 * vov);
      var gmroMaxL = 2 / (DEV.LAM0 * (DEV.L0 / 1.00) * vov);
      var yMaxR = niceCeil(gmroMaxL * 1.15);
      var yTicksR = [];
      for (var yi = 0; yi <= 4; yi++) {
        var yv = (yMaxR * yi) / 4;
        yTicksR.push({ v: yv, l: fmtTick(yv) });
      }
      var boxTopR = Math.max(pR.y + 46, legR + 16);
      var boxR = {
        x: pR.x + 42,
        y: boxTopR,
        w: pR.w - 54,
        h: Math.max(90, pR.y + pR.h - boxTopR - 32)
      };
      var plotR = createPlot(ctx, boxR, {
        panelX: pR.x,
        xMin: 0.18, xMax: 1.00, yMin: 0, yMax: yMaxR,
        xTicks: pR.w < 280
          ? [{ v: 0.18, l: "0.18" }, { v: 0.50, l: "0.5" }, { v: 0.80, l: "0.8" }, { v: 1.00, l: "1.0" }]
          : [{ v: 0.18, l: "0.18" }, { v: 0.40, l: "0.4" }, { v: 0.60, l: "0.6" }, { v: 0.80, l: "0.8" }, { v: 1.00, l: "1.0" }],
        yTicks: yTicksR,
        xLabel: "L [\u00B5m]", yLabel: "g_m\u00B7r_o [\u00D7]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // Baseline dashed horizontal reference at L = 0.18 um
      var yMinL = plotR.sy(gmroMinL);
      strokeCurve(ctx, [[boxR.x, yMinL], [boxR.x + boxR.w, yMinL]], COL.muted, 1.3, [4, 3]);

      // Shaded gain boost area under curve
      var gainPts = [];
      ctx.beginPath();
      ctx.moveTo(plotR.sx(0.18), plotR.sy(0));
      for (var li = 0; li <= 60; li++) {
        var lVal = 0.18 + (0.82 * li) / 60;
        var gVal = 2 / (DEV.LAM0 * (DEV.L0 / lVal) * vov);
        var gx = plotR.sx(lVal), gy = plotR.sy(gVal);
        gainPts.push([gx, gy]);
        ctx.lineTo(gx, gy);
      }
      ctx.lineTo(plotR.sx(1.00), plotR.sy(0));
      ctx.closePath();
      ctx.fillStyle = "rgba(128, 203, 196, 0.10)";
      ctx.fill();
      strokeCurve(ctx, gainPts, COL.teal, 2.4);

      // Moving gold dot at current L
      var curX = plotR.sx(st.chL);
      var curY = plotR.sy(gmro);
      ctx.save();
      ctx.strokeStyle = "rgba(247, 217, 111, 0.42)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, curY); ctx.lineTo(curX, boxR.y + boxR.h);
      ctx.moveTo(curX, curY); ctx.lineTo(boxR.x, curY);
      ctx.stroke();
      ctx.restore();

      drawDot(ctx, curX, curY, 5.2, COL.gold, "rgba(247, 217, 111, 0.30)");

      var usedR = [];
      var gainBadge = fmtNum(gmro, gmro >= 100 ? 0 : 1) + "\u00D7 (" + fmtNum(gmroDb, 1) + "dB)";
      placeBadgeSafe(ctx, gainBadge, [
        [curX + (curX > boxR.x + boxR.w * 0.56 ? -54 : 54), curY - 16],
        [curX + (curX > boxR.x + boxR.w * 0.56 ? -54 : 54), curY + 18],
        [boxR.x + boxR.w * 0.34, boxR.y + 15]
      ], boxR, usedR, { color: COL.gold, border: COL.gold, mono: true, fs: 9.2 });

      ctx.restore();

      // Metrics
      var dvState = dvth < 0.005 ? "ok" : (dvth < 0.12 ? "warn" : "bad");
      var gmroState = gmro >= 100 ? "ok" : (gmro >= 45 ? "" : "warn");
      ui.renderMetrics([
        { label: "V_th", value: fmtNum(vth, 3) + " V" },
        { label: "\u0394V_th", value: "+" + fmtNum(dvth * 1000, 1) + " mV", state: dvState },
        { label: "g_mb / g_m", value: fmtNum(eta, 3) },
        { label: "r_o", value: fmtOhmK(ro) },
        {
          label: L("\u56FA\u6709\u5229\u5F97 g_m\u00B7r_o", "Intrinsic g_m\u00B7r_o"),
          value: fmtNum(gmro, gmro >= 100 ? 0 : 1) + (EN ? "\u00D7 (" : "\u500D (") + fmtNum(gmroDb, 1) + " dB)",
          state: gmroState
        }
      ]);

      // Dynamic educational note
      var lBoost = st.chL / DEV.L0;
      if (st.vsb >= 0.30) {
        ui.noteEl.textContent = L(
          "\u26A0 V_SB = " + fmtNum(st.vsb, 2) + " V \u3067\u30BD\u30FC\u30B9\u304C\u57FA\u677F\u304B\u3089\u6D6E\u304F\u3068\u3001V_th \u304C +" + fmtNum(dvth * 1000, 0) + " mV \u4E0A\u6607\u3057\u3066 I_D\u2013V_GS \u66F2\u7DDA\u304C\u53F3\u3078\u30B7\u30D5\u30C8\u3057\u307E\u3059\uFF08g_mb/g_m = " + fmtNum(eta, 2) + "\uFF09\u3002\u30BD\u30FC\u30B9\u30D5\u30A9\u30ED\u30EF\u3084\u30AB\u30B9\u30B3\u30FC\u30C9\u4E0A\u6BB5\u3067\u30D8\u30C3\u30C9\u30EB\u30FC\u30E0\u3068\u5229\u5F97\u3092\u524A\u308B\u539F\u56E0\u3067\u3059\u3002",
          "With V_SB = " + fmtNum(st.vsb, 2) + " V lifting the source above bulk, V_th shifts up by +" + fmtNum(dvth * 1000, 0) + " mV (g_mb/g_m = " + fmtNum(eta, 2) + "), reducing voltage headroom in source followers and cascode stacks."
        );
      } else if (lBoost >= 2.0) {
        ui.noteEl.textContent = L(
          "\u25CE L \u3092\u6700\u5C0F\u9577 0.18 \u00B5m \u304B\u3089 " + fmtNum(st.chL, 2) + " \u00B5m\uFF08" + fmtNum(lBoost, 1) + "\u500D\uFF09\u3078\u4F38\u3070\u3059\u3068 \u03BB \u304C 1/" + fmtNum(lBoost, 1) + " \u306B\u6E1B\u308A\u3001r_o = " + fmtOhmK(ro) + "\u30FB\u56FA\u6709\u5229\u5F97 g_m\u00B7r_o = " + fmtNum(gmro, 0) + "\u500D\uFF08" + fmtNum(gmroDb, 1) + " dB\uFF09\u3078\u6FC0\u5897\uFF01\u30A2\u30CA\u30ED\u30B0\u8A2D\u8A08\u3067\u9577\u30C1\u30E3\u30CD\u30EB\u3092\u9078\u3076\u7406\u7531\u3067\u3059\u3002",
          "Extending L from 0.18 \u00B5m to " + fmtNum(st.chL, 2) + " \u00B5m (" + fmtNum(lBoost, 1) + "\u00D7) cuts \u03BB by " + fmtNum(lBoost, 1) + "\u00D7, boosting r_o to " + fmtOhmK(ro) + " and intrinsic gain g_m\u00B7r_o to " + fmtNum(gmro, 0) + "\u00D7 (" + fmtNum(gmroDb, 1) + " dB)—that is why analog designers avoid minimum L!"
        );
      } else {
        ui.noteEl.textContent = L(
          "\u57FA\u677F\u3068\u30BD\u30FC\u30B9\u304C\u540C\u96FB\u4F4D\uFF08V_SB = 0 V\uFF09\u306A\u3089 V_th = 0.400 V \u3067\u30B7\u30D5\u30C8 0\u3002V_SB \u3092\u4E0A\u3052\u3066 V_th \u4E0A\u6607\u3092\u78BA\u304B\u3081\u3001L \u3092\u4F38\u3070\u3057\u3066 g_m\u00B7r_o \u304C\u76F4\u7DDA\u7684\u306B\u4F38\u3073\u308B\u69D8\u5B50\u3092\u4F53\u611F\u3057\u3088\u3046\uFF01",
          "With bulk tied to source (V_SB = 0 V), V_th stays at 0.400 V. Raise V_SB to observe threshold shift, or increase L to see intrinsic gain g_m\u00B7r_o scale linearly with channel length."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 2: gm_tangent_lab (Ep 03 — Small-Signal g_m Tangent & HD2 Distortion)
  // ===========================================================================
  function mountGmTangentLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "\u5C0F\u4FE1\u53F7 g_m \u63A5\u7DDA\u8FD1\u4F3C \uFF06 2\u4E57\u6B6A\u307F\uFF08HD2\uFF09\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF",
      titleEn: "Small-Signal g_m Tangent Approximation & HD2 Distortion Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      small:   { vgs: 0.75, amp: 20,  scale: 1.0 },
      large:   { vgs: 0.65, amp: 150, scale: 1.0 },
      high_gm: { vgs: 1.05, amp: 40,  scale: 2.0 },
      eff:     { vgs: 0.52, amp: 20,  scale: 2.0 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "small";
    var st = {
      vgs: PRESETS[initKey].vgs,
      amp: PRESETS[initKey].amp,
      scale: PRESETS[initKey].scale,
      activePreset: initKey
    };

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["small",   L("\u5C0F\u632F\u5E45 (\u7DDA\u5F62\u8FD1\u4F3C\u25CE)", "Small Swing (Linear OK)")],
      ["large",   L("\u5927\u632F\u5E45 (2\u4E57\u6B6A\u307F!)", "Large Swing (HD2!)")],
      ["high_gm", L("\u9AD8 V_GS (\u5927 g_m)", "High V_GS (Large g_m)")],
      ["eff",     L("\u4F4E V_ov (\u9AD8 g_m/I_D)", "Low V_ov (High g_m/I_D)")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.vgs = c.vgs; st.amp = c.amp; st.scale = c.scale;
        st.activePreset = p[0];
        slVgs.set(st.vgs);
        slAmp.set(st.amp);
        slScale.set(st.scale);
        syncBtns();
        draw();
      }, initKey === p[0]);
    });

    var slVgs = ui.addSlider({
      label: L("\u52D5\u4F5C\u70B9 V_GS", "Bias V_GS"),
      min: 0.48, max: 1.15, step: 0.01, value: st.vgs,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vgs = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slAmp = ui.addSlider({
      label: L("\u5165\u529B\u632F\u5E45 v_gs", "Swing v_gs"),
      min: 10, max: 180, step: 2, value: st.amp,
      fmt: function (v) { return Math.round(v) + " mV"; },
      onInput: function (v) { st.amp = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slScale = ui.addSlider({
      label: L("\u76F8\u5BFE W/L \u500D\u7387", "Relative W/L"),
      min: 0.5, max: 4.0, step: 0.1, value: st.scale,
      fmt: function (v) { return fmtNum(v, 1) + "\u00D7"; },
      onInput: function (v) { st.scale = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 305, 540);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.50, 0.50);
      var pL = panels[0], pR = panels[1];

      // Physics
      var K = DEV.K * st.scale; // mA/V^2
      var vov = Math.max(0.01, st.vgs - DEV.VTH0);
      var idQ = 0.5 * K * vov * vov; // mA
      var gm = K * vov;              // mS
      var gmId = 2 / vov;            // V^-1
      var vgsAmp = st.amp * 1e-3;    // V
      var hd2Pct = 100 * (vgsAmp / (4 * vov));
      var clipsCutoff = (st.vgs - vgsAmp) < DEV.VTH0;

      // ---- Left Panel: I_D - V_GS Parabola + Red Tangent + Shaded Swing Band ----
      drawPanelFrame(ctx, pL, L("I_D\u2013V_GS 2\u4E57\u66F2\u7DDA\uFF0B\u63A5\u7DDA\uFF08\u50BE\u304D = g_m\uFF09", "I_D\u2013V_GS Parabola & g_m Tangent"));
      var legL = drawLegendRow(ctx, [
        { label: L("2\u4E57\u66F2\u7DDA", "Square-Law"), color: COL.blue, w: 2.2 },
        { label: L("\u63A5\u7DDA (g_m)", "Tangent (g_m)"), color: COL.red, w: 2.0 },
        { label: L("\u632F\u5E45\u5E2F", "Swing Band"), color: COL.gold, swatch: true }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var vHi = st.vgs + vgsAmp;
      var vLo = st.vgs - vgsAmp;
      var idHi = vHi > DEV.VTH0 ? 0.5 * K * Math.pow(vHi - DEV.VTH0, 2) : 0;
      var yMaxL = niceCeil(Math.max(idHi * 1.24, idQ * 1.65, 0.25));
      var yTicksL = [];
      for (var yi = 0; yi <= 4; yi++) {
        var yv = (yMaxL * yi) / 4;
        yTicksL.push({ v: yv, l: fmtTick(yv) });
      }
      var boxTopL = Math.max(pL.y + 46, legL + 16);
      var boxL = {
        x: pL.x + 42,
        y: boxTopL,
        w: pL.w - 54,
        h: Math.max(90, pL.y + pL.h - boxTopL - 32)
      };
      var plotL = createPlot(ctx, boxL, {
        panelX: pL.x,
        xMin: 0.20, xMax: 1.40, yMin: 0, yMax: yMaxL,
        xTicks: pL.w < 280
          ? [{ v: 0.2, l: "0.2" }, { v: 0.6, l: "0.6" }, { v: 1.0, l: "1.0" }, { v: 1.4, l: "1.4" }]
          : [{ v: 0.2, l: "0.2" }, { v: 0.5, l: "0.5" }, { v: 0.8, l: "0.8" }, { v: 1.1, l: "1.1" }, { v: 1.4, l: "1.4" }],
        yTicks: yTicksL,
        xLabel: "V_GS [V]", yLabel: "I_D [mA]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      // Shaded swing band [V_GS - v_gs, V_GS + v_gs]
      var xBandL = plotL.sx(vLo);
      var xBandR = plotL.sx(vHi);
      ctx.fillStyle = "rgba(247, 217, 111, 0.11)";
      ctx.fillRect(xBandL, boxL.y, xBandR - xBandL, boxL.h);
      ctx.strokeStyle = "rgba(247, 217, 111, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xBandL, boxL.y); ctx.lineTo(xBandL, boxL.y + boxL.h);
      ctx.moveTo(xBandR, boxL.y); ctx.lineTo(xBandR, boxL.y + boxL.h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shaded error wedge between true parabola and tangent inside swing band
      ctx.beginPath();
      for (var ei = 0; ei <= 36; ei++) {
        var ve = vLo + (vHi - vLo) * (ei / 36);
        var idTrue = ve > DEV.VTH0 ? 0.5 * K * Math.pow(ve - DEV.VTH0, 2) : 0;
        if (ei === 0) ctx.moveTo(plotL.sx(ve), plotL.sy(idTrue));
        else ctx.lineTo(plotL.sx(ve), plotL.sy(idTrue));
      }
      for (var ej = 36; ej >= 0; ej--) {
        var ve2 = vLo + (vHi - vLo) * (ej / 36);
        var idTan = idQ + gm * (ve2 - st.vgs);
        ctx.lineTo(plotL.sx(ve2), plotL.sy(idTan));
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(240, 98, 98, 0.24)";
      ctx.fill();

      // True square-law parabola
      var parPts = [];
      for (var pi = 0; pi <= 90; pi++) {
        var vp = 0.20 + (1.20 * pi) / 90;
        var idp = vp > DEV.VTH0 ? 0.5 * K * Math.pow(vp - DEV.VTH0, 2) : 0;
        parPts.push([plotL.sx(vp), plotL.sy(idp)]);
      }
      strokeCurve(ctx, parPts, COL.blue, 2.4);

      // Red tangent line at Q-point (slope = g_m)
      var spanT = Math.max(0.22, vgsAmp * 1.45);
      var tStart = Math.max(0.20, st.vgs - spanT);
      var tEnd = Math.min(1.40, st.vgs + spanT);
      strokeCurve(ctx, [
        [plotL.sx(tStart), plotL.sy(idQ + gm * (tStart - st.vgs))],
        [plotL.sx(tEnd),   plotL.sy(idQ + gm * (tEnd - st.vgs))]
      ], COL.red, 2.1);

      // Q-point dot & slope badge in guaranteed empty upper-left region
      var qx = plotL.sx(st.vgs);
      var qy = plotL.sy(idQ);
      drawDot(ctx, qx, qy, 5.0, COL.gold, "rgba(247, 217, 111, 0.30)");

      drawBadge(ctx, "g_m = " + fmtNum(gm, 2) + " mS", boxL.x + 56, boxL.y + 15, boxL, {
        color: COL.red, border: COL.red, mono: true, fs: 9.2
      });
      ctx.restore();

      // ---- Right Panel: Small-Signal Drain Current Waveform i_d(t) ----
      drawPanelFrame(ctx, pR, L("\u5C0F\u4FE1\u53F7\u30C9\u30EC\u30A4\u30F3\u96FB\u6D41\u6CE2\u5F62 i_d(t)", "Drain Current Waveform i_d(t)"));
      var legR = drawLegendRow(ctx, [
        { label: L("\u5B9F\u6CE2\u5F62 (2\u4E57)", "Actual (Sq-Law)"), color: COL.gold, w: 2.3 },
        { label: L("\u7DDA\u5F62\u7406\u60F3 g_m\u00B7v_gs", "Linear g_m\u00B7v_gs"), color: COL.blue, w: 1.7, dash: [5, 3] }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var peakLin = gm * vgsAmp; // mA
      var peakPos = 0.5 * K * Math.pow(vov + vgsAmp, 2) - idQ;
      var negVov = Math.max(0, vov - vgsAmp);
      var peakNeg = 0.5 * K * negVov * negVov - idQ;
      var rawMax = Math.max(peakLin, Math.abs(peakPos), Math.abs(peakNeg), 0.005);
      var useUa = rawMax < 0.15;
      var scaleUnit = useUa ? 1000 : 1;
      var yLimR = niceCeil(rawMax * scaleUnit * 1.24);

      var boxTopR = Math.max(pR.y + 46, legR + 16);
      var boxR = {
        x: pR.x + 44,
        y: boxTopR,
        w: pR.w - 56,
        h: Math.max(90, pR.y + pR.h - boxTopR - 32)
      };
      var plotR = createPlot(ctx, boxR, {
        panelX: pR.x,
        xMin: 0, xMax: 2, yMin: -yLimR, yMax: yLimR,
        zeroLine: true,
        xTicks: [
          { v: 0, l: "0" }, { v: 0.5, l: "T/2" }, { v: 1.0, l: "T" },
          { v: 1.5, l: "3T/2" }, { v: 2.0, l: "2T" }
        ],
        yTicks: [
          { v: -yLimR, l: "\u2212" + fmtTick(yLimR) },
          { v: -yLimR * 0.5, l: "\u2212" + fmtTick(yLimR * 0.5) },
          { v: 0, l: "0" },
          { v: yLimR * 0.5, l: "+" + fmtTick(yLimR * 0.5) },
          { v: yLimR, l: "+" + fmtTick(yLimR) }
        ],
        xLabel: L("\u6642\u9593 t", "Time t"),
        yLabel: "i_d(t) [" + (useUa ? "\u00B5A" : "mA") + "]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      var linPts = [], actPts = [];
      for (var ti = 0; ti <= 140; ti++) {
        var t = (2 * ti) / 140;
        var vgac = vgsAmp * Math.sin(2 * Math.PI * t);
        var iLin = gm * vgac * scaleUnit;
        var vovInst = Math.max(0, vov + vgac);
        var iAct = (0.5 * K * vovInst * vovInst - idQ) * scaleUnit;
        linPts.push([plotR.sx(t), plotR.sy(iLin)]);
        actPts.push([plotR.sx(t), plotR.sy(iAct)]);
      }
      strokeCurve(ctx, linPts, COL.blue, 1.8, [5, 3]);
      strokeCurve(ctx, actPts, COL.gold, 2.4);

      var hdCol = hd2Pct < 5 ? COL.green : (hd2Pct <= 12 ? COL.amber : COL.red);
      var statusTxt = clipsCutoff
        ? L("HD2=" + fmtNum(hd2Pct, 1) + "% (\u30AB\u30C3\u30C8\u30AA\u30D5!)", "HD2=" + fmtNum(hd2Pct, 1) + "% (Cutoff!)")
        : "HD2 = " + fmtNum(hd2Pct, 1) + "%";
      drawBadge(ctx, statusTxt, boxR.x + boxR.w - 58, boxR.y + 14, boxR, {
        color: hdCol, border: hdCol, mono: true, fs: 9
      });
      ctx.restore();

      // Metrics
      var hdState = hd2Pct < 5 ? "ok" : (hd2Pct <= 12 ? "warn" : "bad");
      ui.renderMetrics([
        { label: "V_ov", value: fmtNum(vov, 3) + " V" },
        { label: "I_D", value: fmtCurrMa(idQ) },
        { label: "g_m", value: fmtNum(gm, 2) + " mS" },
        { label: "g_m / I_D", value: fmtNum(gmId, 1) + " V\u207B\u00B9" },
        { label: L("2\u6B21\u6B6A\u307F HD2", "2nd Harmonic HD2"), value: fmtNum(hd2Pct, 1) + "%", state: hdState }
      ]);

      if (clipsCutoff) {
        ui.noteEl.textContent = L(
          "\u26A0 v_gs = " + Math.round(st.amp) + " mV \u304C V_ov = " + fmtNum(vov * 1000, 0) + " mV \u3092\u8D85\u3048\u3001\u8CA0\u306E\u534A\u5468\u671F\u3067\u30C8\u30E9\u30F3\u30B8\u30B9\u30BF\u304C\u30AB\u30C3\u30C8\u30AA\u30D5\u3057\u3066\u5E95\u304C\u3064\u3076\u308C\u3066\u3044\u307E\u3059\uFF01\u5C0F\u4FE1\u53F7\u6761\u4EF6 |v_gs| \u226A 2V_ov \u3092\u6E80\u305F\u3059\u3088\u3046\u632F\u5E45\u3092\u4E0B\u3052\u308B\u304B V_ov \u3092\u5E83\u3052\u307E\u3057\u3087\u3046\u3002",
          "Warning: v_gs = " + Math.round(st.amp) + " mV exceeds V_ov = " + fmtNum(vov * 1000, 0) + " mV, clipping the negative half-cycle into cutoff! Lower input swing or increase V_ov so |v_gs| << 2V_ov."
        );
      } else if (hd2Pct > 12) {
        ui.noteEl.textContent = L(
          "\u26A0 2\u6B21\u6B6A\u307F HD2 = v_gs/(4V_ov) = " + fmtNum(hd2Pct, 1) + "%\uFF012\u4E57\u66F2\u7DDA\u304C\u8D64\u3044\u63A5\u7DDA\u304B\u3089\u4E0A\u306B\u53CD\u308A\u4E0A\u304C\u308B\u305F\u3081\u3001\u6B63\u306E\u5C71\u304C\u5C16\u308A\u8CA0\u306E\u8C37\u304C\u6D45\u304F\u306A\u308B\u975E\u5BFE\u79F0\u6B6A\u307F\u304C\u306F\u3063\u304D\u308A\u73FE\u308C\u3066\u3044\u307E\u3059\u3002",
          "High 2nd-order distortion: HD2 = v_gs/(4V_ov) = " + fmtNum(hd2Pct, 1) + "%! Because the parabola curves upward above the red tangent, positive peaks stretch while negative troughs compress."
        );
      } else if (hd2Pct >= 5) {
        ui.noteEl.textContent = L(
          "\u25B3 HD2 = " + fmtNum(hd2Pct, 1) + "%\uFF08v_gs / (2V_ov) = " + fmtNum(vgsAmp / (2 * vov), 2) + "\uFF09\u3002\u3084\u30842\u4E57\u6B6A\u307F\u304C\u898B\u3048\u59CB\u3081\u3066\u3044\u307E\u3059\u3002\u4F4E V_ov \u306F g_m/I_D = " + fmtNum(gmId, 1) + " V\u207B\u00B9 \u3068\u96FB\u6D41\u52B9\u7387\u306F\u9AD8\u3044\u3082\u306E\u306E\u7DDA\u5F62\u5165\u529B\u7BC4\u56F2\u306F\u72ED\u304F\u306A\u308A\u307E\u3059\u3002",
          "Moderate distortion: HD2 = " + fmtNum(hd2Pct, 1) + "% (v_gs / 2V_ov = " + fmtNum(vgsAmp / (2 * vov), 2) + "). Low V_ov maximizes current efficiency (g_m/I_D = " + fmtNum(gmId, 1) + " V^-1) at the cost of linear input range."
        );
      } else {
        ui.noteEl.textContent = L(
          "\u25CE |v_gs| = " + Math.round(st.amp) + " mV \u226A 2V_ov = " + fmtNum(2 * vov * 1000, 0) + " mV \u306E\u305F\u3081\u3001\u5B9F\u6CE2\u5F62\u3068\u63A5\u7DDA\u8FD1\u4F3C g_m\u00B7v_gs \u304C\u307B\u307C\u5B8C\u74A7\u306B\u4E00\u81F4\uFF08HD2 = " + fmtNum(hd2Pct, 1) + "%\uFF09\uFF01\u3053\u308C\u304C\u5C0F\u4FE1\u53F7\u7B49\u4FA1\u56DE\u8DEF\u304C\u6210\u308A\u7ACB\u3064\u6839\u62E0\u3067\u3059\u3002",
          "Small-signal condition |v_gs| = " + Math.round(st.amp) + " mV << 2V_ov = " + fmtNum(2 * vov * 1000, 0) + " mV holds tightly (HD2 = " + fmtNum(hd2Pct, 1) + "%): the true square-law current matches linear g_m\u00B7v_gs!"
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 3: mirror_lab (Ep 04 — Current Mirror Schematic & I_OUT vs V_OUT)
  // ===========================================================================
  function mountMirrorLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "\u30AB\u30EC\u30F3\u30C8\u30DF\u30E9\u30FC\u56DE\u8DEF \uFF06 \u51FA\u529B\u96FB\u5727\u30FB\u03BB \u8AA4\u5DEE\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF",
      titleEn: "Current Mirror Circuit & Output Compliance / \u03BB Error Lab"
    };
    var ui = buildShell(host, spec, EN);

    var PRESETS = {
      ideal:     { iref: 100, M: 1, vout: 0.80, chL: 0.18 },
      high_vout: { iref: 100, M: 1, vout: 1.65, chL: 0.18 },
      triode:    { iref: 150, M: 1, vout: 0.18, chL: 0.18 },
      x4:        { iref: 100, M: 4, vout: 0.80, chL: 0.36 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "ideal";
    var st = {
      iref: PRESETS[initKey].iref,
      M: PRESETS[initKey].M,
      vout: PRESETS[initKey].vout,
      chL: PRESETS[initKey].chL,
      activePreset: initKey
    };

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["ideal",     L("\u7406\u60F3\u52D5\u4F5C (M=1, V_OUT=0.8V)", "Ideal Match (M=1, V_OUT=0.8V)")],
      ["high_vout", L("\u9AD8 V_OUT (\u03BB\u8AA4\u5DEE)", "High V_OUT (\u03BB Error)")],
      ["triode",    L("V_OUT \u4F4E\u3059\u304E (\u98FD\u548C\u843D\u3061!)", "Low V_OUT (Triode Drop!)")],
      ["x4",        L("4\u500D\u4E26\u5217\u30DF\u30E9\u30FC (M=4)", "4\u00D7 Parallel Mirror (M=4)")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.iref = c.iref; st.M = c.M; st.vout = c.vout; st.chL = c.chL;
        st.activePreset = p[0];
        slIref.set(st.iref);
        slM.set(st.M);
        slVout.set(st.vout);
        slL.set(st.chL);
        syncBtns();
        draw();
      }, initKey === p[0]);
    });

    var slIref = ui.addSlider({
      label: L("\u57FA\u6E96\u96FB\u6D41 I_REF", "Ref I_REF"),
      min: 50, max: 300, step: 10, value: st.iref,
      fmt: function (v) { return Math.round(v) + " \u00B5A"; },
      onInput: function (v) { st.iref = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slM = ui.addSlider({
      label: L("\u4E26\u5217\u6570\u6BD4 M", "Ratio M"),
      min: 1, max: 6, step: 1, value: st.M,
      fmt: function (v) { return "\u00D7" + Math.round(v); },
      onInput: function (v) { st.M = Math.round(v); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slVout = ui.addSlider({
      label: L("\u51FA\u529B\u96FB\u5727 V_OUT", "Output V_OUT"),
      min: 0.05, max: 1.80, step: 0.01, value: st.vout,
      fmt: function (v) { return fmtNum(v, 2) + " V"; },
      onInput: function (v) { st.vout = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slL = ui.addSlider({
      label: L("\u30C1\u30E3\u30CD\u30EB\u9577 L", "Channel L"),
      min: 0.18, max: 1.00, step: 0.02, value: st.chL,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.chL = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function evalMirror(voutVal, irefUa, M, chL) {
      var irefMa = irefUa * 1e-3;
      var lam = DEV.LAM0 * (DEV.L0 / chL);
      var vov = Math.sqrt((2 * irefMa) / DEV.K);
      var vds1 = DEV.VTH0 + vov;
      var clmRatio = (1 + lam * voutVal) / (1 + lam * vds1);
      var inSat = voutVal >= vov;
      var iOut;
      if (inSat) {
        iOut = M * irefUa * clmRatio;
      } else {
        var u = clamp(voutVal / Math.max(vov, 1e-6), 0, 1);
        iOut = M * irefUa * (2 * u - u * u) * clmRatio;
      }
      var idealOut = M * irefUa;
      var errPct = ((iOut - idealOut) / Math.max(idealOut, 1e-9)) * 100;
      return {
        lam: lam, vov: vov, vds1: vds1, iOut: iOut,
        idealOut: idealOut, errPct: errPct, inSat: inSat
      };
    }

    function drawNmosSymbol(ctx, xDrain, yMid, gateDir, color) {
      // gateDir: +1 means gate faces right (M1), -1 means gate faces left (M2)
      var gx = xDrain + gateDir * 14;
      var cx = xDrain + gateDir * 8;
      var h = 15;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      // Gate plate
      ctx.beginPath();
      ctx.moveTo(gx, yMid - h + 2);
      ctx.lineTo(gx, yMid + h - 2);
      ctx.stroke();
      // Channel bar
      ctx.beginPath();
      ctx.moveTo(cx, yMid - h);
      ctx.lineTo(cx, yMid + h);
      ctx.stroke();
      // Drain & source horizontal legs
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, yMid - h + 3);
      ctx.lineTo(xDrain, yMid - h + 3);
      ctx.moveTo(cx, yMid + h - 3);
      ctx.lineTo(xDrain, yMid + h - 3);
      ctx.stroke();
      // NMOS source arrow pointing away from channel toward source terminal
      drawArrowHead(ctx, xDrain - gateDir * 1, yMid + h - 3, -gateDir, 0, 5, color);
      ctx.restore();
    }

    function drawMirrorSchematic(ctx, p, res) {
      var x1 = p.x + Math.round(p.w * 0.31);
      var x2 = p.x + Math.round(p.w * 0.69);
      var midX = Math.round(0.5 * (x1 + x2));
      var yVdd = p.y + 39;
      var yGnd = p.y + p.h - 24;
      var spanY = yGnd - yVdd;
      var ySrc = yVdd + Math.round(spanY * 0.21);
      var yDrain = yVdd + Math.round(spanY * 0.44);
      var yMos = yVdd + Math.round(spanY * 0.69);
      var m2Col = res.inSat ? (Math.abs(res.errPct) < 5 ? COL.blue : COL.amber) : COL.red;

      ctx.save();
      // Top VDD rail & bottom GND rail
      ctx.strokeStyle = COL.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1 - 22, yVdd); ctx.lineTo(x2 + 22, yVdd);
      ctx.moveTo(x1 - 16, yGnd); ctx.lineTo(x2 + 16, yGnd);
      ctx.stroke();

      drawTextClamped(ctx, "VDD = 1.8V", midX, yVdd - 9, p, {
        align: "center", fs: 9, mono: true, color: COL.muted
      });

      // GND symbol centered below bottom rail
      ctx.strokeStyle = COL.muted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(midX, yGnd); ctx.lineTo(midX, yGnd + 6);
      ctx.moveTo(midX - 9, yGnd + 6); ctx.lineTo(midX + 9, yGnd + 6);
      ctx.moveTo(midX - 5, yGnd + 10); ctx.lineTo(midX + 5, yGnd + 10);
      ctx.moveTo(midX - 2, yGnd + 14); ctx.lineTo(midX + 2, yGnd + 14);
      ctx.stroke();
      drawTextClamped(ctx, "GND", midX + 14, yGnd + 9, p, {
        align: "left", fs: 8.5, mono: true, color: COL.muted
      });

      // Left branch: VDD -> I_REF current source -> M1 drain -> M1 -> GND
      var rSrc = 12;
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, yVdd); ctx.lineTo(x1, ySrc - rSrc);
      ctx.moveTo(x1, ySrc + rSrc); ctx.lineTo(x1, yMos - 12);
      ctx.moveTo(x1, yMos + 12); ctx.lineTo(x1, yGnd);
      ctx.stroke();

      // Current source circle with downward arrow
      ctx.beginPath();
      ctx.arc(x1, ySrc, rSrc, 0, Math.PI * 2);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.strokeStyle = COL.teal;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1, ySrc - 6); ctx.lineTo(x1, ySrc + 5);
      ctx.stroke();
      drawArrowHead(ctx, x1, ySrc + 7, 0, 1, 5, COL.teal);

      // Right branch: Output V_OUT terminal -> downward I_OUT arrow -> M2 drain -> M2 -> GND
      var yOutTop = yVdd + Math.round(spanY * 0.14);
      ctx.strokeStyle = COL.fg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x2, yOutTop); ctx.lineTo(x2, yMos - 12);
      ctx.moveTo(x2, yMos + 12); ctx.lineTo(x2, yGnd);
      ctx.stroke();
      // Downward current arrow on M2 drain branch
      drawArrowHead(ctx, x2, ySrc + 6, 0, 1, 6, m2Col);

      // Shared gate wire & M1 diode connection
      var xDiode = x1 + 20;
      ctx.strokeStyle = COL.gold;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(x1 + 14, yMos); ctx.lineTo(x2 - 14, yMos);
      ctx.moveTo(x1, yDrain); ctx.lineTo(xDiode, yDrain); ctx.lineTo(xDiode, yMos);
      ctx.stroke();

      // NMOS symbols (M1 mirrored facing right, M2 facing left)
      drawNmosSymbol(ctx, x1, yMos, +1, COL.blue);
      drawNmosSymbol(ctx, x2, yMos, -1, m2Col);

      // Key node dots
      drawDot(ctx, x1, yDrain, 3.2, COL.gold);
      drawDot(ctx, xDiode, yMos, 2.8, COL.gold);
      drawDot(ctx, x2, yOutTop, 3.8, m2Col);
      drawDot(ctx, x2, yDrain, 3.2, m2Col);

      // Non-overlapping clean labels (left column left of x1, right column right of x2)
      var leftBox = { x: p.x + 4, y: p.y + 28, w: Math.max(40, x1 - p.x - 18), h: p.h - 40 };
      var rightBox = { x: x2 + 10, y: p.y + 28, w: Math.max(40, p.x + p.w - x2 - 14), h: p.h - 40 };

      drawTextClamped(ctx, "I_REF", x1 - 18, ySrc - 7, leftBox, {
        align: "right", fs: 9, weight: "700", mono: true, color: COL.teal
      });
      drawTextClamped(ctx, fmtCurrUaCompact(st.iref), x1 - 18, ySrc + 6, leftBox, {
        align: "right", fs: 9.5, weight: "700", mono: true, color: COL.fg
      });

      drawBadge(ctx, "V_DS1=" + fmtNum(res.vds1, 2) + "V", x1 - 44, yDrain, leftBox, {
        color: COL.gold, border: COL.gold, mono: true, fs: 8.5, px: 4, py: 2
      });

      drawTextClamped(ctx, "M1 (\u00D71)", x1 - 14, yMos + 1, leftBox, {
        align: "right", fs: 9.5, weight: "700", mono: true, color: COL.blue
      });

      drawTextClamped(ctx, "I_OUT", x2 + 12, ySrc - 7, rightBox, {
        align: "left", fs: 9, weight: "700", mono: true, color: m2Col
      });
      drawTextClamped(ctx, fmtCurrUaCompact(res.iOut), x2 + 12, ySrc + 6, rightBox, {
        align: "left", fs: 9.5, weight: "700", mono: true, color: COL.fg
      });

      drawBadge(ctx, "V_OUT=" + fmtNum(st.vout, 2) + "V", x2 + 46, yDrain, rightBox, {
        color: m2Col, border: m2Col, mono: true, fs: 8.5, px: 4, py: 2
      });

      drawTextClamped(ctx, "M2 (\u00D7" + st.M + ")", x2 + 14, yMos + 1, rightBox, {
        align: "left", fs: 9.5, weight: "700", mono: true, color: m2Col
      });

      // Shared gate label below bus
      drawTextClamped(ctx, "V_G", midX + 6, yMos + 12, p, {
        align: "center", fs: 8.8, mono: true, color: COL.gold
      });

      // Top-right status pill inside panel header
      var statTxt = res.inSat ? L("\u98FD\u548C \u25CE", "SAT OK") : L("\u7DDA\u5F62\u843D\u3061", "TRIODE");
      drawBadge(ctx, statTxt, p.x + p.w - 34, p.y + 13, p, {
        color: res.inSat ? COL.green : COL.red,
        border: res.inSat ? COL.green : COL.red,
        fs: 8.5, px: 5, py: 2
      });
      ctx.restore();
    }

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 315, 555);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.48, 0.50);
      var pL = panels[0], pR = panels[1];

      var res = evalMirror(st.vout, st.iref, st.M, st.chL);

      // ---- Left Panel: Live Current Mirror Schematic ----
      drawPanelFrame(ctx, pL, L("\u30AB\u30EC\u30F3\u30C8\u30DF\u30E9\u30FC\u56DE\u8DEF\u56F3", "Current Mirror Schematic"), 68);
      drawMirrorSchematic(ctx, pL, res);

      // ---- Right Panel: I_OUT vs V_OUT Output Characteristic ----
      drawPanelFrame(ctx, pR, L("I_OUT vs V_OUT \u51FA\u529B\u7279\u6027", "Output Curve: I_OUT vs V_OUT"));
      var legR = drawLegendRow(ctx, [
        { label: L("\u5B9F\u6E2C I_OUT", "Actual I_OUT"), color: COL.blue, w: 2.3 },
        { label: L("\u7406\u60F3 M\u00B7I_REF", "Ideal M\u00B7I_REF"), color: COL.teal, w: 1.6, dash: [5, 3] },
        { label: "V_ov", color: COL.coral, w: 1.5, dash: [4, 3] }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var iAtMax = evalMirror(DEV.VDD, st.iref, st.M, st.chL).iOut;
      var rawMaxUa = Math.max(iAtMax, res.idealOut) * 1.24;
      var useMa = rawMaxUa >= 1000;
      var unitScale = useMa ? 0.001 : 1;
      var yMaxR = niceCeil(rawMaxUa * unitScale);
      var yTicksR = [];
      for (var yi = 0; yi <= 4; yi++) {
        var yv = (yMaxR * yi) / 4;
        yTicksR.push({ v: yv, l: fmtTick(yv) });
      }
      var boxTopR = Math.max(pR.y + 46, legR + 16);
      var boxR = {
        x: pR.x + 42,
        y: boxTopR,
        w: pR.w - 54,
        h: Math.max(90, pR.y + pR.h - boxTopR - 32)
      };
      var plotR = createPlot(ctx, boxR, {
        panelX: pR.x,
        xMin: 0, xMax: DEV.VDD, yMin: 0, yMax: yMaxR,
        xTicks: pR.w < 270
          ? [{ v: 0, l: "0" }, { v: 0.6, l: "0.6" }, { v: 1.2, l: "1.2" }, { v: 1.8, l: "1.8" }]
          : [{ v: 0, l: "0" }, { v: 0.45, l: "0.45" }, { v: 0.9, l: "0.9" }, { v: 1.35, l: "1.35" }, { v: 1.8, l: "1.8" }],
        yTicks: yTicksR,
        xLabel: "V_OUT [V]",
        yLabel: "I_OUT [" + (useMa ? "mA" : "\u00B5A") + "]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // Triode danger zone (0 <= V_OUT < V_ov)
      var xVov = plotR.sx(res.vov);
      ctx.fillStyle = "rgba(240, 98, 98, 0.11)";
      ctx.fillRect(boxR.x, boxR.y, Math.max(0, xVov - boxR.x), boxR.h);
      strokeCurve(ctx, [[xVov, boxR.y], [xVov, boxR.y + boxR.h]], COL.coral, 1.4, [4, 3]);

      // Ideal dashed line M*I_REF
      var yIdeal = plotR.sy(res.idealOut * unitScale);
      strokeCurve(ctx, [[boxR.x, yIdeal], [boxR.x + boxR.w, yIdeal]], COL.teal, 1.6, [5, 3]);

      // Curve split cleanly into triode (coral) & saturation (blue)
      var triPts = [], satPts = [];
      for (var vi = 0; vi <= 100; vi++) {
        var v = (DEV.VDD * vi) / 100;
        var ev = evalMirror(v, st.iref, st.M, st.chL);
        var pt = [plotR.sx(v), plotR.sy(ev.iOut * unitScale)];
        if (v <= res.vov) triPts.push(pt);
        if (v >= res.vov) satPts.push(pt);
      }
      // Ensure exact join at V_ov
      var evJoin = evalMirror(res.vov, st.iref, st.M, st.chL);
      var ptJoin = [xVov, plotR.sy(evJoin.iOut * unitScale)];
      triPts.push(ptJoin);
      satPts.unshift(ptJoin);
      strokeCurve(ctx, triPts, COL.coral, 2.4);
      strokeCurve(ctx, satPts, COL.blue, 2.4);

      // Exact match crossing dot at V_OUT = V_DS1
      drawDot(ctx, plotR.sx(res.vds1), yIdeal, 3.0, COL.teal);

      // Live operating point dot
      var curX = plotR.sx(st.vout);
      var curY = plotR.sy(res.iOut * unitScale);
      var dotCol = res.inSat ? COL.gold : COL.red;
      ctx.save();
      ctx.strokeStyle = res.inSat ? "rgba(247, 217, 111, 0.40)" : "rgba(240, 98, 98, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, curY); ctx.lineTo(curX, boxR.y + boxR.h);
      ctx.moveTo(curX, curY); ctx.lineTo(boxR.x, curY);
      ctx.stroke();
      ctx.restore();
      drawDot(ctx, curX, curY, 5.2, dotCol, res.inSat ? "rgba(247, 217, 111, 0.30)" : "rgba(240, 98, 98, 0.30)");

      // Non-overlapping badges: V_ov boundary label + live error badge
      var usedR = [];
      placeBadgeSafe(ctx, "V_ov=" + fmtNum(res.vov, 2) + "V", [
        [xVov + 28, boxR.y + 13],
        [boxR.x + 36, boxR.y + 13]
      ], boxR, usedR, { color: COL.coral, border: COL.coral, mono: true, fs: 8.6, px: 4, py: 2 });

      var errCol = !res.inSat ? COL.red : (Math.abs(res.errPct) < 2 ? COL.green : (Math.abs(res.errPct) < 6 ? COL.amber : COL.red));
      var errLbl = L("\u8AA4\u5DEE ", "Err ") + fmtSigned(res.errPct, 1) + "%";
      placeBadgeSafe(ctx, errLbl, [
        [curX + (curX > boxR.x + boxR.w * 0.58 ? -44 : 44), curY + (curY < boxR.y + boxR.h * 0.40 ? 18 : -16)],
        [curX + (curX > boxR.x + boxR.w * 0.58 ? -44 : 44), curY + 20],
        [boxR.x + boxR.w - 44, boxR.y + boxR.h - 15],
        [boxR.x + boxR.w - 44, boxR.y + 14]
      ], boxR, usedR, { color: errCol, border: errCol, mono: true, fs: 9 });

      ctx.restore();

      // Metrics
      var errState = !res.inSat ? "bad" : (Math.abs(res.errPct) < 2 ? "ok" : (Math.abs(res.errPct) < 6 ? "warn" : "bad"));
      ui.renderMetrics([
        { label: L("\u7406\u60F3 M\u00B7I_REF", "Ideal M\u00B7I_REF"), value: fmtCurrUa(res.idealOut) },
        { label: L("\u5B9F\u6E2C I_OUT", "Actual I_OUT"), value: fmtCurrUa(res.iOut) },
        { label: L("\u30B3\u30D4\u30FC\u8AA4\u5DEE", "Copy Error"), value: fmtSigned(res.errPct, 1) + "%", state: errState },
        { label: L("\u6700\u4F4E\u96FB\u5727 V_ov", "Min Headroom V_ov"), value: fmtNum(res.vov, 3) + " V" },
        {
          label: L("\u72B6\u614B", "Region"),
          value: res.inSat ? L("\u98FD\u548C \u25CE", "Sat (OK)") : L("\u7DDA\u5F62\u843D\u3061 \u00D7", "Triode (Drop)"),
          state: res.inSat ? "ok" : "bad"
        }
      ]);

      if (!res.inSat) {
        ui.noteEl.textContent = L(
          "\u26A0 V_OUT = " + fmtNum(st.vout, 2) + " V \u304C\u6700\u4F4E\u5FC5\u8981\u96FB\u5727 V_ov = " + fmtNum(res.vov, 2) + " V \u3092\u4E0B\u56DE\u308A\u3001M2 \u304C\u7DDA\u5F62\u9818\u57DF\u306B\u843D\u3061\u3066 I_OUT \u304C " + fmtSigned(res.errPct, 1) + "% \u3082\u6E1B\u5C11\u3057\u3066\u3044\u307E\u3059\uFF01\u96FB\u6D41\u6E90\u3068\u3057\u3066\u4F7F\u3046\u306B\u306F V_OUT \u2265 V_ov \u304C\u7D76\u5BFE\u6761\u4EF6\u3067\u3059\u3002",
          "Warning: V_OUT = " + fmtNum(st.vout, 2) + " V fell below V_ov = " + fmtNum(res.vov, 2) + " V, pushing M2 into triode and dropping I_OUT by " + fmtSigned(res.errPct, 1) + "%! Maintain V_OUT >= V_ov for current-source compliance."
        );
      } else if (Math.abs(res.errPct) >= 4) {
        ui.noteEl.textContent = L(
          "\u25B3 M2 \u306F\u98FD\u548C\u3057\u3066\u3044\u307E\u3059\u304C\u3001V_OUT (" + fmtNum(st.vout, 2) + " V) \u3068 V_DS1 (" + fmtNum(res.vds1, 2) + " V) \u306E\u5DEE\u306B\u3088\u308B\u30C1\u30E3\u30CD\u30EB\u9577\u5909\u8ABF\uFF08\u03BB = " + fmtNum(res.lam, 3) + " V\u207B\u00B9\uFF09\u3067 " + fmtSigned(res.errPct, 1) + "% \u306E\u30B3\u30D4\u30FC\u8AA4\u5DEE\u304C\u751F\u3058\u3066\u3044\u307E\u3059\u3002L \u3092\u4F38\u3070\u3059\u3068\u8AA4\u5DEE\u304C\u5287\u7684\u306B\u7E2E\u307E\u308A\u307E\u3059\uFF01",
          "M2 is saturated, but the V_DS mismatch between V_OUT (" + fmtNum(st.vout, 2) + " V) and V_DS1 (" + fmtNum(res.vds1, 2) + " V) causes " + fmtSigned(res.errPct, 1) + "% copy error via \u03BB = " + fmtNum(res.lam, 3) + " V^-1. Increase L to flatten the slope!"
        );
      } else {
        ui.noteEl.textContent = L(
          "\u25CE M2 \u304C\u98FD\u548C\u9818\u57DF\u3067\u5B89\u5B9A\u52D5\u4F5C\u3057\u3001\u7406\u60F3 " + fmtCurrUa(res.idealOut) + " \u306B\u5BFE\u3057\u3066\u5B9F\u6E2C " + fmtCurrUa(res.iOut) + "\uFF08\u8AA4\u5DEE " + fmtSigned(res.errPct, 1) + "%\uFF09\u3068\u9AD8\u7CBE\u5EA6\u306B\u30B3\u30D4\u30FC\u3067\u304D\u3066\u3044\u307E\u3059\u3002",
          "M2 stays firmly in saturation, mirroring " + fmtCurrUa(res.idealOut) + " as " + fmtCurrUa(res.iOut) + " (only " + fmtSigned(res.errPct, 1) + "% error)."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 4: noise_scope_lab (Ep 09 — Thermal Noise Scope, Filtering & Averaging)
  // ===========================================================================
  function mountNoiseScopeLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "\u71B1\u96D1\u97F3\u30AA\u30B7\u30ED\u30B9\u30B3\u30FC\u30D7\u30FB\u5E2F\u57DF\u5236\u9650 \uFF06 \u5E73\u5747\u5316 SNR \u30B7\u30DF\u30E5\u30EC\u30FC\u30BF",
      titleEn: "Thermal Noise Oscilloscope, Bandwidth Filtering & Averaging Lab"
    };
    var ui = buildShell(host, spec, EN);

    var FOUR_KT = 1.656e-20; // 4*k*T at 300 K [J]
    var B_MIN = 1e3;         // 1 kHz
    var B_MAX = 2e6;         // 2 MHz
    var NOISE_N = 320;
    var NOISE_UNIT = buildUnitGaussianNoise(NOISE_N, 20260909);

    var PRESETS = {
      buried: { R: 50,  B: 500000, Navg: 1,  Vsig: 12 },
      clean:  { R: 50,  B: 1200,   Navg: 1,  Vsig: 12 },
      avg:    { R: 50,  B: 20000,  Navg: 32, Vsig: 12 },
      high_r: { R: 100, B: 50000,  Navg: 1,  Vsig: 15 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "buried";
    var st = {
      R: PRESETS[initKey].R,
      B: PRESETS[initKey].B,
      Navg: PRESETS[initKey].Navg,
      Vsig: PRESETS[initKey].Vsig,
      activePreset: initKey
    };

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["buried", L("\u5E83\u5E2F\u57DF (\u4FE1\u53F7\u304C\u57CB\u6CA1!)", "Wideband (Signal Buried!)")],
      ["clean",  L("\u9069\u6B63\u30D5\u30A3\u30EB\u30BF (\u304F\u3063\u304D\u308A\u25CE)", "Filtered BW (Clear Signal)")],
      ["avg",    L("\u5E73\u5747\u5316 N=32 (+15 dB)", "Averaging N=32 (+15 dB)")],
      ["high_r", L("\u9AD8\u62B5\u6297 R=100k\u03A9", "High R = 100 k\u03A9")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.R = c.R; st.B = c.B; st.Navg = c.Navg; st.Vsig = c.Vsig;
        st.activePreset = p[0];
        slR.set(st.R);
        slB.set(Math.round(logUnmap(st.B, B_MIN, B_MAX) * 100));
        slAvg.set(st.Navg);
        slSig.set(st.Vsig);
        syncBtns();
        draw();
      }, initKey === p[0]);
    });

    var slR = ui.addSlider({
      label: L("\u62B5\u6297\u5024 R", "Resistance R"),
      min: 1, max: 200, step: 1, value: st.R,
      fmt: function (v) { return Math.round(v) + " k\u03A9"; },
      onInput: function (v) { st.R = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slB = ui.addSlider({
      label: L("\u5E2F\u57DF\u5E45 B", "Bandwidth B"),
      min: 0, max: 100, step: 1, value: Math.round(logUnmap(st.B, B_MIN, B_MAX) * 100),
      fmt: function (u) { return fmtFreq(logMap(u / 100, B_MIN, B_MAX)); },
      onInput: function (u) { st.B = logMap(u / 100, B_MIN, B_MAX); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slAvg = ui.addSlider({
      label: L("\u5E73\u5747\u56DE\u6570 N_avg", "Averages N_avg"),
      min: 1, max: 64, step: 1, value: st.Navg,
      fmt: function (v) { return Math.round(v) + (EN ? "\u00D7" : " \u56DE"); },
      onInput: function (v) { st.Navg = Math.round(v); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slSig = ui.addSlider({
      label: L("\u4FE1\u53F7\u632F\u5E45 V_sig", "Signal V_sig"),
      min: 2, max: 60, step: 1, value: st.Vsig,
      fmt: function (v) { return Math.round(v) + " \u00B5V"; },
      onInput: function (v) { st.Vsig = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 310, 545);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.65, 0.54);
      var pL = panels[0], pR = panels[1];

      // Physics
      var enNv = Math.sqrt(FOUR_KT * (st.R * 1e3)) * 1e9; // nV/sqrt(Hz)
      var enbw = (Math.PI * 0.5) * st.B;                  // Hz
      var vnRms = (enNv * 1e-3) * Math.sqrt(enbw) / Math.sqrt(st.Navg); // uV_rms
      var vsigRms = st.Vsig / Math.SQRT2;                 // uV_rms
      var snrDb = 20 * Math.log10(Math.max(vsigRms, 1e-12) / Math.max(vnRms, 1e-12));
      var snrCol = snrDb >= 15 ? COL.green : (snrDb >= 3 ? COL.amber : COL.red);

      // ---- Left Panel (~65%): Live Noise Oscilloscope ----
      drawPanelFrame(ctx, pL, L("\u30E9\u30A4\u30D6\u96D1\u97F3\u30AA\u30B7\u30ED\u30B9\u30B3\u30FC\u30D7", "Live Thermal Noise Oscilloscope"));
      var legL = drawLegendRow(ctx, [
        { label: L("\u5B9F\u6E2C v_sig+v_n", "Measured (Sig+Noise)"), color: COL.gold, w: 1.7 },
        { label: L("\u771F\u306E\u4FE1\u53F7 v_sig", "Clean Sine v_sig"), color: COL.blue, w: 2.1 }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var yLimL = niceCeil(Math.max(st.Vsig * 1.45, vnRms * 2.5, 10));
      var boxTopL = Math.max(pL.y + 46, legL + 16);
      var boxL = {
        x: pL.x + 44,
        y: boxTopL,
        w: pL.w - 54,
        h: Math.max(90, pL.y + pL.h - boxTopL - 32)
      };
      var plotL = createPlot(ctx, boxL, {
        panelX: pL.x,
        xMin: 0, xMax: 2, yMin: -yLimL, yMax: yLimL,
        zeroLine: true,
        xTicks: [
          { v: 0, l: "0" }, { v: 0.5, l: "T/2" }, { v: 1.0, l: "T" },
          { v: 1.5, l: "3T/2" }, { v: 2.0, l: "2T" }
        ],
        yTicks: [
          { v: -yLimL, l: "\u2212" + fmtTick(yLimL) },
          { v: -yLimL * 0.5, l: "\u2212" + fmtTick(yLimL * 0.5) },
          { v: 0, l: "0" },
          { v: yLimL * 0.5, l: "+" + fmtTick(yLimL * 0.5) },
          { v: yLimL, l: "+" + fmtTick(yLimL) }
        ],
        xLabel: L("\u6642\u9593 t", "Time t"),
        yLabel: "v(t) [\u00B5V]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxL.x, boxL.y, boxL.w, boxL.h);
      ctx.clip();

      var noisyPts = [], cleanPts = [];
      for (var i = 0; i < NOISE_N; i++) {
        var t = (2 * i) / (NOISE_N - 1);
        var clean = st.Vsig * Math.sin(2 * Math.PI * t);
        var meas = clean + vnRms * NOISE_UNIT[i];
        var px = plotL.sx(t);
        noisyPts.push([px, plotL.sy(meas)]);
        cleanPts.push([px, plotL.sy(clean)]);
      }
      strokeCurve(ctx, noisyPts, COL.gold, 1.4);
      strokeCurve(ctx, cleanPts, COL.blue, 2.2);

      // Subtle status badge in top-right of scope
      var scopeTag = snrDb >= 15
        ? L("\u304F\u3063\u304D\u308A \u25CE", "Clear Signal")
        : (snrDb >= 3 ? L("\u30B6\u30E9\u3064\u304D \u25B3", "Noisy") : L("\u57CB\u6CA1 \u00D7", "Buried!"));
      drawBadge(ctx, scopeTag, boxL.x + boxL.w - 44, boxL.y + 14, boxL, {
        color: snrCol, border: snrCol, fs: 9
      });
      ctx.restore();

      // ---- Right Panel (~35%): Signal RMS vs Noise RMS Log Level Meter ----
      drawPanelFrame(ctx, pR, L("RMS \u5BFE\u6570\u30E1\u30FC\u30BF", "RMS Log Meter"));
      // SNR summary badge fixed in panel subheader above plot box (zero overlap!)
      drawBadge(ctx, "SNR " + fmtSigned(snrDb, 1) + " dB", pR.x + pR.w * 0.50, pR.y + 31, pR, {
        color: snrCol, border: snrCol, mono: true, fs: 9.5
      });

      var yMinLog = 0.05;  // 0.05 uV_rms
      var yMaxLog = 500;   // 500 uV_rms (4 decades)
      var boxTopR = pR.y + 56;
      var boxR = {
        x: pR.x + 38,
        y: boxTopR,
        w: pR.w - 48,
        h: Math.max(84, pR.y + pR.h - boxTopR - 26)
      };
      var plotR = createPlot(ctx, boxR, {
        panelX: pR.x,
        xMin: 0, xMax: 1, yLog: true, yMin: yMinLog, yMax: yMaxLog,
        hideXLabels: true,
        xTicks: [],
        yTicks: [
          { v: 0.1, l: "0.1" }, { v: 1, l: "1" }, { v: 10, l: "10" }, { v: 100, l: "100" }
        ],
        yLabel: "\u00B5V_rms (log)"
      });

      var barW = Math.max(20, Math.min(44, Math.round(boxR.w * 0.24)));
      var cxSig = boxR.x + Math.round(boxR.w * 0.27);
      var cxNoi = boxR.x + Math.round(boxR.w * 0.73);
      var yBot = boxR.y + boxR.h;
      var ySig = plotR.syClamped(vsigRms);
      var yNoi = plotR.syClamped(vnRms);

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // Signal bar
      ctx.fillStyle = "rgba(79, 195, 247, 0.26)";
      ctx.fillRect(cxSig - barW * 0.5, ySig, barW, Math.max(2, yBot - ySig));
      ctx.strokeStyle = COL.blue;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cxSig - barW * 0.5, ySig, barW, Math.max(2, yBot - ySig));

      // Noise bar
      ctx.fillStyle = snrDb >= 15 ? "rgba(128, 203, 196, 0.24)" : (snrDb >= 3 ? "rgba(255, 183, 77, 0.24)" : "rgba(240, 98, 98, 0.28)");
      ctx.fillRect(cxNoi - barW * 0.5, yNoi, barW, Math.max(2, yBot - yNoi));
      ctx.strokeStyle = snrCol;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cxNoi - barW * 0.5, yNoi, barW, Math.max(2, yBot - yNoi));

      // Live SNR vertical bracket between Signal and Noise tops at center gap
      var bxMid = Math.round(0.5 * (cxSig + cxNoi));
      ctx.strokeStyle = snrCol;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(cxSig + barW * 0.5, ySig); ctx.lineTo(bxMid, ySig);
      ctx.moveTo(cxNoi - barW * 0.5, yNoi); ctx.lineTo(bxMid, yNoi);
      ctx.stroke();
      ctx.setLineDash([]);
      if (Math.abs(yNoi - ySig) >= 6) {
        ctx.beginPath();
        ctx.moveTo(bxMid, ySig); ctx.lineTo(bxMid, yNoi);
        ctx.stroke();
        var topEnd = Math.min(ySig, yNoi);
        var botEnd = Math.max(ySig, yNoi);
        drawArrowHead(ctx, bxMid, topEnd, 0, -1, 4.5, snrCol);
        drawArrowHead(ctx, bxMid, botEnd, 0, 1, 4.5, snrCol);
      }

      // Per-bar value readouts cleanly separated in left/right halves of boxR
      var sigStr = fmtNum(vsigRms, vsigRms >= 10 ? 1 : 2);
      var noiStr = fmtNum(vnRms, vnRms >= 10 ? 1 : 2);
      var leftHalf = { x: boxR.x + 2, y: boxR.y + 2, w: Math.max(30, bxMid - boxR.x - 4), h: boxR.h - 4 };
      var rightHalf = { x: bxMid + 2, y: boxR.y + 2, w: Math.max(30, boxR.x + boxR.w - bxMid - 4), h: boxR.h - 4 };
      drawTextClamped(ctx, sigStr, cxSig, ySig < boxR.y + 14 ? ySig + 11 : ySig - 8, leftHalf, {
        align: "center", fs: 9, weight: "700", mono: true, color: COL.blue
      });
      drawTextClamped(ctx, noiStr, cxNoi, yNoi < boxR.y + 14 ? yNoi + 11 : yNoi - 8, rightHalf, {
        align: "center", fs: 9, weight: "700", mono: true, color: snrCol
      });
      ctx.restore();

      // Bar axis labels underneath boxR
      var lblBoundsL = { x: boxR.x, y: boxR.y + boxR.h + 2, w: bxMid - boxR.x, h: 18 };
      var lblBoundsR = { x: bxMid, y: boxR.y + boxR.h + 2, w: boxR.x + boxR.w - bxMid, h: 18 };
      drawTextClamped(ctx, L("\u4FE1\u53F7", "Signal"), cxSig, boxR.y + boxR.h + 11, lblBoundsL, {
        align: "center", fs: 9.5, weight: "700", color: COL.blue
      });
      drawTextClamped(ctx, L("\u96D1\u97F3", "Noise"), cxNoi, boxR.y + boxR.h + 11, lblBoundsR, {
        align: "center", fs: 9.5, weight: "700", color: snrCol
      });

      // Metrics
      var snrState = snrDb >= 15 ? "ok" : (snrDb >= 3 ? "warn" : "bad");
      ui.renderMetrics([
        { label: L("\u71B1\u96D1\u97F3\u5BC6\u5EA6 e_n", "Noise Density e_n"), value: fmtNum(enNv, 1) + " nV/\u221AHz" },
        { label: L("\u96D1\u97F3 RMS", "Noise RMS"), value: fmtNum(vnRms, vnRms >= 10 ? 1 : 2) + " \u00B5V_rms" },
        { label: L("\u4FE1\u53F7 RMS", "Signal RMS"), value: fmtNum(vsigRms, vsigRms >= 10 ? 1 : 2) + " \u00B5V_rms" },
        { label: "SNR", value: fmtSigned(snrDb, 1) + " dB", state: snrState }
      ]);

      var avgGainDb = 10 * Math.log10(st.Navg);
      if (snrDb < 3) {
        ui.noteEl.textContent = L(
          "\u26A0 \u5E2F\u57DF B = " + fmtFreq(st.B) + "\uFF08\u7B49\u4FA1\u96D1\u97F3\u5E2F\u57DF \u03C0/2\u00B7B = " + fmtFreq(enbw) + "\uFF09\u304C\u5E83\u3059\u304E\u3066\u96D1\u97F3 " + fmtNum(vnRms, 1) + " \u00B5V_rms \u306B\u4FE1\u53F7\u304C\u57CB\u6CA1\uFF08SNR = " + fmtSigned(snrDb, 1) + " dB\uFF09\uFF01B \u3092\u7D5E\u308B\u304B N_avg \u3092\u5897\u3084\u3057\u3066\u6B63\u5F26\u6CE2\u3092\u6D6E\u304B\u3073\u4E0A\u304C\u3089\u305B\u3088\u3046\u3002",
          "Warning: Wide bandwidth B = " + fmtFreq(st.B) + " (ENBW = " + fmtFreq(enbw) + ") produces " + fmtNum(vnRms, 1) + " \u00B5V_rms noise, burying the sine wave (SNR = " + fmtSigned(snrDb, 1) + " dB). Narrow B or raise N_avg!"
        );
      } else if (st.Navg >= 8) {
        ui.noteEl.textContent = L(
          "\u25CE N_avg = " + st.Navg + " \u56DE\u306E\u540C\u671F\u5E73\u5747\u3067\u96D1\u97F3\u304C 1/\u221A" + st.Navg + "\uFF08+" + fmtNum(avgGainDb, 1) + " dB\uFF09\u306B\u5727\u7E2E\u3055\u308C\u3001SNR = " + fmtSigned(snrDb, 1) + " dB \u307E\u3067\u6539\u5584\u3057\u307E\u3057\u305F\uFF01",
          "Coherent averaging N_avg = " + st.Navg + " cuts uncorrelated thermal noise by 1/sqrt(" + st.Navg + ") (+" + fmtNum(avgGainDb, 1) + " dB), lifting SNR to " + fmtSigned(snrDb, 1) + " dB!"
        );
      } else if (snrDb >= 15) {
        ui.noteEl.textContent = L(
          "\u25CE \u5E2F\u57DF B = " + fmtFreq(st.B) + " \u306B\u7D5E\u3063\u305F\u3053\u3068\u3067\u96D1\u97F3\u3092 " + fmtNum(vnRms, 2) + " \u00B5V_rms \u3078\u6291\u3048\u3001SNR = " + fmtSigned(snrDb, 1) + " dB \u3067\u771F\u306E\u6B63\u5F26\u6CE2\u304C\u304F\u3063\u304D\u308A\u898B\u3048\u3066\u3044\u307E\u3059\uFF01",
          "Filtering down to B = " + fmtFreq(st.B) + " holds RMS noise to " + fmtNum(vnRms, 2) + " \u00B5V_rms, recovering the clean sine wave at SNR = " + fmtSigned(snrDb, 1) + " dB!"
        );
      } else {
        ui.noteEl.textContent = L(
          "\u25B3 SNR = " + fmtSigned(snrDb, 1) + " dB\u3002\u71B1\u96D1\u97F3\u306F \u221A(4kTR\u00B7ENBW) \u306B\u6BD4\u4F8B\u3059\u308B\u305F\u3081\u3001R \u304B B \u3092 1/4 \u306B\u3059\u308B\u3068\u96D1\u97F3 RMS \u306F\u534A\u5206\uFF08SNR +6 dB\uFF09\u306B\u306A\u308A\u307E\u3059\u3002",
          "SNR = " + fmtSigned(snrDb, 1) + " dB. Because thermal noise scales as sqrt(4kTR*ENBW), cutting R or B by 4\u00D7 halves RMS noise (+6 dB SNR)."
        );
      }
    }

    ui.bindResize(draw);
    draw();
  }

  // ===========================================================================
  // DEMO 5: miller_cap_lab (Ep 10 — Miller Capacitance Multiplication & BW)
  // ===========================================================================
  function mountMillerCapLab(host, presetOpt, EN) {
    function L(ja, en) { return EN ? en : ja; }
    var spec = {
      titleJa: "\u30DF\u30E9\u30FC\u52B9\u679C\uFF08\u5165\u529B\u5BB9\u91CF\u306E\u5DE8\u5927\u5316\uFF09\uFF06 3 dB \u5E2F\u57DF\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF",
      titleEn: "Miller Effect (Input Cap Multiplication) & 3 dB Bandwidth Lab"
    };
    var ui = buildShell(host, spec, EN);

    var COX = 8.5;  // fF/um^2 (180nm-class teaching oxide capacitance)
    var COV = 0.35; // fF/um   (overlap capacitance per width)

    var PRESETS = {
      cs20:    { W: 10, chL: 0.18, av: 20, rs: 10 },
      cs50:    { W: 10, chL: 0.18, av: 50, rs: 20 },
      cascode: { W: 10, chL: 0.18, av: 1,  rs: 10 },
      long_l:  { W: 10, chL: 0.50, av: 20, rs: 10 }
    };
    var initKey = PRESETS[presetOpt] ? presetOpt : "cs20";
    var st = {
      W: PRESETS[initKey].W,
      chL: PRESETS[initKey].chL,
      av: PRESETS[initKey].av,
      rs: PRESETS[initKey].rs,
      activePreset: initKey
    };

    var btnMap = {};
    function syncBtns() {
      for (var k in btnMap) ui.setBtnActive(btnMap[k], st.activePreset === k);
    }

    [
      ["cs20",    L("\u6A19\u6E96 CS (|Av|=20)", "Standard CS (|Av|=20)")],
      ["cs50",    L("\u9AD8\u5229\u5F97 CS (|Av|=50\u30FB\u5E2F\u57DF\u5D29\u58CA!)", "High-Gain CS (|Av|=50, BW Drop!)")],
      ["cascode", L("\u30AB\u30B9\u30B3\u30FC\u30C9\u52B9\u679C (|Av1|=1\u25CE)", "Cascode Shield (|Av1|=1 OK)")],
      ["long_l",  L("\u9577\u30C1\u30E3\u30CD\u30EB L=0.5\u00B5m", "Long Channel L=0.5 \u00B5m")]
    ].forEach(function (p) {
      btnMap[p[0]] = ui.addButton(p[1], function () {
        var c = PRESETS[p[0]];
        st.W = c.W; st.chL = c.chL; st.av = c.av; st.rs = c.rs;
        st.activePreset = p[0];
        slW.set(st.W);
        slL.set(st.chL);
        slAv.set(st.av);
        slRs.set(st.rs);
        syncBtns();
        draw();
      }, initKey === p[0]);
    });

    var slW = ui.addSlider({
      label: L("\u30B2\u30FC\u30C8\u5E45 W", "Gate Width W"),
      min: 2, max: 40, step: 1, value: st.W,
      fmt: function (v) { return Math.round(v) + " \u00B5m"; },
      onInput: function (v) { st.W = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slL = ui.addSlider({
      label: L("\u30B2\u30FC\u30C8\u9577 L", "Gate Length L"),
      min: 0.18, max: 1.00, step: 0.02, value: st.chL,
      fmt: function (v) { return fmtNum(v, 2) + " \u00B5m"; },
      onInput: function (v) { st.chL = v; st.activePreset = ""; syncBtns(); draw(); }
    });
    var slAv = ui.addSlider({
      label: L("\u96FB\u5727\u5229\u5F97 |A_v|", "Gain |A_v|"),
      min: 1, max: 50, step: 1, value: st.av,
      fmt: function (v) { return Math.round(v) + "\u00D7"; },
      onInput: function (v) { st.av = Math.round(v); st.activePreset = ""; syncBtns(); draw(); }
    });
    var slRs = ui.addSlider({
      label: L("\u4FE1\u53F7\u6E90\u62B5\u6297 R_S", "Source R_S"),
      min: 1, max: 50, step: 1, value: st.rs,
      fmt: function (v) { return Math.round(v) + " k\u03A9"; },
      onInput: function (v) { st.rs = v; st.activePreset = ""; syncBtns(); draw(); }
    });

    function draw() {
      var cv = setupCanvas(ui.canvas, ui.canvasWrap, 310, 545);
      var ctx = cv.ctx;
      var panels = splitTwoPanels(cv.W, cv.H, cv.stacked, 0.49, 0.50);
      var pL = panels[0], pR = panels[1];

      // Physics
      var cgs = (2 / 3) * st.W * st.chL * COX + st.W * COV; // fF
      var cgd = st.W * COV;                                  // fF
      var cNoMiller = cgs + cgd;                             // fF
      var cMin = cgd * (1 + st.av);                          // fF
      var cInTot = cgs + cMin;                               // fF
      var fpInMHz = 1e6 / (2 * Math.PI * st.rs * cInTot);    // MHz
      var fpCascMHz = 1e6 / (2 * Math.PI * st.rs * (cgs + 2 * cgd)); // MHz at |Av|=1
      var gmMs = 0.3 * (st.W / st.chL) * 0.25;               // mS
      var ftGHz = (gmMs / (2 * Math.PI * cNoMiller)) * 1e3;  // GHz
      var bloatX = cInTot / Math.max(cNoMiller, 1e-6);
      var millerSharePct = (cMin / Math.max(cInTot, 1e-6)) * 100;

      // ---- Left Panel: Input Capacitance Breakdown Bar Comparison ----
      drawPanelFrame(ctx, pL, L("\u5165\u529B\u5BB9\u91CF\u306E\u5185\u8A33\uFF08\u30DF\u30E9\u30FC\u7121\u3057 vs \u6709\u308A\uFF09", "Input Cap Breakdown (Miller Effect)"));
      var legL = drawLegendRow(ctx, [
        { label: "C_gs", color: COL.blue, swatch: true },
        { label: "C_gd", color: COL.amber, swatch: true },
        { label: "C_M,in = C_gd(1+|A_v|)", color: COL.red, swatch: true }
      ], pL.x + 10, pL.y + 27, pL.w - 20);

      var barAreaTop = Math.max(pL.y + 48, legL + 12);
      var barAreaBot = pL.y + pL.h - 42;
      var barAreaH = Math.max(96, barAreaBot - barAreaTop);
      var barX = pL.x + 14;
      var barMaxW = pL.w - 28;
      var capScaleMax = niceCeil(cInTot * 1.08);
      function capW(fF) {
        return clamp((fF / capScaleMax) * barMaxW, 0, barMaxW);
      }

      // Vertical grid lines across bar comparison region
      ctx.save();
      var nTicks = 4;
      ctx.font = "500 9px " + FONT_MONO;
      for (var ti = 0; ti <= nTicks; ti++) {
        var tv = (capScaleMax * ti) / nTicks;
        var tx = Math.round(barX + (barMaxW * ti) / nTicks) + 0.5;
        ctx.strokeStyle = COL.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx, barAreaTop);
        ctx.lineTo(tx, barAreaBot);
        ctx.stroke();
        ctx.fillStyle = COL.muted;
        ctx.textAlign = ti === 0 ? "left" : (ti === nTicks ? "right" : "center");
        ctx.textBaseline = "top";
        ctx.fillText(fmtTick(tv) + (ti === nTicks ? " fF" : ""), tx, barAreaBot + 4);
      }
      ctx.restore();

      var barH = Math.max(22, Math.min(30, Math.round(barAreaH * 0.24)));
      var yBar1 = barAreaTop + Math.round(barAreaH * 0.16);
      var yBar2 = barAreaTop + Math.round(barAreaH * 0.58);

      // Bar 1 header (Without Miller)
      var hdr1Bounds = { x: barX, y: yBar1 - 16, w: barMaxW, h: 14 };
      drawTextClamped(ctx, L("\u30DF\u30E9\u30FC\u7121\u3057 (C_gs + C_gd)", "No Miller (C_gs + C_gd)"), barX, yBar1 - 9, hdr1Bounds, {
        align: "left", fs: 9.2, weight: "700", color: COL.fg, maxW: barMaxW * 0.68
      });
      drawTextClamped(ctx, fmtNum(cNoMiller, 1) + " fF", barX + barMaxW, yBar1 - 9, hdr1Bounds, {
        align: "right", fs: 9.2, weight: "700", mono: true, color: COL.teal
      });

      // Bar 1 segments
      var wCgs = Math.max(2, capW(cgs));
      var wCgd = Math.max(2, capW(cgd));
      ctx.save();
      ctx.fillStyle = COL.bg;
      ctx.fillRect(barX, yBar1, barMaxW, barH);
      ctx.strokeStyle = COL.edge;
      ctx.lineWidth = 1;
      ctx.strokeRect(barX + 0.5, yBar1 + 0.5, barMaxW - 1, barH - 1);

      ctx.fillStyle = COL.blue;
      ctx.fillRect(barX, yBar1 + 1, wCgs, barH - 2);
      ctx.fillStyle = COL.amber;
      ctx.fillRect(barX + wCgs, yBar1 + 1, Math.min(wCgd, barMaxW - wCgs), barH - 2);

      // Bar 2 header (With Miller)
      var hdr2Bounds = { x: barX, y: yBar2 - 16, w: barMaxW, h: 14 };
      drawTextClamped(ctx, L("\u30DF\u30E9\u30FC\u6709\u308A (|A_v|=" + st.av + ")", "With Miller (|A_v|=" + st.av + ")"), barX, yBar2 - 9, hdr2Bounds, {
        align: "left", fs: 9.2, weight: "700", color: COL.fg, maxW: barMaxW * 0.58
      });
      drawTextClamped(ctx, fmtNum(cInTot, 1) + " fF (" + fmtNum(bloatX, 1) + "\u00D7)", barX + barMaxW, yBar2 - 9, hdr2Bounds, {
        align: "right", fs: 9.2, weight: "700", mono: true, color: bloatX >= 3 ? COL.red : COL.gold
      });

      // Bar 2 segments (C_gs + crimson C_M,in)
      var wCmin = Math.max(2, Math.min(capW(cMin), barMaxW - wCgs));
      ctx.fillStyle = COL.bg;
      ctx.fillRect(barX, yBar2, barMaxW, barH);
      ctx.strokeStyle = COL.edge;
      ctx.lineWidth = 1;
      ctx.strokeRect(barX + 0.5, yBar2 + 0.5, barMaxW - 1, barH - 1);

      ctx.fillStyle = COL.blue;
      ctx.fillRect(barX, yBar2 + 1, wCgs, barH - 2);
      ctx.fillStyle = COL.red;
      ctx.fillRect(barX + wCgs, yBar2 + 1, wCmin, barH - 2);

      // Interior text only when segment is comfortably wider than label
      ctx.font = "700 9px " + FONT_MONO;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (wCgs >= 34) {
        ctx.fillStyle = COL.bg;
        ctx.fillText("C_gs", barX + wCgs * 0.5, yBar2 + barH * 0.5 + 0.5);
      }
      var mInLbl = "C_M,in " + fmtNum(millerSharePct, 0) + "%";
      if (wCmin >= measureW(ctx, mInLbl) + 10) {
        ctx.fillStyle = "#FFF";
        ctx.fillText(mInLbl, barX + wCgs + wCmin * 0.5, yBar2 + barH * 0.5 + 0.5);
      } else if (wCmin >= 34) {
        ctx.fillStyle = "#FFF";
        ctx.fillText("C_M", barX + wCgs + wCmin * 0.5, yBar2 + barH * 0.5 + 0.5);
      }
      ctx.restore();

      // Summary pill cleanly anchored at bottom of left panel below axis ticks
      var ratioTxt = L(
        "\u30DF\u30E9\u30FC\u81A8\u5F35 " + fmtNum(bloatX, 1) + "\u500D\uFF08C_gd \u7531\u6765 " + fmtNum(millerSharePct, 0) + "%\uFF09",
        "Miller Bloat " + fmtNum(bloatX, 1) + "\u00D7 (C_gd share " + fmtNum(millerSharePct, 0) + "%)"
      );
      drawTextClamped(ctx, ratioTxt, pL.x + pL.w * 0.5, pL.y + pL.h - 13, pL, {
        align: "center", fs: 9.2, weight: "700", color: bloatX >= 3 ? COL.coral : COL.teal
      });

      // ---- Right Panel: 3 dB Input Bandwidth f_p,in vs |A_v| ----
      drawPanelFrame(ctx, pR, L("3 dB \u5165\u529B\u5E2F\u57DF f_p,in vs |A_v|", "3 dB Input Bandwidth f_p,in vs |A_v|"));
      var legR = drawLegendRow(ctx, [
        { label: "f_p,in(|A_v|)", color: COL.blue, w: 2.3 },
        { label: L("\u30AB\u30B9\u30B3\u30FC\u30C9 (|A_v|=1)", "Cascode (|A_v|=1)"), color: COL.green, w: 2.2 }
      ], pR.x + 10, pR.y + 27, pR.w - 20);

      var useGHz = fpCascMHz >= 1500;
      var fScale = useGHz ? 0.001 : 1;
      var yMaxR = niceCeil(fpCascMHz * fScale * 1.15);
      var yTicksR = [];
      for (var yi = 0; yi <= 4; yi++) {
        var yv = (yMaxR * yi) / 4;
        yTicksR.push({ v: yv, l: fmtTick(yv) });
      }
      var boxTopR = Math.max(pR.y + 46, legR + 16);
      var boxR = {
        x: pR.x + 42,
        y: boxTopR,
        w: pR.w - 54,
        h: Math.max(90, pR.y + pR.h - boxTopR - 32)
      };
      var plotR = createPlot(ctx, boxR, {
        panelX: pR.x,
        xMin: 1, xMax: 50, yMin: 0, yMax: yMaxR,
        xTicks: pR.w < 270
          ? [{ v: 1, l: "1" }, { v: 15, l: "15" }, { v: 30, l: "30" }, { v: 50, l: "50" }]
          : [{ v: 1, l: "1" }, { v: 10, l: "10" }, { v: 20, l: "20" }, { v: 30, l: "30" }, { v: 40, l: "40" }, { v: 50, l: "50" }],
        yTicks: yTicksR,
        xLabel: "|A_v| [\u00D7]",
        yLabel: "f_p,in [" + (useGHz ? "GHz" : "MHz") + "]"
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxR.x, boxR.y, boxR.w, boxR.h);
      ctx.clip();

      // Bandwidth curve f_p,in(|A_v|) with soft fill under curve
      var bwPts = [];
      ctx.beginPath();
      ctx.moveTo(plotR.sx(1), plotR.sy(0));
      for (var ai = 0; ai <= 98; ai++) {
        var avV = 1 + (49 * ai) / 98;
        var cTotV = cgs + cgd * (1 + avV);
        var fpV = (1e6 / (2 * Math.PI * st.rs * cTotV)) * fScale;
        var gx = plotR.sx(avV), gy = plotR.sy(fpV);
        bwPts.push([gx, gy]);
        ctx.lineTo(gx, gy);
      }
      ctx.lineTo(plotR.sx(50), plotR.sy(0));
      ctx.closePath();
      ctx.fillStyle = "rgba(79, 195, 247, 0.10)";
      ctx.fill();
      strokeCurve(ctx, bwPts, COL.blue, 2.4);

      // Green Cascode reference point at |A_v| = 1
      var cascX = plotR.sx(1);
      var cascY = plotR.sy(fpCascMHz * fScale);
      drawDot(ctx, cascX, cascY, 4.8, COL.green, "rgba(139, 195, 74, 0.28)");

      // Live gold dot at current |A_v|
      var curX = plotR.sx(st.av);
      var curY = plotR.sy(fpInMHz * fScale);
      ctx.save();
      ctx.strokeStyle = "rgba(247, 217, 111, 0.40)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, curY); ctx.lineTo(curX, boxR.y + boxR.h);
      ctx.moveTo(curX, curY); ctx.lineTo(boxR.x, curY);
      ctx.stroke();
      ctx.restore();
      drawDot(ctx, curX, curY, 5.2, st.av === 1 ? COL.green : COL.gold,
        st.av === 1 ? "rgba(139, 195, 74, 0.34)" : "rgba(247, 217, 111, 0.30)");

      // Collision-free badges for Cascode and live operating point
      var usedR = [];
      var curStr = fmtFreq(fpInMHz * 1e6);
      if (st.av <= 3) {
        placeBadgeSafe(ctx, L("\u30AB\u30B9\u30B3\u30FC\u30C9 ", "Cascode ") + curStr, [
          [curX + 64, curY + 4],
          [boxR.x + boxR.w * 0.56, boxR.y + 16]
        ], boxR, usedR, { color: COL.green, border: COL.green, mono: true, fs: 9 });
      } else {
        placeBadgeSafe(ctx, L("\u30AB\u30B9\u30B3\u30FC\u30C9 ", "Casc ") + fmtFreq(fpCascMHz * 1e6), [
          [boxR.x + boxR.w - 58, boxR.y + 14],
          [cascX + 64, cascY + 4]
        ], boxR, usedR, { color: COL.green, border: COL.green, mono: true, fs: 8.8 });

        placeBadgeSafe(ctx, curStr, [
          [curX + (curX > boxR.x + boxR.w * 0.62 ? -42 : 42), curY - 16],
          [curX + (curX > boxR.x + boxR.w * 0.62 ? -42 : 42), curY + 18],
          [boxR.x + boxR.w * 0.50, boxR.y + boxR.h * 0.45]
        ], boxR, usedR, { color: COL.gold, border: COL.gold, mono: true, fs: 9.2 });
      }
      ctx.restore();

      // Metrics
      var bwRatio = fpCascMHz / Math.max(fpInMHz, 1e-6);
      var cmState = cMin > cgs * 3 ? "bad" : (cMin > cgs ? "warn" : "ok");
      var bwState = st.av <= 2 ? "ok" : (bwRatio > 4 ? "bad" : "warn");
      ui.renderMetrics([
        { label: "C_gs", value: fmtNum(cgs, 1) + " fF" },
        { label: "C_gd", value: fmtNum(cgd, 1) + " fF" },
        { label: "C_M,in", value: fmtNum(cMin, 1) + " fF", state: cmState },
        { label: L("\u5165\u529B\u5E2F\u57DF f_p,in", "Input BW f_p,in"), value: fmtFreq(fpInMHz * 1e6), state: bwState },
        { label: L("\u5358\u4F53 f_T", "Device f_T"), value: fmtNum(ftGHz, ftGHz >= 10 ? 1 : 2) + " GHz" }
      ]);

      if (st.av <= 2) {
        ui.noteEl.textContent = L(
          "\u25CE \u30AB\u30B9\u30B3\u30FC\u30C9\u63A5\u7D9A\u3067\u5165\u529B\u6BB5\u306E\u96FB\u5727\u5229\u5F97\u3092 |A_v1| = " + st.av + " \u306B\u6291\u3048\u308B\u3068\u3001\u30DF\u30E9\u30FC\u5BB9\u91CF\u306F C_M,in = " + fmtNum(cMin, 1) + " fF \u306B\u7559\u307E\u308A\u3001\u5165\u529B\u5E2F\u57DF f_p,in = " + fmtFreq(fpInMHz * 1e6) + " \u306E\u8D85\u5E83\u5E2F\u57DF\u3092\u7DAD\u6301\u3067\u304D\u307E\u3059\uFF01",
          "Holding stage-1 gain at |A_v1| = " + st.av + " (cascode shield) keeps Miller capacitance down to C_M,in = " + fmtNum(cMin, 1) + " fF, preserving a wide " + fmtFreq(fpInMHz * 1e6) + " input bandwidth!"
        );
      } else if (bwRatio >= 4) {
        ui.noteEl.textContent = L(
          "\u26A0 \u308F\u305A\u304B " + fmtNum(cgd, 1) + " fF \u306E C_gd \u304C (1+|A_v|) = " + (1 + st.av) + " \u500D\u306B\u5DE8\u5927\u5316\u3057\u3066 C_M,in = " + fmtNum(cMin, 1) + " fF \u306B\u81A8\u308C\u4E0A\u304C\u308A\u3001\u5165\u529B\u5E2F\u57DF\u304C\u30AB\u30B9\u30B3\u30FC\u30C9\u6642\u306E 1/" + fmtNum(bwRatio, 1) + "\uFF08" + fmtFreq(fpInMHz * 1e6) + "\uFF09\u3078\u5D29\u58CA\u3057\u3066\u3044\u307E\u3059\uFF01",
          "Warning: Tiny C_gd = " + fmtNum(cgd, 1) + " fF balloons by (1+|A_v|) = " + (1 + st.av) + "\u00D7 into C_M,in = " + fmtNum(cMin, 1) + " fF, slashing input bandwidth by " + fmtNum(bwRatio, 1) + "\u00D7 down to " + fmtFreq(fpInMHz * 1e6) + "!"
        );
      } else {
        ui.noteEl.textContent = L(
          "C_gd = " + fmtNum(cgd, 1) + " fF \u306F C_gs (" + fmtNum(cgs, 1) + " fF) \u3088\u308A\u5C0F\u3055\u3044\u306E\u306B\u3001\u30DF\u30E9\u30FC\u52B9\u679C\u3067 C_M,in = " + fmtNum(cMin, 1) + " fF \u3068\u5165\u529B\u5BB9\u91CF\u306E " + fmtNum(millerSharePct, 0) + "% \u3092\u5360\u3081\u3066\u3044\u307E\u3059\u3002|A_v| \u3092 1 \u306B\u4E0B\u3052\u308B\u30AB\u30B9\u30B3\u30FC\u30C9\u52B9\u679C\u3092\u6BD4\u3079\u3066\u307F\u3088\u3046\u3002",
          "Even though C_gd (" + fmtNum(cgd, 1) + " fF) is much smaller than C_gs (" + fmtNum(cgs, 1) + " fF), Miller multiplication inflates it to C_M,in = " + fmtNum(cMin, 1) + " fF (" + fmtNum(millerSharePct, 0) + "% of total C_in)."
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
    body_effect_lab: mountBodyEffectLab,
    gm_tangent_lab:  mountGmTangentLab,
    mirror_lab:      mountMirrorLab,
    noise_scope_lab: mountNoiseScopeLab,
    miller_cap_lab:  mountMillerCapLab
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
  if (root) root.ZAnalogDemosExt1 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

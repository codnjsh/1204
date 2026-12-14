/* =====================================================================
   MiKARAoke — qrcode-mini.js  (외부 라이브러리 없는 작은 QR 코드 생성기)
   · 바이트(UTF-8) 모드 · 오류 정정 M(약 15% 복구) · 버전 1~10 (주소 약 210자까지)
   · QR 표준(ISO/IEC 18004) 알고리즘을 그대로 구현했어요.
   · 사용: QRMini.svg('https://...', { size: 240 })  → <svg> 문자열
           QRMini.matrix('https://...')               → true/false 2차원 배열
   ===================================================================== */
(function (root) {
  'use strict';

  // 오류 정정 M 기준, 버전 1~10 의 (블록당 오류 정정 코드어 수, 블록 수)
  var ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  var FORMAT_ECL_M = 0;

  function rawDataModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var n = Math.floor(ver / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }
  function dataCodewords(ver) {
    return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK[ver] * NUM_BLOCKS[ver];
  }

  // ---- 리드-솔로몬 ----
  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }
  function rsDivisor(degree) {
    var res = [];
    for (var i = 0; i < degree - 1; i++) res.push(0);
    res.push(1);
    var r = 1;
    for (var k = 0; k < degree; k++) {
      for (var j = 0; j < res.length; j++) {
        res[j] = gfMul(res[j], r);
        if (j + 1 < res.length) res[j] ^= res[j + 1];
      }
      r = gfMul(r, 0x02);
    }
    return res;
  }
  function rsRemainder(data, div) {
    var res = div.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ res.shift();
      res.push(0);
      for (var i = 0; i < div.length; i++) res[i] ^= gfMul(div[i], f);
    });
    return res;
  }

  function utf8(str) {
    var out = [], s = unescape(encodeURIComponent(str));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function encode(text) {
    var bytes = utf8(text), ver = 0;
    for (var v = 1; v <= 10; v++) {
      var need = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
      if (need <= dataCodewords(v) * 8) { ver = v; break; }
    }
    if (!ver) throw new Error('QR에 넣기에는 주소가 너무 길어요 (' + bytes.length + '바이트)');

    // 데이터 비트
    var bits = [];
    var put = function (val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4);
    put(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
      data.push(b);
    }

    // 블록 나누기 + 오류 정정 + 섞기
    var nb = NUM_BLOCKS[ver], el = ECC_PER_BLOCK[ver], raw = Math.floor(rawDataModules(ver) / 8);
    var nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = rsDivisor(el), blocks = [], p = 0;
    for (var bi = 0; bi < nb; bi++) {
      var dat = data.slice(p, p + shortLen - el + (bi < nShort ? 0 : 1));
      p += dat.length;
      var ecc = rsRemainder(dat, div);
      if (bi < nShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var all = [];
    for (var c = 0; c < blocks[0].length; c++) {
      for (var j = 0; j < blocks.length; j++) {
        if (c !== shortLen - el || j >= nShort) all.push(blocks[j][c]);
      }
    }
    return { ver: ver, codewords: all };
  }

  function build(text) {
    var enc = encode(text), ver = enc.ver, size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    var set = function (x, y, dark) { mod[y][x] = dark; fn[y][x] = true; };

    for (var i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, d !== 2 && d !== 4);
      }
    });
    if (ver > 1) {
      var na = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
      for (var q = size - 7; pos.length < na; q -= step) pos.splice(1, 0, q);
      for (var a = 0; a < na; a++) for (var b2 = 0; b2 < na; b2++) {
        if ((a === 0 && b2 === 0) || (a === 0 && b2 === na - 1) || (a === na - 1 && b2 === 0)) continue;
        for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++) {
          set(pos[a] + dx2, pos[b2] + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
        }
      }
    }
    var drawFormat = function (mask) {
      var d = FORMAT_ECL_M << 3 | mask, r = d;
      for (var k = 0; k < 10; k++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var bits = ((d << 10) | r) ^ 0x5412, bit = function (n) { return ((bits >>> n) & 1) !== 0; };
      for (var k2 = 0; k2 <= 5; k2++) set(8, k2, bit(k2));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (var k3 = 9; k3 < 15; k3++) set(14 - k3, 8, bit(k3));
      for (var k4 = 0; k4 < 8; k4++) set(size - 1 - k4, 8, bit(k4));
      for (var k5 = 8; k5 < 15; k5++) set(8, size - 15 + k5, bit(k5));
      set(8, size - 8, true);
    };
    drawFormat(0);
    if (ver >= 7) {
      var rv = ver;
      for (var k6 = 0; k6 < 12; k6++) rv = (rv << 1) ^ ((rv >>> 11) * 0x1F25);
      var vb = ver << 12 | rv;
      for (var k7 = 0; k7 < 18; k7++) {
        var on = ((vb >>> k7) & 1) !== 0, aa = size - 11 + k7 % 3, bb = Math.floor(k7 / 3);
        set(aa, bb, on); set(bb, aa, on);
      }
    }

    // 데이터 배치 (오른쪽 아래부터 지그재그)
    var cw = enc.codewords, bi2 = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j2 = 0; j2 < 2; j2++) {
          var x = right - j2, up = ((right + 1) & 2) === 0, yy2 = up ? size - 1 - vert : vert;
          if (!fn[yy2][x] && bi2 < cw.length * 8) {
            mod[yy2][x] = ((cw[bi2 >>> 3] >>> (7 - (bi2 & 7))) & 1) !== 0;
            bi2++;
          }
        }
      }
    }

    var maskFn = [
      function (x, y) { return (x + y) % 2 === 0; },
      function (x, y) { return y % 2 === 0; },
      function (x) { return x % 3 === 0; },
      function (x, y) { return (x + y) % 3 === 0; },
      function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
      function (x, y) { return x * y % 2 + x * y % 3 === 0; },
      function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
      function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
    ];
    var applyMask = function (m) {
      for (var y3 = 0; y3 < size; y3++) for (var x3 = 0; x3 < size; x3++) {
        if (!fn[y3][x3] && maskFn[m](x3, y3)) mod[y3][x3] = !mod[y3][x3];
      }
    };
    var penalty = function () {
      var p = 0, dark = 0;
      for (var y4 = 0; y4 < size; y4++) {
        var runR = 1, runC = 1;
        for (var x4 = 0; x4 < size; x4++) {
          if (mod[y4][x4]) dark++;
          if (x4 > 0) {
            if (mod[y4][x4] === mod[y4][x4 - 1]) { runR++; if (runR === 5) p += 3; else if (runR > 5) p++; } else runR = 1;
            if (mod[x4][y4] === mod[x4 - 1][y4]) { runC++; if (runC === 5) p += 3; else if (runC > 5) p++; } else runC = 1;
          }
          if (x4 > 0 && y4 > 0) {
            var c0 = mod[y4][x4];
            if (c0 === mod[y4][x4 - 1] && c0 === mod[y4 - 1][x4] && c0 === mod[y4 - 1][x4 - 1]) p += 3;
          }
        }
      }
      var total = size * size;
      p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
      return p;
    };
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      var pv = penalty();
      if (pv < bestP) { bestP = pv; best = m; }
      applyMask(m);
    }
    applyMask(best); drawFormat(best);
    return mod;
  }

  function svg(text, opt) {
    opt = opt || {};
    var m = build(text), n = m.length, quiet = 4, total = n + quiet * 2, size = opt.size || 240, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (m[y][x]) d += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + total + ' ' + total +
      '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + (opt.light || '#ffffff') + '"/><path d="' + d +
      '" fill="' + (opt.dark || '#111111') + '"/></svg>';
  }

  var api = { matrix: build, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.QRMini = api;
})(typeof window !== 'undefined' ? window : globalThis);

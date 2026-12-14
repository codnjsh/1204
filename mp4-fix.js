/* =====================================================================
   MiKARAoke — mp4-fix.js  (녹화 영상을 아이폰에서도 열리는 일반 MP4 구조로 정리)

   · 브라우저 녹화(MediaRecorder)는 MP4 를 '잘게 쪼갠 구조(fragmented MP4)'로 저장해요.
     이런 파일은 맨 앞 정보에 영상 길이가 0으로 적혀 있어서 아이폰 미리보기 · 사진 앱이 잘 못 열어요.
   · 이 파일은 영상 · 소리 데이터를 '다시 압축하지 않고' 그대로 옮겨 담으면서,
     맨 앞에 전체 목차(moov)를 새로 만들어 붙여요 → 화질 그대로 · 몇 초 안에 끝나요.
   · 사용: MP4Fix.defragment(arrayBuffer) → Uint8Array (정리된 파일)
           이미 일반 구조이거나 읽을 수 없는 파일이면 null (→ 원본을 그대로 쓰면 돼요)
   ===================================================================== */
(function (root) {
  'use strict';

  function boxes(u8, dv, start, end) {
    var out = [], i = start;
    while (i + 8 <= end) {
      var size = dv.getUint32(i), hdr = 8;
      var type = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
      if (size === 1) { size = dv.getUint32(i + 8) * 4294967296 + dv.getUint32(i + 12); hdr = 16; }
      else if (size === 0) size = end - i;
      if (size < hdr || i + size > end) break;
      out.push({ type: type, start: i, size: size, hdr: hdr, end: i + size, body: i + hdr });
      i += size;
    }
    return out;
  }
  function find(list, type) { for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i]; return null; }
  function findAll(list, type) { return list.filter(function (b) { return b.type === type; }); }

  /* ---------- 쓰기 도우미 ---------- */
  function Writer() { this.parts = []; this.len = 0; }
  Writer.prototype.bytes = function (u8) { this.parts.push(u8); this.len += u8.length; };
  Writer.prototype.u32 = function (v) { var b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); this.bytes(b); };
  Writer.prototype.i32 = function (v) { var b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v | 0); this.bytes(b); };
  Writer.prototype.u64 = function (v) { this.u32(Math.floor(v / 4294967296)); this.u32(v % 4294967296); };
  Writer.prototype.str = function (s) { var b = new Uint8Array(4); for (var i = 0; i < 4; i++) b[i] = s.charCodeAt(i); this.bytes(b); };
  Writer.prototype.out = function () {
    var r = new Uint8Array(this.len), o = 0;
    this.parts.forEach(function (p) { r.set(p, o); o += p.length; });
    return r;
  };
  function box(type, content) {          // content: Uint8Array
    var w = new Writer(); w.u32(8 + content.length); w.str(type); w.bytes(content); return w.out();
  }
  function fullbox(type, version, flags, fill) {
    var w = new Writer(); w.u32((version << 24) | flags); fill(w); return box(type, w.out());
  }
  function concat(list) { var w = new Writer(); list.forEach(function (p) { w.bytes(p); }); return w.out(); }

  /* ---------- 길이 칸 고치기 (mvhd · tkhd · mdhd) ---------- */
  function patchDuration(u8, b, dur) {
    var c = u8.slice(b.start, b.end), dv = new DataView(c.buffer, c.byteOffset, c.byteLength), v = c[b.hdr], p = b.hdr + 4;
    var off;
    if (b.type === 'mvhd' || b.type === 'mdhd') off = p + (v ? 8 + 8 + 4 : 4 + 4 + 4);
    else off = p + (v ? 8 + 8 + 4 + 4 : 4 + 4 + 4 + 4);              // tkhd: 시간 2개 + 트랙 번호 + 예약
    if (v) { dv.setUint32(off, Math.floor(dur / 4294967296)); dv.setUint32(off + 4, dur % 4294967296); }
    else dv.setUint32(off, Math.min(dur, 4294967295));
    return c;
  }
  function timescaleOf(u8, dv, b) {      // mvhd · mdhd
    var v = u8[b.hdr + b.start], p = b.start + b.hdr + 4;
    return dv.getUint32(p + (v ? 16 : 8));
  }

  function defragment(input) {
    var u8 = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);   // (Node Buffer 도 일반 배열로)
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var top = boxes(u8, dv, 0, u8.length);
    var moov = find(top, 'moov'), moofs = findAll(top, 'moof');
    if (!moov || !moofs.length) return null;                       // 이미 일반 구조

    var mk = boxes(u8, dv, moov.body, moov.end);
    var mvhd = find(mk, 'mvhd');
    if (!mvhd) return null;
    var movieTs = timescaleOf(u8, dv, mvhd);

    // 트랙별 기본값(trex)
    var trex = {};
    var mvex = find(mk, 'mvex');
    if (mvex) findAll(boxes(u8, dv, mvex.body, mvex.end), 'trex').forEach(function (b) {
      var p = b.body + 4;
      trex[dv.getUint32(p)] = { sdi: dv.getUint32(p + 4), dur: dv.getUint32(p + 8), size: dv.getUint32(p + 12), flags: dv.getUint32(p + 16) };
    });

    // 트랙 정보
    var tracks = {}, order = [];
    findAll(mk, 'trak').forEach(function (tb) {
      var tk = boxes(u8, dv, tb.body, tb.end), tkhd = find(tk, 'tkhd'), mdia = find(tk, 'mdia');
      if (!tkhd || !mdia) return;
      var v = u8[tkhd.body], id = dv.getUint32(tkhd.body + 4 + (v ? 16 : 8));
      var md = boxes(u8, dv, mdia.body, mdia.end), mdhd = find(md, 'mdhd');
      if (!mdhd) return;
      tracks[id] = { id: id, trak: tb, ts: timescaleOf(u8, dv, mdhd), samples: [], chunks: [], time: 0, started: false, startTime: 0 };
      order.push(id);
    });
    if (!order.length) return null;

    // 조각(moof)마다 샘플 위치 · 길이 · 크기 모으기
    moofs.forEach(function (mf) {
      boxes(u8, dv, mf.body, mf.end).forEach(function (traf) {
        if (traf.type !== 'traf') return;
        var tf = boxes(u8, dv, traf.body, traf.end), tfhd = find(tf, 'tfhd');
        if (!tfhd) return;
        var fl = dv.getUint32(tfhd.body) & 0xFFFFFF, p = tfhd.body + 4, id = dv.getUint32(p); p += 4;
        var T = tracks[id], d = trex[id] || { dur: 0, size: 0, flags: 0 };
        if (!T) return;
        var base = mf.start, dDur = d.dur, dSize = d.size, dFlags = d.flags;
        if (fl & 0x1) { base = dv.getUint32(p) * 4294967296 + dv.getUint32(p + 4); p += 8; }
        if (fl & 0x2) p += 4;
        if (fl & 0x8) { dDur = dv.getUint32(p); p += 4; }
        if (fl & 0x10) { dSize = dv.getUint32(p); p += 4; }
        if (fl & 0x20) { dFlags = dv.getUint32(p); p += 4; }

        var tfdt = find(tf, 'tfdt');
        if (tfdt) {
          var tv = u8[tfdt.body], bmdt = tv ? dv.getUint32(tfdt.body + 4) * 4294967296 + dv.getUint32(tfdt.body + 8) : dv.getUint32(tfdt.body + 4);
          if (!T.started) { T.startTime = bmdt; T.time = bmdt; }
          else if (bmdt > T.time && T.samples.length) {           // 빈틈이 있으면 앞 샘플 길이를 늘려서 시간을 맞춰요
            T.samples[T.samples.length - 1].dur += bmdt - T.time; T.time = bmdt;
          }
        }
        T.started = true;

        var next = base;
        findAll(tf, 'trun').forEach(function (tr) {
          var v = u8[tr.body], f = dv.getUint32(tr.body) & 0xFFFFFF, q = tr.body + 4;
          var n = dv.getUint32(q); q += 4;
          var pos = next;
          if (f & 0x1) { pos = base + dv.getInt32(q); q += 4; }
          var firstFlags = null;
          if (f & 0x4) { firstFlags = dv.getUint32(q); q += 4; }
          var chunk = { first: T.samples.length, count: n, src: pos };
          for (var k = 0; k < n; k++) {
            var dur = dDur, size = dSize, flags = dFlags, cto = 0;
            if (f & 0x100) { dur = dv.getUint32(q); q += 4; }
            if (f & 0x200) { size = dv.getUint32(q); q += 4; }
            if (f & 0x400) { flags = dv.getUint32(q); q += 4; }
            else if (k === 0 && firstFlags !== null) flags = firstFlags;
            if (f & 0x800) { cto = v ? dv.getInt32(q) : dv.getUint32(q); q += 4; }
            if (pos + size > u8.length) throw new Error('sample outside file');
            T.samples.push({ off: pos, size: size, dur: dur, sync: !((flags >>> 16) & 1), cto: cto });
            T.time += dur;
            pos += size;
          }
          if (n) T.chunks.push(chunk);
          next = pos;
        });
      });
    });
    if (!order.some(function (id) { return tracks[id].samples.length; })) return null;

    /* ---------- 새 목차(moov) 만들기 ---------- */
    // 데이터는 원래 순서(조각 → 트랙) 그대로 이어 붙여요 → 영상 · 소리가 고르게 섞여 있어요
    var allChunks = [];
    order.forEach(function (id) { tracks[id].chunks.forEach(function (c) { c.track = id; allChunks.push(c); }); });
    allChunks.sort(function (a, b) { return a.src - b.src; });
    var rel = 0;
    allChunks.forEach(function (c) {
      var T = tracks[c.track], bytes = 0;
      for (var k = 0; k < c.count; k++) bytes += T.samples[c.first + k].size;
      c.bytes = bytes; c.rel = rel; rel += bytes;
    });
    var mdatSize = rel;
    var useCo64 = mdatSize + 1048576 > 4294967295;

    function stbl(T, origStbl, base) {
      var parts = [];
      var sb = boxes(u8, dv, origStbl.body, origStbl.end), stsd = find(sb, 'stsd');
      parts.push(u8.slice(stsd.start, stsd.end));
      var S = T.samples;
      // stts : 샘플 길이 (같은 값은 묶어서)
      var stts = [];
      S.forEach(function (s) { var l = stts[stts.length - 1]; if (l && l[1] === s.dur) l[0]++; else stts.push([1, s.dur]); });
      parts.push(fullbox('stts', 0, 0, function (w) { w.u32(stts.length); stts.forEach(function (e) { w.u32(e[0]); w.u32(e[1]); }); }));
      // ctts : 표시 시간 차이 (있을 때만)
      if (S.some(function (s) { return s.cto !== 0; })) {
        var neg = S.some(function (s) { return s.cto < 0; }), ct = [];
        S.forEach(function (s) { var l = ct[ct.length - 1]; if (l && l[1] === s.cto) l[0]++; else ct.push([1, s.cto]); });
        parts.push(fullbox('ctts', neg ? 1 : 0, 0, function (w) { w.u32(ct.length); ct.forEach(function (e) { w.u32(e[0]); if (neg) w.i32(e[1]); else w.u32(e[1]); }); }));
      }
      // stss : 키프레임 목록 (전부 키프레임이면 생략)
      if (S.some(function (s) { return !s.sync; })) {
        var ss = []; S.forEach(function (s, i) { if (s.sync) ss.push(i + 1); });
        parts.push(fullbox('stss', 0, 0, function (w) { w.u32(ss.length); ss.forEach(function (x) { w.u32(x); }); }));
      }
      // stsc : 묶음(청크)마다 샘플 수
      var sc = [];
      T.chunks.forEach(function (c, i) { var l = sc[sc.length - 1]; if (!l || l[1] !== c.count) sc.push([i + 1, c.count]); });
      parts.push(fullbox('stsc', 0, 0, function (w) { w.u32(sc.length); sc.forEach(function (e) { w.u32(e[0]); w.u32(e[1]); w.u32(1); }); }));
      // stsz : 샘플 크기
      parts.push(fullbox('stsz', 0, 0, function (w) { w.u32(0); w.u32(S.length); S.forEach(function (s) { w.u32(s.size); }); }));
      // stco / co64 : 묶음 위치
      parts.push(fullbox(useCo64 ? 'co64' : 'stco', 0, 0, function (w) {
        w.u32(T.chunks.length);
        T.chunks.forEach(function (c) { if (useCo64) w.u64(base + c.rel); else w.u32(base + c.rel); });
      }));
      return box('stbl', concat(parts));
    }

    function buildMoov(base) {
      var parts = [], movieDur = 0;
      order.forEach(function (id) {
        var T = tracks[id];
        if (!T.samples.length) return;
        var mediaDur = T.samples.reduce(function (a, s) { return a + s.dur; }, 0);
        var trackDur = Math.round(mediaDur * movieTs / T.ts);
        var delay = Math.round(T.startTime * movieTs / T.ts);       // 처음 시작이 0이 아니면 그만큼 비워 둬요
        movieDur = Math.max(movieDur, trackDur + delay);
        var tp = [];
        boxes(u8, dv, T.trak.body, T.trak.end).forEach(function (b) {
          if (b.type === 'tkhd') tp.push(patchDuration(u8, b, trackDur + delay));
          else if (b.type === 'edts') return;
          else if (b.type === 'mdia') {
            var mp = [];
            boxes(u8, dv, b.body, b.end).forEach(function (m) {
              if (m.type === 'mdhd') mp.push(patchDuration(u8, m, mediaDur));
              else if (m.type === 'minf') {
                var ip = [];
                boxes(u8, dv, m.body, m.end).forEach(function (x) {
                  ip.push(x.type === 'stbl' ? stbl(T, x, base) : u8.slice(x.start, x.end));
                });
                mp.push(box('minf', concat(ip)));
              } else mp.push(u8.slice(m.start, m.end));
            });
            if (delay > 0) tp.push(box('edts', fullbox('elst', 0, 0, function (w) {
              w.u32(2); w.u32(delay); w.i32(-1); w.u32(0x00010000);
              w.u32(trackDur); w.i32(0); w.u32(0x00010000);
            })));
            tp.push(box('mdia', concat(mp)));
          } else tp.push(u8.slice(b.start, b.end));
        });
        parts.push(box('trak', concat(tp)));
      });
      var head = [patchDuration(u8, mvhd, movieDur)];
      mk.forEach(function (b) {
        if (b.type === 'udta' || b.type === 'meta') head.push(u8.slice(b.start, b.end));
      });
      return box('moov', concat(head.concat(parts)));
    }

    var ftyp = (function () {
      var w = new Writer(); w.str('isom'); w.u32(512); ['isom', 'iso2', 'avc1', 'mp41'].forEach(function (s) { w.str(s); });
      return box('ftyp', w.out());
    })();
    var moovLen = buildMoov(0).length;                              // 위치 칸 크기는 값과 상관없이 같아요
    var mdatHdr = useCo64 ? 16 : 8;
    var dataStart = ftyp.length + moovLen + mdatHdr;
    var newMoov = buildMoov(dataStart);
    if (newMoov.length !== moovLen) throw new Error('moov size changed');

    var out = new Uint8Array(dataStart + mdatSize);
    out.set(ftyp, 0);
    out.set(newMoov, ftyp.length);
    var odv = new DataView(out.buffer), mp = ftyp.length + moovLen;
    if (useCo64) {
      odv.setUint32(mp, 1); out.set([109, 100, 97, 116], mp + 4);
      odv.setUint32(mp + 8, Math.floor((mdatSize + 16) / 4294967296)); odv.setUint32(mp + 12, (mdatSize + 16) % 4294967296);
    } else { odv.setUint32(mp, mdatSize + 8); out.set([109, 100, 97, 116], mp + 4); }
    allChunks.forEach(function (c) {
      var T = tracks[c.track], o = dataStart + c.rel;
      for (var k = 0; k < c.count; k++) {
        var s = T.samples[c.first + k];
        out.set(u8.subarray(s.off, s.off + s.size), o);
        o += s.size;
      }
    });
    return out;
  }

  var api = {
    defragment: function (buf) {
      try { return defragment(buf); } catch (err) { if (root.console) console.warn('[mp4-fix] 정리하지 못해서 원본을 써요', err); return null; }
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MP4Fix = api;
})(typeof window !== 'undefined' ? window : globalThis);

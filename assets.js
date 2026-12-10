// Asset renderer extracted from Asset Lab. No music/API dependencies.
const AssetEngine = (() => {
let layer; const images = new Map(); let imgCounter=0;
const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-Math.pow(1-clamp(x),3);
function init(){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;layer={canvas,drawingContext:canvas.getContext('2d')};}
function addImage(im){const id=++imgCounter;images.set(id,{original:im,cache:new Map()});return id;}
function radial(ctx, x, y, r, c) { let g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
// Background graphics and optional local image.
function drawBackground(ctx, s, time, span) { let t = time * s.bgSpeed; ctx.save(); ctx.fillStyle = s.bg1; ctx.fillRect(0, 0, W, H); switch (s.bg) {
    case 'gradient':
    case 'light & shadow': {
        let x = s.bg === 'gradient' ? W : W * .5 + Math.sin(t) * W * .4;
        let g = ctx.createLinearGradient(0, 0, x || 1, H);
        g.addColorStop(0, s.bg1);
        g.addColorStop(.55, s.bg2);
        g.addColorStop(1, s.bg3);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        break;
    }
    case 'airbrush':
    case 'color flow': {
        let a = s.bg === 'airbrush' ? .35 : 1;
        radial(ctx, W * .5 + Math.cos(t * .4 * a) * W * .42, H * .5 + Math.sin(t * .6 * a) * H * .4, 600, s.bg2);
        radial(ctx, W * .5 + Math.cos(t * .5 * a + 2.5) * W * .45, H * .5 + Math.sin(t * .5 * a + 2.5) * H * .45, 530, s.bg3);
        break;
    }
    case 'moire': {
        ctx.lineWidth = 1.2;
        for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass ? s.bg3 : s.bg2;
            for (let j = -20; j < 90; j++) {
                ctx.beginPath();
                for (let x = 0; x <= W; x += 5) {
                    let y = j * 9 + 55 * Math.sin(x * .009 + j * .055 + (pass ? -1 : 1) * t * .5);
                    if (x === 0)
                        ctx.moveTo(x, y);
                    else
                        ctx.lineTo(x, y);
                }
                ctx.stroke();
            }
        }
        break;
    }
    case 'halftone wave': {
        ctx.fillStyle = s.bg2;
        for (let y = 5; y < H; y += 12)
            for (let x = 5; x < W; x += 12) {
                let r = .4 + 5 * (.5 + .5 * Math.sin(x * .012 + y * .017 + t));
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
        break;
    }
    case 'ribbed light': {
        radial(ctx, W / 2 + Math.sin(t) * W * .35, H / 2, 580, s.bg2);
        for (let x = 0; x < W; x += 18) {
            let g = ctx.createLinearGradient(x, 0, x + 18, 0);
            g.addColorStop(0, s.bg3 + '88');
            g.addColorStop(.45, '#ffffff00');
            g.addColorStop(1, '#00000033');
            ctx.fillStyle = g;
            ctx.fillRect(x, 0, 18, H);
        }
        break;
    }
    case 'image':
        drawPhoto(ctx, s, time, span);
        break;
    case 'bokeh': {
        // 빛망울(보케): 초점이 흐려진 도시 불빛. 배경색 1→2→3 = 하늘 위→가운데→아래.
        // 문장이 바뀔 때 불빛이 튀지 않도록 문장별 시간 대신 전체 시계(clock)를 써요.
        const gt = (typeof clock === 'number' ? clock : time) * s.bgSpeed;
        let g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, s.bg1);
        g.addColorStop(.7, s.bg2);
        g.addColorStop(1, s.bg3);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const cols = ['255,196,120', '255,140,170', '150,190,255', '255,230,180', '190,160,255'];
        const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
        for (let i = 0; i < 26; i++) {
            const r = 20 + rnd(i, 1) * 68;
            const x = ((rnd(i, 2) * W + gt * 12 * (.5 + rnd(i, 3))) % (W + 160)) - 80;
            const y = H * .25 + rnd(i, 4) * H * .7 + Math.sin(gt * .5 + i) * 12;
            const a = (.18 + .22 * rnd(i, 5)) * (.7 + .3 * Math.sin(gt * .7 + i));
            const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
            rg.addColorStop(0, `rgba(${cols[i % 5]},${a})`);
            rg.addColorStop(.6, `rgba(${cols[i % 5]},${a * .45})`);
            rg.addColorStop(1, `rgba(${cols[i % 5]},0)`);
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        break;
    }
} ctx.restore(); }
function drawSnow(ctx,time,amount){
    const density=clamp(Number(amount)||0,0,100),count=Math.round(density*100/45),mod=(v,m)=>((v%m)+m)%m;
    const unit=(i,c)=>{const x=Math.sin((i+1)*127.1+(c+1)*311.7)*43758.5453123;return x-Math.floor(x);};
    ctx.save();ctx.fillStyle='#fff';
    for(let i=0;i<count;i++){
        const depth=unit(i,0),phase=unit(i,1)*Math.PI*2,baseX=unit(i,2)*W;
        const y=mod(unit(i,3)*H+time*(18+depth*58),H+12)-6;
        const x=mod(baseX+Math.sin(time*(.35+depth*1.1)+phase)*(4+depth*20),W);
        ctx.globalAlpha=.35+depth*.6;ctx.beginPath();ctx.arc(x,y,.7+depth*2.1,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
}
function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
// Image processing: cache by selected effect, colors and strength.
function processedPhoto(entry, s) { let key = [s.imageEffect, s.bg1, s.bg2, s.imageStrength].join('|'); if (entry.cache.has(key))
    return entry.cache.get(key); if (s.imageEffect === 'none' || s.imageStrength === 0)
    return entry.original; let b = document.createElement('canvas'); let im = entry.original; let scale = Math.min(1, 1200 / Math.max(im.width, im.height)); b.width = Math.max(1, Math.round(im.width * scale)); b.height = Math.max(1, Math.round(im.height * scale)); let c = b.getContext('2d'); if (s.imageEffect === 'blur')
    c.filter = `blur(${9 * s.imageStrength / 100}px)`; c.drawImage(im, 0, 0, b.width, b.height); if (s.imageEffect !== 'blur') {
    let d = c.getImageData(0, 0, b.width, b.height), a = rgb(s.bg1), z = rgb(s.bg2), matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 0; i < d.data.length; i += 4) {
        let v = (.299 * d.data[i] + .587 * d.data[i + 1] + .114 * d.data[i + 2]) / 255;
        let p = i / 4, x = p % b.width, y = Math.floor(p / b.width);
        if (s.imageEffect === 'threshold')
            v = v > .5 ? 1 : 0;
        if (s.imageEffect === 'dither')
            v = v > (matrix[(y % 4) * 4 + x % 4] + .5) / 16 ? 1 : 0;
        for (let j = 0; j < 3; j++) {
            let orig = d.data[i + j], effect = s.imageEffect === 'negative' ? 255 - d.data[i + j] : ['duotone', 'dither'].includes(s.imageEffect) ? a[j] + (z[j] - a[j]) * v : v * 255;
            d.data[i + j] = orig + (effect - orig) * s.imageStrength / 100;
        }
    }
    c.putImageData(d, 0, 0);
} if (entry.cache.size > 12)
    entry.cache.clear(); entry.cache.set(key, b); return b; }
function drawPhoto(ctx, s, time, span) { let e = images.get(s.imageId); if (!e)
    return; let im = processedPhoto(e, s), t = time * s.bgSpeed, z = 1, dx = 0, dy = 0; switch (s.imageMotion) {
    case 'zoom':
        z = 1 + .22 * clamp(time / span);
        break;
    case 'pan':
        z = 1.24;
        dx = Math.sin(t) * W * .08;
        break;
    case 'punch':
        z = 1 + .24 * Math.exp(-time * 7);
        break;
    case 'shake':
        z = 1.12;
        dx = Math.sin(t * 15) * W * .025;
        dy = Math.cos(t * 19) * H * .025;
        break;
    case 'float':
        z = 1.18;
        dx = Math.sin(t) * W * .045;
        dy = Math.cos(t) * H * .045;
        break;
} let sc = Math.max(W / im.width, H / im.height) * z * s.imageZoom / 100, w = im.width * sc, h = im.height * sc; ctx.drawImage(im, clamp((W - w) * s.imageX / 100 + dx, W - w, 0), clamp((H - h) * s.imageY / 100 + dy, H - h, 0), w, h); }
// Typography: phase timing, continuous transforms, experimental layout, compositing.
function drawType(ctx, s, text, time, span, ln = {}, bassScale = 1) {
    const h = layer.drawingContext;
    h.clearRect(0, 0, W, H);
    if (!text)
        return;
    let t = Math.min(time, s.motionSeconds > 0 ? s.motionSeconds : Infinity) * s.speed, k = s.intensity / 100, n = s.copies;
    let x = W * s.x / 100, y = H * s.y / 100;
    let fam = '"' + s.font + '", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    let fs = s.size;
    h.font = `${s.weight} ${fs}px ${fam}`;
    fs = Math.min(fs, fs * W * .82 / Math.max(1, h.measureText(text).width));
    let font = `${s.weight} ${fs}px ${fam}`;
    h.font = font;
    if (s.experimental !== 'none' || s.orientation === 'vertical') {
  const w = Math.min(h.measureText(text).width, W * .9);
  if (s.align === 'left') x += w / 2;
  else if (s.align === 'right') x -= w / 2;
  x = clamp(x, w / 2 + 20, W - w / 2 - 20);
}
    let et = s.entrance === 'none' ? 0 : s.enterTime, xt = s.exit === 'none' ? 0 : s.exitTime, ratio = Math.min(1, span / Math.max(.001, et + xt));
    et *= ratio;
    xt *= ratio;
    let ep = et ? clamp(time / et) : 1, xp = xt ? clamp((span - time) / xt) : 1;
    let p1 = ease(ep), p2 = ease(xp);
    let alpha = 1, dx = 0, dy = 0, sx = bassScale, sy = bassScale, rot = 0, blur = 0, mask = 1, charsProgress = 1, stagger = 1, tracking = 0;
    function phase(mode, p) { let q = 1 - p; switch (mode) {
        case 'fade':
            alpha *= p;
            break;
        case 'slide up':
            dy += 90 * q;
            alpha *= p;
            break;
        case 'slide side':
            dx += 180 * q;
            alpha *= p;
            break;
        case 'pop':
            sx *= .55 + .45 * p + .12 * Math.sin(p * Math.PI);
            sy *= .55 + .45 * p + .12 * Math.sin(p * Math.PI);
            alpha *= p;
            break;
        case 'blur':
            blur += 18 * q;
            alpha *= p;
            break;
        case 'mask':
            mask *= p;
            break;
        case 'unfold':
            sy *= .02 + .98 * p;
            break;
        case 'compression':
            sy *= 1 + 2 * q;
            alpha *= p;
            break;
        case 'typewriter':
            charsProgress = Math.min(charsProgress, p);
            break;
        case 'stagger':
            stagger = Math.min(stagger, p);
            break;
        case 'tracking':
            tracking += q * 22;
            alpha *= p;
            break;
    } }
    phase(s.entrance, p1);
    let beforeX = dx, beforeY = dy;
    phase(s.exit, p2);
    if (s.exit === 'slide up')
        dy = 2 * beforeY - dy;
    if (s.exit === 'slide side')
        dx = 2 * beforeX - dx;
    switch (s.basic) {
        case 'shake':
            dx += Math.sin(t * 15) * 28 * k;
            dy += Math.cos(t * 19) * 12 * k;
            break;
        case 'rotate':
            rot += Math.sin(t * 2) * .28 * k;
            break;
        case 'pulse':
            sx *= 1 + .3 * Math.sin(t * 3) * k;
            sy *= 1 + .3 * Math.sin(t * 3) * k;
            break;
        case 'float':
            dy += Math.sin(t * 1.5) * 45 * k;
            break;
        case 'bounce':
            dy -= Math.abs(Math.sin(t * 3)) * 75 * k;
            break;
        case 'swing':
            rot += Math.sin(t * 2) * .35 * k;
            dx += Math.sin(t * 2) * 35 * k;
            break;
        case 'orbit':
            dx += Math.cos(t * 2) * 65 * k;
            dy += Math.sin(t * 2) * 40 * k;
            break;
        case 'flicker':
            alpha *= (Math.sin(t*8)*Math.sin(t*3.7)>.55) ? 1-k*.7 : 1;
            break;
        case 'breathing':
            sx *= 1 + .1 * Math.sin(t * 1.2) * k;
            sy *= 1 + .1 * Math.sin(t * 1.2) * k;
            break;
    }
    let chars = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text)].map(v => v.segment) : Array.from(text);
    let visible = chars.slice(0, Math.ceil(chars.length * charsProgress)).join('');
    function tx(str, px, py, ax = 1, ay = 1, a = 1, outline = null, angle = 0) { if (!str)
        return; h.save(); h.translate(px, py); h.rotate(angle); h.scale(ax, ay); h.font = font; h.textAlign = 'center'; h.textBaseline = 'middle'; h.globalAlpha *= a; h.fillStyle = s.fg; h.strokeStyle = s.accent; h.lineWidth = s.stroke; let mode = outline === true ? 'hollow' : outline === false ? 'solid' : s.textEffect; let w = h.measureText(str).width; if (mode === 'highlight') {
        h.fillStyle = s.accent;
        h.fillRect(-w / 2 - s.stroke * 3, -fs * .55 - s.stroke, w + s.stroke * 6, fs * 1.1 + s.stroke * 2);
        h.fillStyle = s.fg;
    } if (mode === 'gradient') {
        let gr = h.createLinearGradient(-w / 2, 0, w / 2, 0);
        gr.addColorStop(0, s.fg);
        gr.addColorStop(1, s.accent);
        h.fillStyle = gr;
    } if (mode === 'shadow') {
        h.shadowColor = s.accent;
        h.shadowOffsetX = s.stroke * 2;
        h.shadowOffsetY = s.stroke * 2;
        h.shadowBlur = s.stroke;
    } if (mode === 'offset shadow' || mode === 'extrusion') {
        h.fillStyle = s.accent;
        for (let j = mode === 'extrusion' ? Math.round(s.stroke * 2) : Math.round(s.stroke * 2); j > 0; j -= mode === 'extrusion' ? 1 : Math.max(1, Math.round(s.stroke * 2)))
            h.fillText(str, j, j);
        h.fillStyle = s.fg;
    } if (mode === 'glow') {
        h.shadowColor = s.accent;
        h.shadowBlur = s.stroke * 5;
    } if (mode === 'rgb split') {
        h.fillStyle = s.accent;
        h.fillText(str, -s.stroke * 2, 0);
        let c = rgb(s.accent);
        h.fillStyle = `rgb(${255 - c[0]},${255 - c[1]},${255 - c[2]})`;
        h.fillText(str, s.stroke * 2, 0);
        h.fillStyle = s.fg;
    } if (mode === 'hollow') {
        h.strokeStyle = s.fg;
        h.strokeText(str, 0, 0);
    }
    else {
        if (mode === 'outline') {
            h.lineWidth = s.stroke * 2;
            h.strokeText(str, 0, 0);
        }
        h.fillText(str, 0, 0);
        if (ln.karaoke && s.experimental === 'none' && s.orientation === 'horizontal' && s.textEffect === 'solid') {
          h.fillStyle = '#ffffff'; h.fillText(str,0,0);
          h.beginPath(); h.rect(-w/2,-fs,w*clamp(ln.fill ?? 0),fs*2); h.clip();
          h.fillStyle=s.fg; h.fillText(str,0,0);
        }
    } h.restore(); }
    h.save();
    h.translate(x + dx, y + dy);
    h.rotate(rot);
    h.scale(sx, sy);
    h.globalAlpha = alpha;
    if (blur)
        h.filter = `blur(${blur}px)`;
    if (mask < 1) {
        let w = h.measureText(text).width;
        h.beginPath();
        h.rect(-w / 2 - 5, -H, w * mask + 5, H * 2);
        h.clip();
    }
    let mode = s.experimental;
    if (mode === 'none' && s.orientation === 'vertical') {
        let a = chars.filter(c => c.trim()).slice(0, Math.ceil(chars.length * charsProgress));
        let gap = Math.min(fs + s.letterSpacing, H * .85 / Math.max(1, a.length));
        let z = Math.min(1, gap / fs);
        a.forEach((v, i) => tx(v, 0, (i - (a.length - 1) / 2) * gap, z, z));
    }
    else if (mode === 'none' && (stagger < 1 || tracking > 0 || s.letterSpacing !== 0 || s.align !== 'center')) {
        tracking += s.letterSpacing;
        let widths = chars.map(c => h.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1), xx = s.align === 'left' ? 0 : s.align === 'right' ? -total : -total / 2;
        chars.forEach((c, i) => { let q = clamp(stagger * 1.7 - i / Math.max(1, chars.length) * .7); if (i < Math.ceil(chars.length * charsProgress))
            tx(c, xx + widths[i] / 2, 50 * (1 - q), 1, 1, q); xx += widths[i] + tracking; });
    }
    else
        switch (mode) {
            case 'stretch': {
                let a = 1 + .8 * k * Math.sin(t * 2);
                tx(visible, 0, 0, 1, a);
                break;
            }
            case 'echo':
                for (let i = n; i >= 0; i--) {
                    let q = t - i * .12;
                    tx(visible, Math.sin(q * 2) * 50 * k + i * s.spacing * .3 * k, Math.cos(q * 2) * 60 * k + i * s.spacing * k, 1, 1, i ? (.12 + .4 * (1 - i / (n + 1))) : 1, i ? true : null);
                }
                break;
            case 'warp':
            case 'slice':
                tx(visible, 0, 0, 1, 1 + .6 * k);
                break;
            case 'mask': {
                tx(visible, 0, 0, 1, 1.6, 1, true);
                h.save();
                let yy = Math.sin(t * 1.8) * fs;
                h.beginPath();
                h.rect(-W, yy - fs * .45, W * 2, fs * .9);
                h.clip();
                tx(visible, 0, 0, 1, 1.6);
                h.restore();
                break;
            }
            case 'word split':
            case 'word focus': {
                let a = visible.trim().split(/\s+/);
                if (a.length === 1 && a[0].length > 6)
                    a = Array.from(a[0]);
                let gap = Math.min(fs * 1.05 + s.spacing, H * .74 / Math.max(1, a.length));
                a.forEach((v, i) => { let sc = Math.min(1.4, W * .75 / Math.max(1, h.measureText(v).width), gap / fs * .95); if (mode === 'word focus' && i === Math.floor(a.length / 2))
                    sc *= 1.35; tx(v, (i % 2 ? 1 : -1) * W * .10 * k * Math.sin(t + i + .6), (i - (a.length - 1) / 2) * gap, sc, sc * (1 + .18 * k * Math.sin(t * 2 + i))); });
                break;
            }
            case 'scroll':
            case 'fill & outline':
            case 'repetition': {
                let gap = Math.min(H / n, fs + s.spacing);
                for (let i = 0; i < n; i++) {
                    let yy = mode === 'scroll' ? ((i * gap + t * 65) % (gap * n)) - gap * n / 2 : (i - (n - 1) / 2) * gap;
                    let ol = mode === 'fill & outline' ? ((Math.floor(t * 2) + i) % n !== 0) : i !== Math.floor(n / 2);
                    tx(visible, 0, yy, 1, Math.min(1, gap / fs * .85), 1, ol);
                }
                break;
            }
            case 'character wave': {
                let a = chars.slice(0, Math.ceil(chars.length * charsProgress)), ws = a.map(v => h.measureText(v).width), xx = -ws.reduce((a, b) => a + b, 0) / 2;
                a.forEach((v, i) => { let q = t * 2 - i * .55; tx(v, xx + ws[i] / 2, Math.sin(q) * 75 * k, 1, 1 + .55 * k * Math.cos(q)); xx += ws[i] + s.spacing * .3; });
                break;
            }
            case 'cylinder':
                for (let i = 0; i < n + 4; i++) {
                    let q = t * .9 + i * Math.PI * 2 / (n + 4), d = Math.cos(q);
                    tx(visible, 0, Math.sin(q) * H * .35, .9 + .1 * d, Math.max(.06, Math.abs(d)), .2 + .8 * Math.max(0, d), d < 0);
                }
                break;
            case 'grid':
            case 'vertical': {
                let a = chars.filter(c => c.trim()).slice(0, Math.ceil(chars.length * charsProgress));
                let cols = mode === 'vertical' ? 1 : Math.max(1, Math.ceil(Math.sqrt(a.length * 1.6))), rows = Math.max(1, Math.ceil(a.length / cols));
                let cw = W * .76 / cols, ch = H * .8 / rows;
                let z = Math.max(.1, Math.min(cw, ch) - s.spacing) / fs * .85;
                a.forEach((v, i) => { let q = 1 + .18 * k * Math.sin(t * 2 + i * .7); tx(v, (i % cols - (cols - 1) / 2) * cw, (Math.floor(i / cols) - (rows - 1) / 2) * ch, z * q, z * q); });
                break;
            }
            case 'circular': {
                let a = chars.slice(0, Math.ceil(chars.length * charsProgress)), r = H * .3, z = Math.min(.9, 2 * Math.PI * r / Math.max(1, a.length * fs) * .85);
                a.forEach((v, i) => { let q = i * Math.PI * 2 / a.length + t * .6; tx(v, Math.cos(q) * r, Math.sin(q) * r, z, z, 1, null, q + Math.PI / 2); });
                break;
            }
            default: tx(visible, 0, 0);
        }
    h.restore();
    ctx.save();
    if (mode === 'warp' || mode === 'slice') {
        let step = Math.max(1, Math.round(H / s.slices));
        for (let yy = 0; yy < H; yy += step) {
            let sh = Math.min(step, H - yy), off = Math.sin(yy * .025 + t * 3) * k * (mode === 'warp' ? 70 : 100);
            ctx.drawImage(layer.canvas, 0, yy, W, sh, off, yy, W, sh);
        }
    }
    else
        ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
}

return {init,addImage,drawBackground,drawSnow,drawType};
})();
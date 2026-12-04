// If the p5.js CDN cannot be reached, use only the small Canvas API subset
// this particular sketch needs. This is not a replacement for general p5.js.
if (typeof window.p5 === 'undefined') {
  window.createGraphics = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const drawingContext = canvas.getContext('2d');
    return { canvas, drawingContext, pixelDensity() {} };
  };
  window.createCanvas = (w, h) => {
    const g = window.createGraphics(w, h);
    window.drawingContext = g.drawingContext;
    return { parent(id) { document.getElementById(id).append(g.canvas); } };
  };
  window.pixelDensity = () => {};
  window.saveCanvas = (name, ext) => {
    const a = document.createElement('a');
    a.download = `${name}.${ext}`;
    a.href = window.drawingContext.canvas.toDataURL('image/png');
    a.click();
  };
  window.addEventListener('load', () => {
    window.setup();
    let prev=performance.now(); const tick = now => { window.deltaTime=now-prev; prev=now; window.draw(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}

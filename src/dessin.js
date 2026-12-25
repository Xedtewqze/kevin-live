// Petits outils de dessin (repris de blocky.js).
import * as THREE from 'three';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { c, g, draw }; return t;
}
export function fitText(g, txt, x, y, maxW, size, weight = 900, color = '#111', align = 'center') {
  let s = size;
  g.font = `${weight} ${s}px M`;
  while (g.measureText(txt).width > maxW && s > 8) { s -= 2; g.font = `${weight} ${s}px M`; }
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y);
}

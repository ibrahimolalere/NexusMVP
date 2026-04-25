import * as THREE from 'three';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawQuoteBubbleShape(ctx) {
  // Circular bubble body.
  ctx.beginPath();
  ctx.arc(170, 58, 54, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(18, 19, 24, 0.62)';
  ctx.fill();
}

function drawTail(ctx) {
  ctx.beginPath();
  ctx.moveTo(202, 88);
  ctx.lineTo(214, 116);
  ctx.lineTo(228, 82);
  ctx.closePath();
  ctx.fillStyle = 'rgba(18, 19, 24, 0.62)';
  ctx.fill();
}

function truncateText(text, maxLen = 18) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}...`;
}

function drawQuoteIcon(ctx, color) {
  ctx.save();
  ctx.translate(138, 37);
  ctx.fillStyle = color;
  roundedRect(ctx, 0, 0, 20, 16, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(13, 16);
  ctx.quadraticCurveTo(19, 16, 16, 24);
  ctx.quadraticCurveTo(11, 30, 10, 22);
  ctx.closePath();
  ctx.fill();

  roundedRect(ctx, 34, 0, 20, 16, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(47, 16);
  ctx.quadraticCurveTo(53, 16, 50, 24);
  ctx.quadraticCurveTo(45, 30, 44, 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function createContributionBubbleSprite(content, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  drawQuoteBubbleShape(ctx);
  drawTail(ctx);
  drawQuoteIcon(ctx, 'rgba(255,255,255,0.96)');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.center.set(0.5, 0);
  sprite.scale.set(0.68, 0.28, 1);
  sprite.position.set(0, options.y ?? 1.84, 0);
  return { sprite, texture };
}

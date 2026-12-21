import * as THREE from 'three';

export interface BotanicalTextureSet {
  petalColor: THREE.CanvasTexture;
  petalBump: THREE.CanvasTexture;
  petalRoughness: THREE.CanvasTexture;
  leafColor: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  leafRoughness: THREE.CanvasTexture;
  stemBump: THREE.CanvasTexture;
  soilColor: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for procedural textures');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-detail procedural botanical textures for rose petals, leaves,
 * stem fibers, and mossy soil so the app loads instantly with zero external assets.
 */
export function createBotanicalTextures(): BotanicalTextureSet {
  // 1. Rose Petal Albedo (base-to-tip crimson velvet gradient + delicate radial veins)
  const [pColCanvas, pCol] = makeCanvas(512, 512);
  const grad = pCol.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, '#3a040e'); // deep wine base
  grad.addColorStop(0.14, '#6d091b');
  grad.addColorStop(0.45, '#a80f2a'); // rich crimson body
  grad.addColorStop(0.78, '#c81736'); // vibrant velvety scarlet
  grad.addColorStop(0.95, '#d72342'); // luminous sunlit edge
  grad.addColorStop(1.0, '#b51430'); // subtly darker rolled rim
  pCol.fillStyle = grad;
  pCol.fillRect(0, 0, 512, 512);

  // Radial organic shading (slight warmth along petal center, richer margins)
  const radGrad = pCol.createRadialGradient(256, 360, 20, 256, 260, 320);
  radGrad.addColorStop(0, 'rgba(255, 190, 120, 0.14)');
  radGrad.addColorStop(0.35, 'rgba(180, 18, 45, 0.0)');
  radGrad.addColorStop(1, 'rgba(35, 2, 10, 0.28)');
  pCol.fillStyle = radGrad;
  pCol.fillRect(0, 0, 512, 512);

  // Subtle fanning rose petal veins
  pCol.lineCap = 'round';
  for (let i = -18; i <= 18; i++) {
    const spread = i / 18;
    pCol.beginPath();
    pCol.moveTo(256 + spread * 32, 512);
    const cp1x = 256 + spread * 120;
    const cp1y = 330;
    const cp2x = 256 + spread * 215;
    const cp2y = 140;
    const endX = 256 + spread * 250;
    const endY = 12 + Math.abs(spread) * 45;
    pCol.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
    pCol.strokeStyle =
      i % 2 === 0 ? 'rgba(65, 4, 16, 0.18)' : 'rgba(255, 120, 145, 0.08)';
    pCol.lineWidth = i === 0 ? 2.4 : 1.1;
    pCol.stroke();
  }

  // 2. Rose Petal Bump & Roughness (micro velvet cellular grain + fanning veins)
  const [pBumpCanvas, pBump] = makeCanvas(512, 512);
  pBump.fillStyle = '#808080';
  pBump.fillRect(0, 0, 512, 512);
  for (let i = -22; i <= 22; i++) {
    const spread = i / 22;
    pBump.beginPath();
    pBump.moveTo(256 + spread * 28, 512);
    pBump.bezierCurveTo(
      256 + spread * 115,
      340,
      256 + spread * 210,
      150,
      256 + spread * 255,
      0
    );
    pBump.strokeStyle = 'rgba(225, 225, 225, 0.28)';
    pBump.lineWidth = Math.abs(i) < 3 ? 2.2 : 1.25;
    pBump.stroke();

    // Adjacent valley for soft ridge
    pBump.beginPath();
    pBump.moveTo(256 + spread * 28 + 2, 512);
    pBump.bezierCurveTo(
      256 + spread * 115 + 2,
      340,
      256 + spread * 210 + 2,
      150,
      256 + spread * 255 + 2,
      0
    );
    pBump.strokeStyle = 'rgba(40, 40, 40, 0.18)';
    pBump.lineWidth = 1.0;
    pBump.stroke();
  }
  // Fine velvet papillae grain
  const bumpImg = pBump.getImageData(0, 0, 512, 512);
  const bData = bumpImg.data;
  for (let i = 0; i < bData.length; i += 4) {
    const px = (i / 4) % 512;
    const py = Math.floor(i / 4 / 512);
    const n =
      Math.sin(px * 0.85 + py * 0.37) * Math.cos(py * 0.91 - px * 0.23) * 9 +
      Math.sin((px + py) * 1.7) * 5;
    const v = Math.max(0, Math.min(255, bData[i] + n));
    bData[i] = v;
    bData[i + 1] = v;
    bData[i + 2] = v;
  }
  pBump.putImageData(bumpImg, 0, 0);

  const [pRoughCanvas, pRough] = makeCanvas(512, 512);
  const rGrad = pRough.createLinearGradient(0, 512, 0, 0);
  rGrad.addColorStop(0.0, '#8e8e8e'); // slightly silkier near base
  rGrad.addColorStop(0.5, '#a8a8a8'); // velvety matte mid-petal
  rGrad.addColorStop(1.0, '#969696'); // delicate sheen near edge
  pRough.fillStyle = rGrad;
  pRough.fillRect(0, 0, 512, 512);

  // 3. Rose Leaf Color, Bump & Roughness (deep botanical forest green + burgundy-tinted rim + pinnate veins)
  const [lColCanvas, lCol] = makeCanvas(512, 512);
  const lGrad = lCol.createLinearGradient(0, 512, 0, 0);
  lGrad.addColorStop(0.0, '#1e3e1c');
  lGrad.addColorStop(0.5, '#254d22');
  lGrad.addColorStop(0.88, '#2d5b27');
  lGrad.addColorStop(1.0, '#3e4e26'); // subtle bronzed tip
  lCol.fillStyle = lGrad;
  lCol.fillRect(0, 0, 512, 512);

  // Slight reddish-bronze edge tint authentic to rose leaves
  const edgeGrad = lCol.createRadialGradient(256, 260, 120, 256, 260, 270);
  edgeGrad.addColorStop(0, 'rgba(35, 85, 32, 0)');
  edgeGrad.addColorStop(0.82, 'rgba(42, 65, 25, 0.15)');
  edgeGrad.addColorStop(1, 'rgba(95, 38, 30, 0.42)');
  lCol.fillStyle = edgeGrad;
  lCol.fillRect(0, 0, 512, 512);

  const [lBumpCanvas, lBump] = makeCanvas(512, 512);
  lBump.fillStyle = '#808080';
  lBump.fillRect(0, 0, 512, 512);

  // Central midrib
  lCol.strokeStyle = 'rgba(130, 175, 92, 0.55)';
  lCol.lineWidth = 4;
  lCol.beginPath();
  lCol.moveTo(256, 512);
  lCol.lineTo(256, 18);
  lCol.stroke();

  lBump.strokeStyle = 'rgba(235, 235, 235, 0.85)';
  lBump.lineWidth = 5;
  lBump.beginPath();
  lBump.moveTo(256, 512);
  lBump.lineTo(256, 18);
  lBump.stroke();

  // Lateral pinnate veins
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 1; k <= 10; k++) {
      const yStart = 490 - k * 44;
      const reach = 230 * Math.sin((k / 11) * Math.PI);
      const xEnd = 256 + side * reach;
      const yEnd = yStart - 62;

      lCol.strokeStyle = 'rgba(120, 165, 85, 0.34)';
      lCol.lineWidth = 2.0 - k * 0.08;
      lCol.beginPath();
      lCol.moveTo(256, yStart);
      lCol.quadraticCurveTo(256 + side * reach * 0.55, yStart - 16, xEnd, yEnd);
      lCol.stroke();

      lBump.strokeStyle = 'rgba(215, 215, 215, 0.55)';
      lBump.lineWidth = 2.6 - k * 0.1;
      lBump.beginPath();
      lBump.moveTo(256, yStart);
      lBump.quadraticCurveTo(256 + side * reach * 0.55, yStart - 16, xEnd, yEnd);
      lBump.stroke();

      // Fine secondary cross-veinlets
      for (let sub = 0.3; sub <= 0.8; sub += 0.25) {
        const sx = 256 + side * reach * sub;
        const sy = yStart - sub * 42;
        lBump.strokeStyle = 'rgba(175, 175, 175, 0.24)';
        lBump.lineWidth = 1;
        lBump.beginPath();
        lBump.moveTo(sx, sy);
        lBump.lineTo(sx + side * 18, sy - 20);
        lBump.stroke();
      }
    }
  }

  const [lRoughCanvas, lRough] = makeCanvas(256, 256);
  lRough.fillStyle = '#5e5e5e'; // waxy semi-glossy rose leaf cuticle
  lRough.fillRect(0, 0, 256, 256);
  lRough.strokeStyle = '#909090';
  lRough.lineWidth = 3;
  lRough.beginPath();
  lRough.moveTo(128, 256);
  lRough.lineTo(128, 8);
  lRough.stroke();

  // 4. Stem Fibrous Longitudinal Bump
  const [sBumpCanvas, sBump] = makeCanvas(256, 256);
  sBump.fillStyle = '#808080';
  sBump.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    const shade = 112 + Math.floor(Math.sin(x * 0.45) * 20 + Math.cos(x * 1.1) * 12);
    sBump.fillStyle = `rgb(${shade},${shade},${shade})`;
    sBump.fillRect(x, 0, 2, 256);
  }

  // 5. Rich Dark Mossy Soil Color & Bump
  const [soilColCanvas, soilCol] = makeCanvas(512, 512);
  const soilBumpCanvas = document.createElement('canvas');
  soilBumpCanvas.width = 512;
  soilBumpCanvas.height = 512;
  const soilBumpCtx = soilBumpCanvas.getContext('2d')!;

  const scImg = soilCol.createImageData(512, 512);
  const sbImg = soilBumpCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const dx = (x - 256) / 256;
      const dy = (y - 256) / 256;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n1 = Math.sin(x * 0.09) * Math.cos(y * 0.11);
      const n2 = Math.sin(x * 0.31 + y * 0.27) * 0.5;
      const n3 = Math.cos(x * 0.77 - y * 0.63) * 0.25;
      const grain = (n1 + n2 + n3) * 0.5 + 0.5;

      // Subtle mossy patches near center of mound
      const mossMask = Math.max(0, 1 - dist * 1.35) * Math.max(0, n1 * 0.7 + 0.2);

      const baseR = 26 + grain * 22 - mossMask * 8;
      const baseG = 21 + grain * 18 + mossMask * 22;
      const baseB = 18 + grain * 13 - mossMask * 5;
      const edgeFade = Math.max(0.28, 1 - Math.pow(dist, 1.8) * 0.75);

      scImg.data[idx] = Math.max(0, Math.min(255, baseR * edgeFade));
      scImg.data[idx + 1] = Math.max(0, Math.min(255, baseG * edgeFade));
      scImg.data[idx + 2] = Math.max(0, Math.min(255, baseB * edgeFade));
      scImg.data[idx + 3] = 255;

      const bumpVal = Math.max(0, Math.min(255, Math.floor(grain * 210 + 25)));
      sbImg.data[idx] = bumpVal;
      sbImg.data[idx + 1] = bumpVal;
      sbImg.data[idx + 2] = bumpVal;
      sbImg.data[idx + 3] = 255;
    }
  }
  soilCol.putImageData(scImg, 0, 0);
  soilBumpCtx.putImageData(sbImg, 0, 0);

  const petalColor = finalizeTexture(pColCanvas, true);
  const petalBump = finalizeTexture(pBumpCanvas, false);
  const petalRoughness = finalizeTexture(pRoughCanvas, false);
  const leafColor = finalizeTexture(lColCanvas, true);
  const leafBump = finalizeTexture(lBumpCanvas, false);
  const leafRoughness = finalizeTexture(lRoughCanvas, false);
  const stemBump = finalizeTexture(sBumpCanvas, false, 2, 6);
  const soilColor = finalizeTexture(soilColCanvas, true);
  const soilBump = finalizeTexture(soilBumpCanvas, false);

  return {
    petalColor,
    petalBump,
    petalRoughness,
    leafColor,
    leafBump,
    leafRoughness,
    stemBump,
    soilColor,
    soilBump,
    dispose: () => {
      petalColor.dispose();
      petalBump.dispose();
      petalRoughness.dispose();
      leafColor.dispose();
      leafBump.dispose();
      leafRoughness.dispose();
      stemBump.dispose();
      soilColor.dispose();
      soilBump.dispose();
    },
  };
}

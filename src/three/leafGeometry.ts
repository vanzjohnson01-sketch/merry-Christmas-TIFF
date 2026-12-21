import * as THREE from 'three';

/**
 * Builds an authentic serrated rose leaflet extending along +Z (length ~1.0)
 * with a gentle V-fold along the midrib and a GPU morph target from
 * folded bud leaf (0) to arched mature leaflet (1).
 */
export function createLeafletGeometry(segU = 10, segV = 14): THREE.BufferGeometry {
  const buildPositions = (openFactor: number): Float32Array => {
    const vertCount = (segU + 1) * (segV + 1);
    const positions = new Float32Array(vertCount * 3);
    let ptr = 0;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = base petiolule, 1 = pointed tip

      // Classic ovate-acuminate rose leaflet outline
      const profile = Math.sin(Math.pow(v, 0.76) * Math.PI);
      const serration =
        v > 0.12 && v < 0.94
          ? 1 + 0.075 * Math.sin(v * Math.PI * 15) * Math.sin(v * Math.PI)
          : 1;
      const halfWidth = 0.27 * profile * serration * (0.45 + 0.55 * openFactor);

      // Gentle graceful downward arch along the leaflet length
      const archY =
        openFactor * (0.045 * Math.sin(v * Math.PI) - 0.13 * v * v) +
        (1 - openFactor) * (0.06 * v);

      const lengthZ = v * (0.72 + 0.28 * openFactor);

      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 2 - 1; // -1 .. +1
        const absU = Math.abs(u);

        // Folded bud leaf closes upward like a narrow V; mature leaf opens gently
        const vFoldAngle = (1 - openFactor) * 1.15 + openFactor * 0.18;
        const x = u * halfWidth * Math.cos(vFoldAngle);
        const foldLift = absU * halfWidth * Math.sin(vFoldAngle);

        // Subtle longitudinal vein pillowing
        const veinWave =
          openFactor * 0.008 * Math.sin(v * Math.PI * 8) * Math.sin(absU * Math.PI);

        positions[ptr++] = x;
        positions[ptr++] = archY + foldLift + veinWave;
        positions[ptr++] = lengthZ;
      }
    }
    return positions;
  };

  const foldedPos = buildPositions(0);
  const openPos = buildPositions(1);

  const vertCount = (segU + 1) * (segV + 1);
  const uvs = new Float32Array(vertCount * 2);
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      uvs[uvPtr++] = iu / segU;
      uvs[uvPtr++] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(foldedPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  const openGeo = new THREE.BufferGeometry();
  openGeo.setIndex(indices);
  openGeo.setAttribute('position', new THREE.BufferAttribute(openPos, 3));
  openGeo.computeVertexNormals();

  geo.morphTargetsRelative = false;
  geo.morphAttributes.position = [new THREE.BufferAttribute(openPos, 3)];
  geo.morphAttributes.normal = [
    openGeo.getAttribute('normal').clone() as THREE.BufferAttribute,
  ];
  openGeo.dispose();
  geo.computeBoundingSphere();

  return geo;
}

/**
 * Builds a pointed green rose calyx sepal extending along +Y (origin at receptacle rim).
 * Base pose (0): curved tightly inward (-Z) cupping the closed rosebud.
 * Morph target (1): gracefully peeled back and curled outward (+Z, -Y) beneath the bloom.
 */
export function createSepalGeometry(segU = 6, segV = 12): THREE.BufferGeometry {
  const buildPositions = (peel: number): Float32Array => {
    const vertCount = (segU + 1) * (segV + 1);
    const positions = new Float32Array(vertCount * 3);
    let ptr = 0;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = calyx base, 1 = slender tip

      // Broad at base, tapering into an elegant pointed lanceolate tip
      const halfWidth =
        0.135 * Math.pow(1 - v, 0.85) * (0.7 + 0.3 * Math.sin(v * Math.PI)) +
        0.016 * Math.sin(v * Math.PI * 5) * Math.max(0, v - 0.35) * (1 - v);

      // In bud (peel=0): curves inward (-Z) tightly over the teardrop bud
      // Peeled (peel=1): curls gracefully outward (+Z) and back downward (-Y) with consistent length
      const budY = v * 0.72;
      const budZ = 0.12 * Math.sin(v * Math.PI * 0.85) - 0.21 * v * v;

      const curlAngle = v * 1.95;
      const peelY = 0.34 * Math.sin(curlAngle) - 0.08 * v * v;
      const peelZ = 0.06 + 0.34 * (1 - Math.cos(curlAngle)) + 0.1 * v;

      const y = budY * (1 - peel) + peelY * peel;
      const z = budZ * (1 - peel) + peelZ * peel;

      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 2 - 1;
        const cup = (1 - u * u) * 0.032 * (1 - v * 0.7) * (1 - 2 * peel);
        positions[ptr++] = u * halfWidth;
        positions[ptr++] = y;
        positions[ptr++] = z + cup;
      }
    }
    return positions;
  };

  const closedPos = buildPositions(0);
  const peeledPos = buildPositions(1);

  const vertCount = (segU + 1) * (segV + 1);
  const uvs = new Float32Array(vertCount * 2);
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      uvs[uvPtr++] = iu / segU;
      uvs[uvPtr++] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(closedPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  const peeledGeo = new THREE.BufferGeometry();
  peeledGeo.setIndex(indices);
  peeledGeo.setAttribute('position', new THREE.BufferAttribute(peeledPos, 3));
  peeledGeo.computeVertexNormals();

  geo.morphTargetsRelative = false;
  geo.morphAttributes.position = [new THREE.BufferAttribute(peeledPos, 3)];
  geo.morphAttributes.normal = [
    peeledGeo.getAttribute('normal').clone() as THREE.BufferAttribute,
  ];
  peeledGeo.dispose();
  geo.computeBoundingSphere();

  return geo;
}

/**
 * Tender rounded seedling cotyledon leaf extending along +Z.
 */
export function createCotyledonGeometry(): THREE.BufferGeometry {
  const segU = 8;
  const segV = 10;
  const vertCount = (segU + 1) * (segV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  let pPtr = 0;
  let uPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Soft organic oval sprout leaf with rounded tip
    const halfWidth = 0.088 * Math.sin(Math.pow(v, 0.78) * Math.PI);
    const zBase = v * 0.22;
    const archY = 0.022 * Math.sin(v * Math.PI) - 0.024 * v * v;
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const tipRoundZ = zBase - 0.02 * u * u * v;
      positions[pPtr++] = u * halfWidth;
      positions[pPtr++] = archY + u * u * 0.01;
      positions[pPtr++] = tipRoundZ;
      uvs[uPtr++] = iu / segU;
      uvs[uPtr++] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wide-based, gently downward-hooked botanical rose thorn extending along +Z.
 */
export function createThornGeometry(): THREE.BufferGeometry {
  const rings = 6;
  const sides = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    // Vertically elongated base tapering sharply to a hooked point
    const rx = 0.22 * Math.pow(1 - t, 1.15);
    const ry = 0.48 * Math.pow(1 - t, 1.35);
    const z = t * 1.0;
    const hookY = -0.38 * t * t; // authentic downward rose prickle hook

    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      positions.push(Math.cos(ang) * rx, Math.sin(ang) * ry + hookY, z);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sides; s++) {
      const next = (s + 1) % sides;
      const a = r * sides + s;
      const b = r * sides + next;
      const c = (r + 1) * sides + s;
      const d = (r + 1) * sides + next;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

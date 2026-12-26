import * as THREE from 'three';
import { FISH_SPECIES_MAP } from '../../data/fish';
import type { FishSpeciesId } from '../../types/game';
import { getFishBodyTexture } from '../../utils/textures';

export interface FishRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  tailPivot: THREE.Group;
  dorsalFin: THREE.Mesh;
  pectoralLeft: THREE.Mesh;
  pectoralRight: THREE.Mesh;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
  };
}

/**
 * Helper to create a sculpted extruded fin shape oriented in the YZ plane
 * (facing right/+Z when the fish swims forward along +Z).
 */
function makeFinGeometry(points: Array<[number, number]>, thickness = 0.012): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: thickness * 0.35,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness / 2);
  // Rotate so shape X runs along -Z (backwards) and shape Y runs along +Y (upwards)
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a distinctive, multi-part procedural 3D fish model oriented with nose pointing +Z.
 * Every species has a bespoke body profile, dorsal fin, articulated caudal tail,
 * fluttering pectoral fins, anal/ventral fins, glossy layered eyes, and unique skin markings.
 */
export function buildFishRig(speciesId: FishSpeciesId, hueShift = 0): FishRig {
  const s = FISH_SPECIES_MAP[speciesId];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Per-species body silhouette proportions
  let bodyLen = 0.44;
  let bodyHeight = 0.22;
  let bodyWidth = 0.14;
  let tailLength = 0.2;
  let tailSpread = 0.22;
  let dorsalHeight = 0.11;

  switch (speciesId) {
    case 'guppy':
      bodyLen = 0.34; bodyHeight = 0.12; bodyWidth = 0.09;
      tailLength = 0.24; tailSpread = 0.24; dorsalHeight = 0.09;
      break;
    case 'neon_tetra':
      bodyLen = 0.34; bodyHeight = 0.11; bodyWidth = 0.075;
      tailLength = 0.12; tailSpread = 0.13; dorsalHeight = 0.07;
      break;
    case 'goldfish':
      bodyLen = 0.42; bodyHeight = 0.26; bodyWidth = 0.21;
      tailLength = 0.24; tailSpread = 0.26; dorsalHeight = 0.13;
      break;
    case 'betta':
      bodyLen = 0.38; bodyHeight = 0.15; bodyWidth = 0.1;
      tailLength = 0.34; tailSpread = 0.36; dorsalHeight = 0.2;
      break;
    case 'corydoras':
      bodyLen = 0.38; bodyHeight = 0.16; bodyWidth = 0.15;
      tailLength = 0.13; tailSpread = 0.14; dorsalHeight = 0.1;
      break;
    case 'harlequin_rasbora':
      bodyLen = 0.33; bodyHeight = 0.145; bodyWidth = 0.075;
      tailLength = 0.13; tailSpread = 0.15; dorsalHeight = 0.085;
      break;
    case 'dwarf_gourami':
      bodyLen = 0.4; bodyHeight = 0.22; bodyWidth = 0.11;
      tailLength = 0.14; tailSpread = 0.17; dorsalHeight = 0.12;
      break;
    case 'angelfish':
      bodyLen = 0.36; bodyHeight = 0.4; bodyWidth = 0.085;
      tailLength = 0.19; tailSpread = 0.22; dorsalHeight = 0.34;
      break;
    case 'cardinal_tetra':
      bodyLen = 0.36; bodyHeight = 0.115; bodyWidth = 0.075;
      tailLength = 0.13; tailSpread = 0.14; dorsalHeight = 0.075;
      break;
    case 'pearl_danio':
      bodyLen = 0.36; bodyHeight = 0.11; bodyWidth = 0.07;
      tailLength = 0.15; tailSpread = 0.15; dorsalHeight = 0.08;
      break;
    case 'black_moor':
      bodyLen = 0.4; bodyHeight = 0.27; bodyWidth = 0.23;
      tailLength = 0.28; tailSpread = 0.3; dorsalHeight = 0.15;
      break;
    case 'kuhli_loach':
      bodyLen = 0.64; bodyHeight = 0.075; bodyWidth = 0.07;
      tailLength = 0.12; tailSpread = 0.08; dorsalHeight = 0.038;
      break;
    case 'blue_ram':
      bodyLen = 0.38; bodyHeight = 0.21; bodyWidth = 0.1;
      tailLength = 0.15; tailSpread = 0.18; dorsalHeight = 0.15;
      break;
    case 'discus':
      bodyLen = 0.44; bodyHeight = 0.44; bodyWidth = 0.1;
      tailLength = 0.14; tailSpread = 0.22; dorsalHeight = 0.15;
      break;
  }

  // Sculpted streamlined fish body via LatheGeometry rotated along +Z
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.015, -bodyLen * 0.5),
    new THREE.Vector2(0.08, -bodyLen * 0.36),
    new THREE.Vector2(0.18, -bodyLen * 0.14),
    new THREE.Vector2(0.24, bodyLen * 0.05),
    new THREE.Vector2(0.22, bodyLen * 0.22),
    new THREE.Vector2(0.15, bodyLen * 0.38),
    new THREE.Vector2(0.05, bodyLen * 0.48),
    new THREE.Vector2(0.008, bodyLen * 0.52),
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePts, 18);
  // Orient nose to +Z, flatten laterally (X) and shape height (Y)
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(bodyWidth / 0.44, bodyHeight / 0.44, 1);

  // Remap UVs cleanly so side-view markings wrap smoothly left & right
  const posAttr = bodyGeo.attributes.position;
  const uvAttr = bodyGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const u = (pz + bodyLen * 0.5) / bodyLen; // 0=tail, 1=nose
    const v = 0.5 + py / Math.max(0.001, bodyHeight * 1.12);
    uvAttr.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
  }
  uvAttr.needsUpdate = true;
  bodyGeo.computeVertexNormals();
  geometries.push(bodyGeo);

  const bodyTint = new THREE.Color('#ffffff').offsetHSL(hueShift, 0, 0);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: getFishBodyTexture(speciesId),
    color: bodyTint,
    roughness: 0.28,
    metalness: speciesId === 'neon_tetra' || speciesId === 'angelfish' ? 0.22 : 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  materials.push(bodyMat);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyPivot.add(bodyMesh);

  // Shared translucent delicate fin material
  const finColor = new THREE.Color(s.finColor).offsetHSL(hueShift, 0, 0);
  const finMat = new THREE.MeshPhysicalMaterial({
    color: finColor,
    roughness: 0.42,
    metalness: 0.04,
    transparent: true,
    opacity: speciesId === 'betta' || speciesId === 'goldfish' || speciesId === 'guppy' ? 0.78 : 0.68,
    side: THREE.DoubleSide,
  });
  materials.push(finMat);

  // Caudal (tail) fin pivoted at tail base
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -bodyLen * 0.46);
  bodyPivot.add(tailPivot);

  let tailShape: Array<[number, number]>;
  if (speciesId === 'betta') {
    tailShape = [
      [0, 0.02],
      [tailLength * 0.55, tailSpread * 0.58],
      [tailLength * 0.96, tailSpread * 0.36],
      [tailLength * 1.05, 0],
      [tailLength * 0.95, -tailSpread * 0.38],
      [tailLength * 0.52, -tailSpread * 0.58],
      [0, -0.02],
    ];
  } else if (speciesId === 'guppy') {
    tailShape = [
      [0, 0.015],
      [tailLength * 0.62, tailSpread * 0.48],
      [tailLength, tailSpread * 0.55],
      [tailLength * 1.04, 0],
      [tailLength, -tailSpread * 0.55],
      [tailLength * 0.62, -tailSpread * 0.48],
      [0, -0.015],
    ];
  } else if (speciesId === 'goldfish' || speciesId === 'black_moor' || speciesId === 'angelfish') {
    tailShape = [
      [0, 0.02],
      [tailLength * 0.65, tailSpread * 0.42],
      [tailLength, tailSpread * 0.56],
      [tailLength * 0.64, 0.0],
      [tailLength, -tailSpread * 0.56],
      [tailLength * 0.65, -tailSpread * 0.42],
      [0, -0.02],
    ];
  } else if (speciesId === 'discus') {
    tailShape = [
      [0, 0.02],
      [tailLength * 0.62, tailSpread * 0.52],
      [tailLength, tailSpread * 0.44],
      [tailLength * 1.05, 0],
      [tailLength, -tailSpread * 0.44],
      [tailLength * 0.62, -tailSpread * 0.52],
      [0, -0.02],
    ];
  } else {
    // Classic forked freshwater tail
    tailShape = [
      [0, 0.015],
      [tailLength, tailSpread * 0.5],
      [tailLength * 0.58, 0],
      [tailLength, -tailSpread * 0.5],
      [0, -0.015],
    ];
  }
  const tailGeo = makeFinGeometry(tailShape, 0.008);
  geometries.push(tailGeo);
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  tailPivot.add(tailMesh);

  // Goldfish & Black Moor fancy double-veil secondary tail lobe
  if (speciesId === 'goldfish' || speciesId === 'black_moor') {
    const tailL = tailMesh.clone();
    tailL.rotation.y = 0.26;
    tailPivot.add(tailL);
    tailMesh.rotation.y = -0.26;
  }

  // Dorsal fin
  let dorsalPts: Array<[number, number]>;
  if (speciesId === 'angelfish') {
    dorsalPts = [
      [-bodyLen * 0.14, 0],
      [bodyLen * 0.18, dorsalHeight * 0.72],
      [bodyLen * 0.48, dorsalHeight * 1.05],
      [bodyLen * 0.26, dorsalHeight * 0.2],
      [bodyLen * 0.22, 0],
    ];
  } else if (speciesId === 'betta' || speciesId === 'discus') {
    dorsalPts = [
      [-bodyLen * 0.22, 0],
      [-bodyLen * 0.05, dorsalHeight * 0.85],
      [bodyLen * 0.22, dorsalHeight],
      [bodyLen * 0.36, dorsalHeight * 0.5],
      [bodyLen * 0.26, 0],
    ];
  } else if (speciesId === 'blue_ram') {
    dorsalPts = [
      [-bodyLen * 0.18, 0],
      [-bodyLen * 0.12, dorsalHeight * 1.1],
      [bodyLen * 0.04, dorsalHeight * 0.88],
      [bodyLen * 0.28, dorsalHeight * 0.96],
      [bodyLen * 0.26, 0],
    ];
  } else if (speciesId === 'kuhli_loach') {
    dorsalPts = [
      [bodyLen * 0.08, 0],
      [bodyLen * 0.22, dorsalHeight * 1.15],
      [bodyLen * 0.36, dorsalHeight * 0.9],
      [bodyLen * 0.38, 0],
    ];
  } else {
    dorsalPts = [
      [-bodyLen * 0.12, 0],
      [bodyLen * 0.08, dorsalHeight],
      [bodyLen * 0.26, dorsalHeight * 0.65],
      [bodyLen * 0.22, 0],
    ];
  }
  const dorsalGeo = makeFinGeometry(dorsalPts, 0.008);
  geometries.push(dorsalGeo);
  const dorsalFin = new THREE.Mesh(dorsalGeo, finMat);
  dorsalFin.position.set(0, bodyHeight * 0.41, 0);
  bodyPivot.add(dorsalFin);

  // Anal / Ventral fin
  const analScale = speciesId === 'angelfish' ? 1.0 : speciesId === 'betta' ? 0.95 : 0.45;
  const analPts: Array<[number, number]> = speciesId === 'angelfish'
    ? [
        [-bodyLen * 0.1, 0],
        [bodyLen * 0.18, -dorsalHeight * 0.7],
        [bodyLen * 0.46, -dorsalHeight * 1.02],
        [bodyLen * 0.24, -dorsalHeight * 0.18],
        [bodyLen * 0.2, 0],
      ]
    : [
        [-bodyLen * 0.02, 0],
        [bodyLen * 0.24, -dorsalHeight * 0.78 * analScale],
        [bodyLen * 0.34, -dorsalHeight * 0.55 * analScale],
        [bodyLen * 0.26, 0],
      ];
  const analGeo = makeFinGeometry(analPts, 0.007);
  geometries.push(analGeo);
  const analFin = new THREE.Mesh(analGeo, finMat);
  analFin.position.set(0, -bodyHeight * 0.41, -bodyLen * 0.05);
  bodyPivot.add(analFin);

  // Pectoral fins (animated fluttering pair)
  const pecGeo = makeFinGeometry(
    [
      [0, 0],
      [0.11, 0.035],
      [0.13, -0.028],
      [0.04, -0.04],
    ],
    0.005
  );
  geometries.push(pecGeo);
  const pectoralLeft = new THREE.Mesh(pecGeo, finMat);
  pectoralLeft.position.set(bodyWidth * 0.42, -bodyHeight * 0.12, bodyLen * 0.16);
  pectoralLeft.rotation.y = 0.55;
  pectoralLeft.rotation.z = -0.2;
  bodyPivot.add(pectoralLeft);

  const pectoralRight = new THREE.Mesh(pecGeo, finMat);
  pectoralRight.position.set(-bodyWidth * 0.42, -bodyHeight * 0.12, bodyLen * 0.16);
  pectoralRight.rotation.y = -0.55;
  pectoralRight.rotation.z = 0.2;
  bodyPivot.add(pectoralRight);

  // Species signature accents!
  if (speciesId === 'corydoras' || speciesId === 'kuhli_loach') {
    // Cute twin whisker barbels near snout
    const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.002, speciesId === 'kuhli_loach' ? 0.065 : 0.075, 5);
    whiskerGeo.rotateX(Math.PI * 0.35);
    const whiskerMat = new THREE.MeshStandardMaterial({
      color: speciesId === 'kuhli_loach' ? '#c9865b' : '#564c3d',
      roughness: 0.7,
    });
    geometries.push(whiskerGeo);
    materials.push(whiskerMat);
    const wL = new THREE.Mesh(whiskerGeo, whiskerMat);
    wL.position.set(0.022, -bodyHeight * 0.24, bodyLen * 0.46);
    wL.rotation.z = -0.4;
    const wR = new THREE.Mesh(whiskerGeo, whiskerMat);
    wR.position.set(-0.022, -bodyHeight * 0.24, bodyLen * 0.46);
    wR.rotation.z = 0.4;
    bodyPivot.add(wL, wR);
  }

  if (speciesId === 'dwarf_gourami') {
    // Delicate trailing ventral feelers
    const feelerGeo = new THREE.CylinderGeometry(0.004, 0.0015, 0.22, 4);
    feelerGeo.rotateX(Math.PI * 0.42);
    const feelerMat = new THREE.MeshStandardMaterial({ color: '#e5a37e', roughness: 0.5 });
    geometries.push(feelerGeo);
    materials.push(feelerMat);
    const fL = new THREE.Mesh(feelerGeo, feelerMat);
    fL.position.set(0.022, -bodyHeight * 0.45, bodyLen * 0.06);
    const fR = new THREE.Mesh(feelerGeo, feelerMat);
    fR.position.set(-0.022, -bodyHeight * 0.45, bodyLen * 0.06);
    bodyPivot.add(fL, fR);
  }

  // Glossy layered eyes (sclera + dark pupil; bulging telescope domes for Black Moor)
  const eyeRadius =
    speciesId === 'black_moor'
      ? Math.max(0.044, bodyHeight * 0.21)
      : Math.max(0.016, bodyHeight * 0.14);
  const eyeGeo = new THREE.SphereGeometry(eyeRadius, 10, 10);
  const pupilGeo = new THREE.SphereGeometry(eyeRadius * 0.62, 8, 8);
  const scleraMat = new THREE.MeshStandardMaterial({
    color: speciesId === 'black_moor' ? '#d9a44a' : '#f2f0e6',
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#111618',
    roughness: 0.08,
    metalness: 0.15,
  });
  geometries.push(eyeGeo, pupilGeo);
  materials.push(scleraMat, pupilMat);

  const eyeY = speciesId === 'corydoras' ? bodyHeight * 0.16 : bodyHeight * 0.1;
  const eyeZ = speciesId === 'kuhli_loach' ? bodyLen * 0.41 : bodyLen * 0.32;
  const eyeX = speciesId === 'black_moor' ? bodyWidth * 0.46 : bodyWidth * 0.34;

  const eyeL = new THREE.Group();
  eyeL.position.set(eyeX, eyeY, eyeZ);
  eyeL.add(new THREE.Mesh(eyeGeo, scleraMat));
  const pL = new THREE.Mesh(pupilGeo, pupilMat);
  pL.position.set(eyeRadius * 0.5, 0, eyeRadius * 0.18);
  eyeL.add(pL);

  const eyeR = new THREE.Group();
  eyeR.position.set(-eyeX, eyeY, eyeZ);
  eyeR.add(new THREE.Mesh(eyeGeo, scleraMat));
  const pR = new THREE.Mesh(pupilGeo, pupilMat);
  pR.position.set(-eyeRadius * 0.5, 0, eyeRadius * 0.18);
  eyeR.add(pR);

  bodyPivot.add(eyeL, eyeR);

  // Invisible generous click/tap proxy so small swimming fish are easy to inspect on mobile
  const hitGeo = new THREE.SphereGeometry(Math.max(bodyLen, bodyHeight) * 0.65, 6, 6);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  geometries.push(hitGeo);
  materials.push(hitMat);
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = 'fish_hit_proxy';
  root.add(hitMesh);

  root.scale.setScalar(s.baseScale);

  return {
    root,
    bodyPivot,
    tailPivot,
    dorsalFin,
    pectoralLeft,
    pectoralRight,
    disposables: { geometries, materials },
  };
}

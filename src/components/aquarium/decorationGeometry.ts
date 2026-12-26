import * as THREE from 'three';
import type { DecorationTypeId } from '../../types/game';
import { getBarkTexture, getRockTexture } from '../../utils/textures';

export interface DecorationBuild {
  group: THREE.Group;
  swayTargets: THREE.Object3D[];
  glowMaterials: THREE.MeshStandardMaterial[];
  pointLights: Array<{ light: THREE.PointLight; baseIntensity: number }>;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
  };
}

function makeCurvedLeaf(
  width: number,
  length: number,
  arch: number,
  twist = 0
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 3, 7);
  geo.translate(0, length / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length; // 0=stem, 1=tip
    // Taper to pointed natural leaf silhouette
    const taper = Math.sin(t * Math.PI * 0.92 + 0.08) * (1 - t * 0.25);
    const nx = x * Math.max(0.12, taper);
    const zCurve = Math.pow(t, 1.8) * arch + Math.sin(x * 8) * 0.015;
    const tx = nx * Math.cos(twist * t) - zCurve * Math.sin(twist * t);
    const tz = nx * Math.sin(twist * t) + zCurve * Math.cos(twist * t);
    pos.setXYZ(i, tx, y * (1 - t * 0.08), tz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds composite procedural 3D decorations with bottom-center pivot (y = 0)
 * so every item rests flush on the tank's sculpted sand substrate.
 */
export function buildDecoration(typeId: DecorationTypeId): DecorationBuild {
  const group = new THREE.Group();
  const swayTargets: THREE.Object3D[] = [];
  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  const pointLights: Array<{ light: THREE.PointLight; baseIntensity: number }> = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  switch (typeId) {
    case 'amazon_sword': {
      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#3f7c49',
          roughness: 0.52,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      );
      const innerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#559654',
          roughness: 0.48,
          side: THREE.DoubleSide,
        })
      );
      const leafGeo = track(makeCurvedLeaf(0.28, 1.25, 0.45));
      for (let i = 0; i < 11; i++) {
        const pivot = new THREE.Group();
        const angle = (i / 11) * Math.PI * 2 + (i % 2) * 0.2;
        const inner = i % 3 === 0;
        const mesh = new THREE.Mesh(leafGeo, inner ? innerMat : leafMat);
        mesh.scale.set(inner ? 0.85 : 1.0, inner ? 1.18 : 0.82 + (i % 4) * 0.12, 1);
        mesh.rotation.x = inner ? 0.18 : 0.42 + (i % 2) * 0.16;
        mesh.castShadow = true;
        pivot.rotation.y = angle;
        pivot.add(mesh);
        group.add(pivot);
        swayTargets.push(mesh);
      }
      // Small root base collar
      const baseGeo = track(new THREE.SphereGeometry(0.16, 10, 8));
      baseGeo.scale(1.1, 0.55, 1.1);
      const baseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3e2b', roughness: 0.9 }));
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.03;
      group.add(base);
      break;
    }

    case 'vallisneria': {
      const bladeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#528f52',
          roughness: 0.55,
          side: THREE.DoubleSide,
        })
      );
      const bladeAltMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#67a65c',
          roughness: 0.52,
          side: THREE.DoubleSide,
        })
      );
      const bladeGeo = track(makeCurvedLeaf(0.095, 2.05, 0.34, 0.7));
      for (let i = 0; i < 14; i++) {
        const mesh = new THREE.Mesh(bladeGeo, i % 2 === 0 ? bladeMat : bladeAltMat);
        const angle = (i / 14) * Math.PI * 2;
        const r = 0.06 + (i % 3) * 0.1;
        mesh.position.set(Math.cos(angle) * r, -0.02, Math.sin(angle) * r);
        mesh.rotation.y = angle * 1.4;
        mesh.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.08;
        const hScale = 0.75 + (i % 5) * 0.1;
        mesh.scale.set(1, hScale, 1);
        group.add(mesh);
        swayTargets.push(mesh);
      }
      break;
    }

    case 'anubias_cluster': {
      const stoneGeo = track(new THREE.DodecahedronGeometry(0.32, 1));
      stoneGeo.scale(1.25, 0.58, 1.0);
      const stoneMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#6e7370',
          roughness: 0.88,
        })
      );
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.y = 0.14;
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);

      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#2d613b',
          roughness: 0.35,
          side: THREE.DoubleSide,
        })
      );
      const leafGeo = track(makeCurvedLeaf(0.26, 0.44, 0.18));
      for (let i = 0; i < 8; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.24, 0);
        pivot.rotation.y = (i / 8) * Math.PI * 2;
        const mesh = new THREE.Mesh(leafGeo, leafMat);
        mesh.rotation.x = 0.55 + (i % 2) * 0.22;
        mesh.scale.setScalar(0.8 + (i % 3) * 0.15);
        pivot.add(mesh);
        group.add(pivot);
        swayTargets.push(mesh);
      }
      break;
    }

    case 'java_fern': {
      const fernMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#3c6e3b',
          roughness: 0.58,
          side: THREE.DoubleSide,
        })
      );
      const frondGeo = track(makeCurvedLeaf(0.16, 1.02, 0.32, 0.35));
      for (let i = 0; i < 10; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / 10) * Math.PI * 2;
        const mesh = new THREE.Mesh(frondGeo, fernMat);
        mesh.rotation.x = 0.26 + (i % 3) * 0.16;
        mesh.scale.set(0.95, 0.78 + (i % 3) * 0.18, 1);
        pivot.add(mesh);
        group.add(pivot);
        swayTargets.push(mesh);
      }
      const rootGeo = track(new THREE.CylinderGeometry(0.12, 0.18, 0.14, 7));
      const rootMat = trackMat(new THREE.MeshStandardMaterial({ color: '#473626', roughness: 0.92 }));
      const root = new THREE.Mesh(rootGeo, rootMat);
      root.position.y = 0.05;
      group.add(root);
      break;
    }

    case 'red_ludwigia': {
      const stemMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#7d4132', roughness: 0.75 })
      );
      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#a8443b',
          roughness: 0.48,
          side: THREE.DoubleSide,
        })
      );
      const topLeafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#cf644c',
          roughness: 0.45,
          side: THREE.DoubleSide,
        })
      );
      const leafGeo = track(makeCurvedLeaf(0.16, 0.32, 0.12));

      for (let s = 0; s < 4; s++) {
        const stemGroup = new THREE.Group();
        const a = (s / 4) * Math.PI * 2 + 0.3;
        stemGroup.position.set(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13);
        const h = 1.15 + (s % 2) * 0.38;
        const stemGeo = track(new THREE.CylinderGeometry(0.015, 0.024, h, 6));
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = h / 2;
        stemGroup.add(stem);

        for (let row = 0; row < 5; row++) {
          const ly = 0.24 + row * (h * 0.16);
          for (let side = 0; side < 2; side++) {
            const lf = new THREE.Mesh(leafGeo, row >= 3 ? topLeafMat : leafMat);
            lf.position.y = ly;
            lf.rotation.y = side * Math.PI + row * 1.1;
            lf.rotation.x = 0.95;
            lf.scale.setScalar(0.85 + (row === 4 ? -0.15 : 0.1));
            stemGroup.add(lf);
          }
        }
        group.add(stemGroup);
        swayTargets.push(stemGroup);
      }
      break;
    }

    case 'river_boulder': {
      const rockMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#888c85',
          roughness: 0.85,
        })
      );
      const mossMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#4e7544',
          roughness: 0.95,
        })
      );

      const mainGeo = track(new THREE.DodecahedronGeometry(0.52, 2));
      mainGeo.scale(1.22, 0.72, 0.95);
      const main = new THREE.Mesh(mainGeo, rockMat);
      main.position.y = 0.28;
      main.castShadow = true;
      main.receiveShadow = true;
      group.add(main);

      const subGeo = track(new THREE.DodecahedronGeometry(0.28, 1));
      subGeo.scale(1.15, 0.65, 1.0);
      const sub = new THREE.Mesh(subGeo, rockMat);
      sub.position.set(0.38, 0.14, 0.22);
      sub.castShadow = true;
      sub.receiveShadow = true;
      group.add(sub);

      const mossGeo = track(new THREE.SphereGeometry(0.26, 10, 8));
      mossGeo.scale(1.35, 0.35, 1.0);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(-0.08, 0.56, 0.04);
      group.add(moss);
      break;
    }

    case 'seiryu_spire': {
      const spireMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#6e767b',
          roughness: 0.78,
          flatShading: true,
        })
      );
      const accentMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#5a6369',
          roughness: 0.82,
          flatShading: true,
        })
      );

      const peakGeo = track(new THREE.ConeGeometry(0.46, 1.48, 6));
      const peak = new THREE.Mesh(peakGeo, spireMat);
      peak.position.set(0, 0.62, 0);
      peak.rotation.z = -0.14;
      peak.scale.set(1.05, 1, 0.78);
      peak.castShadow = true;
      peak.receiveShadow = true;
      group.add(peak);

      const sideGeo = track(new THREE.ConeGeometry(0.32, 0.92, 6));
      const side = new THREE.Mesh(sideGeo, accentMat);
      side.position.set(0.3, 0.36, 0.14);
      side.rotation.z = 0.22;
      side.castShadow = true;
      side.receiveShadow = true;
      group.add(side);

      const footGeo = track(new THREE.DodecahedronGeometry(0.26, 0));
      footGeo.scale(1.2, 0.6, 1.0);
      const foot = new THREE.Mesh(footGeo, accentMat);
      foot.position.set(-0.28, 0.12, 0.18);
      group.add(foot);
      break;
    }

    case 'amber_pebbles': {
      const colors = ['#b38b63', '#8c7d6b', '#c7a47b', '#6d695e', '#a47e5c'];
      const baseGeo = track(new THREE.SphereGeometry(0.14, 12, 10));
      colors.forEach((col, i) => {
        const mat = trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.58 }));
        const m = new THREE.Mesh(baseGeo, mat);
        const a = (i / colors.length) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.22;
        const sx = 1.1 + (i % 3) * 0.22;
        const sy = 0.45 + (i % 2) * 0.16;
        m.scale.set(sx, sy, 0.92);
        m.position.set(Math.cos(a) * r, sy * 0.08, Math.sin(a) * r);
        m.rotation.y = a;
        m.receiveShadow = true;
        group.add(m);
      });
      break;
    }

    case 'moss_ball': {
      const mossMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#3f7841',
          roughness: 0.98,
          metalness: 0,
        })
      );
      const geo = track(new THREE.SphereGeometry(0.21, 18, 14));
      geo.scale(1.06, 0.92, 1.0);
      const ball = new THREE.Mesh(geo, mossMat);
      ball.position.y = 0.16;
      ball.castShadow = true;
      ball.receiveShadow = true;
      group.add(ball);

      // Tiny companion marimo
      const mini = new THREE.Mesh(geo, mossMat);
      mini.scale.setScalar(0.58);
      mini.position.set(0.24, 0.09, 0.12);
      mini.receiveShadow = true;
      group.add(mini);
      break;
    }

    case 'spider_driftwood': {
      const woodMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getBarkTexture(),
          color: '#8f6948',
          roughness: 0.86,
        })
      );
      const branches = [
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.75, 0.04, 0.18),
          new THREE.Vector3(-0.22, 0.42, 0.04),
          new THREE.Vector3(0.28, 0.86, -0.14),
          new THREE.Vector3(0.72, 1.24, -0.04),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.22, 0.4, 0.04),
          new THREE.Vector3(0.18, 0.25, 0.32),
          new THREE.Vector3(0.58, 0.05, 0.44),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.08, 0.65, -0.06),
          new THREE.Vector3(-0.35, 0.96, -0.26),
          new THREE.Vector3(-0.66, 1.12, -0.12),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.24, 0.82, -0.12),
          new THREE.Vector3(0.68, 0.56, -0.35),
          new THREE.Vector3(0.88, 0.18, -0.28),
        ]),
      ];
      const radii = [0.095, 0.062, 0.045, 0.048];
      branches.forEach((curve, idx) => {
        const g = track(new THREE.TubeGeometry(curve, 16, radii[idx], 8, false));
        const mesh = new THREE.Mesh(g, woodMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      });

      // Tiny moss tuft nestled on main fork
      const mossGeo = track(new THREE.SphereGeometry(0.15, 10, 8));
      mossGeo.scale(1.4, 0.45, 1.0);
      const mossMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4c7a42', roughness: 0.95 }));
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(0.02, 0.68, -0.03);
      group.add(moss);
      break;
    }

    case 'arch_cave': {
      const rockMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#767a73',
          roughness: 0.88,
        })
      );
      const mossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#49733f', roughness: 0.96 })
      );
      // Hollow arched bridge using TorusGeometry half-arc
      const archGeo = track(new THREE.TorusGeometry(0.56, 0.24, 10, 18, Math.PI));
      archGeo.scale(1.12, 1.02, 1.65);
      const arch = new THREE.Mesh(archGeo, rockMat);
      arch.position.y = 0.1;
      arch.castShadow = true;
      arch.receiveShadow = true;
      group.add(arch);

      // Anchor plinth stones at feet
      const footGeo = track(new THREE.DodecahedronGeometry(0.28, 1));
      const fL = new THREE.Mesh(footGeo, rockMat);
      fL.position.set(-0.62, 0.14, 0);
      const fR = new THREE.Mesh(footGeo, rockMat);
      fR.position.set(0.62, 0.14, 0);
      group.add(fL, fR);

      // Soft moss crown
      const mossGeo = track(new THREE.SphereGeometry(0.32, 10, 8));
      mossGeo.scale(1.5, 0.3, 1.2);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(0, 0.92, 0.04);
      group.add(moss);
      break;
    }

    case 'slate_shelter': {
      const slateMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#525759',
          roughness: 0.82,
        })
      );
      const slabGeo = track(new THREE.BoxGeometry(1.18, 0.12, 0.72));
      const pillarGeo = track(new THREE.BoxGeometry(0.24, 0.42, 0.62));

      const leftPillar = new THREE.Mesh(pillarGeo, slateMat);
      leftPillar.position.set(-0.42, 0.18, 0);
      leftPillar.rotation.z = 0.08;
      leftPillar.castShadow = true;
      leftPillar.receiveShadow = true;

      const rightPillar = new THREE.Mesh(pillarGeo, slateMat);
      rightPillar.position.set(0.42, 0.18, -0.02);
      rightPillar.rotation.z = -0.08;
      rightPillar.castShadow = true;
      rightPillar.receiveShadow = true;

      const roof = new THREE.Mesh(slabGeo, slateMat);
      roof.position.set(0, 0.44, 0);
      roof.rotation.z = -0.06;
      roof.castShadow = true;
      roof.receiveShadow = true;

      const topSlate = new THREE.Mesh(slabGeo, slateMat);
      topSlate.scale.set(0.68, 0.85, 0.8);
      topSlate.position.set(-0.14, 0.56, -0.04);
      topSlate.rotation.y = 0.14;
      topSlate.castShadow = true;
      group.add(leftPillar, rightPillar, roof, topSlate);
      break;
    }

    case 'bonsai_driftwood': {
      const woodMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getBarkTexture(),
          color: '#7c593c',
          roughness: 0.88,
        })
      );
      const mossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#457a44', roughness: 0.96 })
      );
      const mossLightMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#5c9450', roughness: 0.94 })
      );

      // Twisting main trunk + root buttresses + canopy limbs
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.32, 0.02, 0.08),
        new THREE.Vector3(-0.12, 0.36, 0.0),
        new THREE.Vector3(0.08, 0.72, -0.06),
        new THREE.Vector3(-0.04, 1.08, 0.02),
        new THREE.Vector3(0.14, 1.32, 0.0),
      ]);
      group.add(new THREE.Mesh(track(new THREE.TubeGeometry(trunkCurve, 18, 0.095, 8, false)), woodMat));

      const roots = [
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.24, 0.14, 0.05),
          new THREE.Vector3(-0.56, 0.05, 0.24),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.18, 0.16, 0.02),
          new THREE.Vector3(0.24, 0.04, 0.26),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.14, 0.16, -0.02),
          new THREE.Vector3(-0.18, 0.04, -0.38),
        ]),
      ];
      roots.forEach((c) => {
        const mesh = new THREE.Mesh(track(new THREE.TubeGeometry(c, 8, 0.048, 7, false)), woodMat);
        mesh.castShadow = true;
        group.add(mesh);
      });

      const limbs = [
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.02, 0.82, -0.04),
          new THREE.Vector3(-0.42, 0.96, 0.12),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.02, 0.95, 0.0),
          new THREE.Vector3(0.46, 1.08, -0.1),
        ]),
      ];
      limbs.forEach((c) => {
        const mesh = new THREE.Mesh(track(new THREE.TubeGeometry(c, 8, 0.042, 7, false)), woodMat);
        mesh.castShadow = true;
        group.add(mesh);
      });

      // Layered tiered moss canopies
      const padGeo = track(new THREE.SphereGeometry(0.28, 12, 10));
      const pads: Array<[number, number, number, number, number, number, boolean]> = [
        [0.14, 1.38, 0.0, 1.45, 0.42, 1.25, true],
        [-0.44, 1.04, 0.12, 1.15, 0.36, 0.98, false],
        [0.48, 1.16, -0.1, 1.2, 0.38, 1.02, true],
        [-0.1, 1.22, -0.18, 0.95, 0.34, 0.88, false],
      ];
      pads.forEach(([px, py, pz, sx, sy, sz, bright]) => {
        const p = new THREE.Mesh(padGeo, bright ? mossLightMat : mossMat);
        p.position.set(px, py, pz);
        p.scale.set(sx, sy, sz);
        p.castShadow = true;
        group.add(p);
        swayTargets.push(p);
      });
      break;
    }

    case 'sunken_amphora': {
      const clayMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: getRockTexture(),
          color: '#b87654',
          roughness: 0.88,
          side: THREE.DoubleSide,
        })
      );
      const mossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#4d7843', roughness: 0.96 })
      );
      const pts = [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.2, 0.04),
        new THREE.Vector2(0.32, 0.28),
        new THREE.Vector2(0.3, 0.56),
        new THREE.Vector2(0.15, 0.78),
        new THREE.Vector2(0.17, 0.94),
        new THREE.Vector2(0.22, 0.98),
      ];
      const jarGeo = track(new THREE.LatheGeometry(pts, 18));
      const jar = new THREE.Mesh(jarGeo, clayMat);
      jar.position.set(-0.34, 0.28, 0.04);
      jar.rotation.z = -Math.PI * 0.44;
      jar.rotation.y = 0.28;
      jar.castShadow = true;
      jar.receiveShadow = true;
      group.add(jar);

      // Decorative handle arc
      const handleGeo = track(new THREE.TorusGeometry(0.16, 0.032, 8, 12, Math.PI));
      const handle = new THREE.Mesh(handleGeo, clayMat);
      handle.position.set(0.16, 0.58, 0.06);
      handle.rotation.z = -0.35;
      group.add(handle);

      // Soft moss tuft resting on weathered shoulder
      const mossGeo = track(new THREE.SphereGeometry(0.18, 10, 8));
      mossGeo.scale(1.3, 0.34, 0.9);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(-0.08, 0.54, 0.02);
      group.add(moss);
      break;
    }

    case 'amber_spot': {
      const bronzeMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#6b5338', roughness: 0.45, metalness: 0.65 })
      );
      const lensMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffe3a8',
          emissive: '#ffbe5c',
          emissiveIntensity: 0.9,
          roughness: 0.15,
        })
      );
      glowMaterials.push(lensMat);

      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.09, 12)), bronzeMat);
      base.position.y = 0.045;
      group.add(base);

      const lampHead = new THREE.Group();
      lampHead.position.set(0, 0.16, 0);
      lampHead.rotation.x = -0.58;
      const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 12)), bronzeMat);
      body.rotation.x = Math.PI / 2;
      lampHead.add(body);
      const lens = new THREE.Mesh(track(new THREE.CircleGeometry(0.095, 14)), lensMat);
      lens.position.z = 0.112;
      lampHead.add(lens);
      group.add(lampHead);

      const pt = new THREE.PointLight('#ffcf80', 1.4, 5.2, 1.8);
      pt.position.set(0, 0.42, 0.26);
      group.add(pt);
      pointLights.push({ light: pt, baseIntensity: 1.9 });
      break;
    }

    case 'moon_glow_orb': {
      const pebbleMat = trackMat(
        new THREE.MeshStandardMaterial({ map: getRockTexture(), color: '#626b70', roughness: 0.85 })
      );
      const orbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#d4f6fc',
          emissive: '#6ad8ec',
          emissiveIntensity: 0.95,
          roughness: 0.18,
          transparent: true,
          opacity: 0.92,
        })
      );
      glowMaterials.push(orbMat);

      const cradle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.27, 0.1, 14)), pebbleMat);
      cradle.position.y = 0.05;
      group.add(cradle);

      const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 18, 14)), orbMat);
      orb.position.y = 0.23;
      group.add(orb);

      const pt = new THREE.PointLight('#8ee6f5', 1.5, 5.8, 1.8);
      pt.position.set(0, 0.45, 0);
      group.add(pt);
      pointLights.push({ light: pt, baseIntensity: 2.1 });
      break;
    }

    case 'coral_lantern': {
      const petalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#f2b8a2',
          emissive: '#e88868',
          emissiveIntensity: 0.45,
          roughness: 0.4,
          side: THREE.DoubleSide,
        })
      );
      const coreMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffe8d6',
          emissive: '#ffa882',
          emissiveIntensity: 1.0,
          roughness: 0.18,
        })
      );
      glowMaterials.push(petalMat, coreMat);

      const baseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d5c50', roughness: 0.85 }));
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 12)), baseMat);
      pad.position.y = 0.03;
      group.add(pad);

      const petalGeo = track(makeCurvedLeaf(0.19, 0.34, 0.14));
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.position.y = 0.05;
        pivot.rotation.y = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, petalMat);
        p.rotation.x = 0.72;
        pivot.add(p);
        group.add(pivot);
      }

      const core = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 14, 12)), coreMat);
      core.position.y = 0.19;
      group.add(core);

      const pt = new THREE.PointLight('#ffb59c', 1.4, 5.4, 1.8);
      pt.position.set(0, 0.38, 0);
      group.add(pt);
      pointLights.push({ light: pt, baseIntensity: 2.0 });
      break;
    }

    case 'bubble_led_bar': {
      const bodyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#2b3338', roughness: 0.5, metalness: 0.6 })
      );
      const stripMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#b8dcff',
          emissive: '#58a8ff',
          emissiveIntensity: 1.0,
          roughness: 0.12,
        })
      );
      glowMaterials.push(stripMat);

      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.08, 0.14)), bodyMat);
      housing.position.y = 0.04;
      group.add(housing);

      const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.03, 0.07)), stripMat);
      strip.position.y = 0.085;
      group.add(strip);

      const pt = new THREE.PointLight('#78b8ff', 1.6, 6.2, 1.7);
      pt.position.set(0, 0.38, 0);
      group.add(pt);
      pointLights.push({ light: pt, baseIntensity: 2.3 });
      break;
    }
  }

  return {
    group,
    swayTargets,
    glowMaterials,
    pointLights,
    disposables: { geometries, materials },
  };
}

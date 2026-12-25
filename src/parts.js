// Shared plumbing for things you can click on: a registry of named parts, each with meshes to hit,
// a point for its label to hang from, and materials that glow when it is selected.

import * as THREE from 'three';

const HIGHLIGHT = new THREE.Color('#ffb224');

// A see-through "glass" skin that is brightest at its edges, used when looking inside a body.
export function ghostMaterial(color = '#27465f') {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) },
      base: { value: 0.09 },
      rim: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float base;
      uniform float rim;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.8);
        gl_FragColor = vec4(color, base + rim * f);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
}

export const organMat = (color, glow = 0.3) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.45 });

export class PartSet {
  constructor() {
    this.parts = {};
    this.pickables = [];
    this.highlight = null;
    this.xray = false;
    this.clock = 0;
  }

  // anchor: an Object3D whose position is where the label points.
  addPart(id, meshes, anchor, mats, inside = false) {
    for (const m of meshes) {
      m.userData.part = id;
      this.pickables.push(m);
    }
    for (const m of mats) {
      if (!m.emissive) continue;
      m.userData.baseEmissive = m.emissive.clone();
      m.userData.baseIntensity = m.emissiveIntensity;
    }
    this.parts[id] = { id, meshes, anchor, mats, inside, disabled: false };
    return this.parts[id];
  }

  setHighlight(id) {
    this.highlight = id && this.parts[id] ? id : null;
  }

  updateHighlight(realDt) {
    this.clock += realDt;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 5.5);
    const insideOn = this.highlight && this.parts[this.highlight].inside;
    for (const part of Object.values(this.parts)) {
      const on = part.id === this.highlight;
      for (const m of part.mats) {
        if (!m.emissive) continue;
        const base = m.userData.baseIntensity;
        if (part.inside) {
          m.emissiveIntensity = on ? base + 0.3 + 0.35 * pulse : insideOn ? base * 0.45 : base;
        } else if (on) {
          m.emissive.copy(HIGHLIGHT);
          m.emissiveIntensity = 0.22 + 0.36 * pulse;
        } else {
          m.emissive.copy(m.userData.baseEmissive);
          m.emissiveIntensity = base;
        }
      }
    }
    return pulse;
  }
}

import * as THREE from 'three';
import {unitPlacementMatrix} from './unit-transforms.js';

// Original geometry and palette materials; preview tint/opacity are presentation.
// Cached clones share source geometry/textures and never own or dispose them.
export class PlacementPreview {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Original construction preview';
    this.materials = new WeakMap();
    this.key = null;
  }
  material(source, valid) {
    let variants = this.materials.get(source);
    if (!variants) this.materials.set(source, variants = new Map());
    if (!variants.has(valid)) {
      const material = source.clone();
      // Three's Material.copy omits custom shader hooks.
      material.onBeforeCompile = source.onBeforeCompile;
      material.customProgramCacheKey = () => source.customProgramCacheKey() + '-placement-preview-v1';
      material.color?.multiply(new THREE.Color(valid ? 0x9ce8c5 : 0xff7974));
      material.transparent = true;
      material.opacity = .55;
      material.depthWrite = false;
      variants.set(valid, material);
    }
    return variants.get(valid);
  }
  tint(object, valid) {
    object.traverse(node => {
      if (!node.isMesh) return;
      node.material = Array.isArray(node.material)
        ? node.material.map(material => this.material(material, valid))
        : this.material(node.material, valid);
      node.castShadow = false;
      node.receiveShadow = false;
    });
    return object;
  }
  update(lot, valid, {catalog, models, secondary, rotor, height}) {
    const asset = lot && ['power','water','civic'].includes(lot.category)
      ? catalog.find(asset => asset.id === lot.asset) : null;
    if (!asset || !models.has(asset.model)) {
      this.group.visible = false;
      return false;
    }
    const children = secondary.get(asset.id) ?? [];
    const turbine = 'd552c1f3-5dc95780';
    const key = `${asset.id}:${!!valid}:${!!rotor}`;
    if (this.key !== key) {
      this.key = key;
      this.group.clear();
      const building = this.tint(models.get(asset.model).clone(), valid);
      building.applyMatrix4(unitPlacementMatrix(asset));
      this.group.add(building);
      for (const child of children) {
        const definition = catalog.find(asset => asset.id === child.asset);
        const source = definition && models.get(definition.model);
        if (!source) throw Error('Missing original construction child');
        const model = this.tint(source.clone(), valid);
        model.matrix.fromArray(child.matrix);
        model.matrixAutoUpdate = false;
        model.userData.secondaryUnit = child.asset;
        this.group.add(model);
      }
      if (rotor) {
        const poses = [];
        if (asset.id === turbine) poses.push(unitPlacementMatrix(asset));
        for (const child of children)
          if (child.asset === turbine) poses.push(new THREE.Matrix4().fromArray(child.matrix));
        for (const pose of poses) {
          const mesh = new THREE.Mesh(rotor.geometry, this.material(rotor.material, valid));
          mesh.matrix.copy(pose);
          mesh.matrixAutoUpdate = false;
          mesh.userData.nativeRotorPreview = true;
          this.group.add(mesh);
        }
      }
    }
    this.group.position.set(lot.x, lot.y, height(lot.x, lot.y) + .15);
    this.group.rotation.z = lot.angle || 0;
    this.group.visible = true;
    return true;
  }
}

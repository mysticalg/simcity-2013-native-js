import { assetUrl } from "./assets.js";
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { HeightField } from "./terrain.js";
import { terrainMaterial } from "./terrain-material.js";

/** Playable-region selection using the installed template's terrain and site coordinates. */
export class RegionView {
  constructor(canvas, onSelect) {
    this.canvas = canvas;
    this.onSelect = onSelect;
    this.plots = [];
    this.labels = new Map();
    this.selected = 1026;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xaacbd8);
    this.camera = new THREE.PerspectiveCamera(42, 1, 10, 40000);
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(5200, -6800, 10500);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false;
    this.controls.enablePan = false;
    this.controls.minDistance = 5000;
    this.controls.maxDistance = 20000;
    this.controls.maxPolarAngle = Math.PI * 0.42;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener("change", () => this.render());
    this.scene.add(new THREE.HemisphereLight(0xf1f5ff, 0x696b48, 2));
    const sun = new THREE.DirectionalLight(0xfff2da, 2.5);
    sun.position.set(-3000, -4000, 8000);
    this.scene.add(sun);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    let down;
    canvas.addEventListener("pointerdown", (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6)
        return;
      down = null;
      const rect = canvas.getBoundingClientRect(),
        ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        ),
        this.camera,
      );
      const hit = ray.intersectObjects(this.plots, false)[0];
      if (hit) this.onSelect(hit.object.userData.uid);
    });
  }
  async load() {
    const base = "./assets/regions/cape-trinity/",
      manifest = await (await fetch(assetUrl(base + "region.json"))).json();
    this.manifest = manifest;
    const [height, ecology, paths] = await Promise.all([
      fetch(assetUrl(base + manifest.terrain.file)).then((r) =>
        r.arrayBuffer(),
      ),
      fetch(assetUrl(base + manifest.ecology.file)).then((r) =>
        r.arrayBuffer(),
      ),
      fetch(assetUrl(base + "0-paths.json")).then((r) => r.json()),
    ]);
    this.terrain = new HeightField(height, manifest.terrain, manifest);
    const material = await terrainMaterial(
      {
        terrain: this.terrain,
        ecology,
        manifest,
        site: { origin: [0, 0], ecology: manifest.ecology },
      },
      this.renderer,
    );
    const mesh = new THREE.Mesh(this.grid(-4096, -4096, 8192, 256), material);
    this.scene.add(mesh);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(8192, 8192),
      new THREE.MeshStandardMaterial({
        color: 0x397f98,
        roughness: 0.4,
        metalness: 0.1,
      }),
    );
    water.position.z = 0.01;
    this.scene.add(water);
    const network = new Set([0x017a430a, 0x7b7a0394, 0x6f140e38, 0xc24e2ff4]);
    for (const path of paths.curves) {
      if (!network.has(path.entryId)) continue;
      const curve = new THREE.CubicBezierCurve3(
        ...path.controls.map(
          (p) => new THREE.Vector3(p[0], p[1], p[2] - manifest.seaZ + 2),
        ),
      );
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(64)),
        new THREE.LineBasicMaterial({
          color: path.entryId === 0x017a430a ? 0x6e6c61 : 0x4b535b,
        }),
      );
      this.scene.add(line);
    }
    for (const site of manifest.sites) {
      const [x, y] = site.origin,
        plot = new THREE.Mesh(
          this.grid(x - 1024, y - 1024, 2048, 32, 3),
          new THREE.MeshBasicMaterial({
            color: 0xf2d278,
            transparent: true,
            opacity: 0.12,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
      plot.userData.uid = site.uid;
      this.plots.push(plot);
      this.scene.add(plot);
      const edge = [];
      for (let side = 0; side < 4; side++)
        for (let i = 0; i <= 64; i++) {
          const t = -1024 + i * 32,
            [px, py] = [
              [-1024, t],
              [t, 1024],
              [1024, -t],
              [-t, -1024],
            ][side];
          edge.push(
            new THREE.Vector3(
              x + px,
              y + py,
              Math.max(1, this.terrain.height(x + px, y + py) + 4),
            ),
          );
        }
      const outline = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(edge),
        new THREE.LineBasicMaterial({ color: 0xffffff }),
      );
      plot.userData.outline = outline;
      this.scene.add(outline);
      const button = document.createElement("button");
      button.className = "region-city-label";
      button.type = "button";
      button.onclick = () => this.onSelect(site.uid);
      this.canvas.parentElement.querySelector("#region-labels").append(button);
      this.labels.set(site.uid, {
        button,
        position: new THREE.Vector3(x, y, this.terrain.height(x, y) + 60),
      });
    }
    this.controls.update();
    this.render();
  }
  grid(x, y, span, segments, offset = 0) {
    const geometry = new THREE.PlaneGeometry(span, span, segments, segments),
      positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const px = positions.getX(i) + x + span / 2,
        py = positions.getY(i) + y + span / 2;
      positions.setXYZ(
        i,
        px,
        py,
        Math.max(offset ? 1 : -Infinity, this.terrain.height(px, py) + offset),
      );
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
  update(sites, selected) {
    this.selected = selected;
    for (const site of sites) {
      const plot = this.plots.find((p) => p.userData.uid === site.uid);
      if (!plot) continue;
      plot.material.color.set(
        site.mine ? 0x4dceb5 : site.claimed ? 0x8dacc0 : 0xf2d278,
      );
      plot.material.opacity = site.uid === Number(selected) ? 0.26 : 0.1;
      plot.userData.outline.material.color.set(
        site.uid === Number(selected)
          ? 0xffffff
          : site.mine
            ? 0x4dceb5
            : site.claimed
              ? 0x8dacc0
              : 0xf2d278,
      );
      const { button } = this.labels.get(site.uid);
      button.replaceChildren(document.createTextNode(site.name));
      const status = document.createElement("small");
      status.textContent = site.mine
        ? "Your city"
        : site.claimed
          ? "Visit city"
          : "Available to claim";
      button.append(status);
      button.setAttribute(
        "aria-pressed",
        String(site.uid === Number(selected)),
      );
    }
    this.render();
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.render();
  }
  render() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width) {
      this.renderer.render(this.scene, this.camera);
      for (const { button, position } of this.labels.values()) {
        const p = position.clone().project(this.camera);
        button.hidden = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1;
        button.style.left = `${((p.x + 1) * rect.width) / 2}px`;
        button.style.top = `${((1 - p.y) * rect.height) / 2}px`;
      }
    }
  }
}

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
    this.content = new THREE.Group();
    this.scene.add(this.content);
    this.loadSequence = 0;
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
  async load(folder = "cape-trinity") {
    if (this.folder === folder && this.ready) return;
    const sequence = ++this.loadSequence;
    this.ready = false;
    for (const { button } of this.labels.values()) button.remove();
    this.labels.clear();
    this.plots = [];
    this.content.traverse((object) => {
      object.geometry?.dispose();
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material])
        material?.dispose();
    });
    this.content.clear();
    const base = `./assets/regions/${folder}/`,
      manifest = await (await fetch(assetUrl(base + "region.json"))).json();
    const [height, ecology, paths] = await Promise.all([
      fetch(assetUrl(base + manifest.terrain.file)).then((r) =>
        r.arrayBuffer(),
      ),
      fetch(assetUrl(base + manifest.ecology.file)).then((r) =>
        r.arrayBuffer(),
      ),
      fetch(assetUrl(base + "0-paths.json")).then((r) => r.json()),
    ]);
    const terrain = new HeightField(height, manifest.terrain, manifest);
    const material = await terrainMaterial(
      {
        terrain,
        ecology,
        manifest,
        site: { origin: [0, 0], ecology: manifest.ecology },
      },
      this.renderer,
    );
    if (sequence !== this.loadSequence) {
      material.dispose();
      return;
    }
    this.terrain = terrain;
    this.ecology = ecology;
    this.curves = paths.curves;
    this.manifest = manifest;
    this.folder = folder;
    this.ready = true;
    const span = (manifest.terrain.size - 1) * manifest.terrain.spacing,
      [ox, oy] = manifest.terrain.origin,
      cx = ox + span / 2,
      cy = oy + span / 2;
    this.controls.target.set(cx, cy, 0);
    this.camera.position.set(
      cx + (span * 5200) / 8192,
      cy - (span * 6800) / 8192,
      (span * 10500) / 8192,
    );
    this.controls.minDistance = (span * 5000) / 8192;
    this.controls.maxDistance = (span * 20000) / 8192;
    this.camera.far = span * 5;
    this.camera.updateProjectionMatrix();
    const mesh = new THREE.Mesh(this.grid(ox, oy, span, 256), material);
    this.content.add(mesh);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(span, span),
      new THREE.MeshStandardMaterial({
        color: 0x397f98,
        roughness: 0.4,
        metalness: 0.1,
      }),
    );
    water.position.set(cx, cy, 0.01);
    this.content.add(water);
    const network = new Set([0x017a430a, 0x7b7a0394, 0x6f140e38, 0xc24e2ff4]);
    const batches = new Map();
    const clip = (a, b) => {
      let low = 0,
        high = 1;
      for (const [axis, min, max] of [
        ["x", ox, ox + span],
        ["y", oy, oy + span],
      ]) {
        const delta = b[axis] - a[axis];
        if (!delta) {
          if (a[axis] < min || a[axis] > max) return null;
          continue;
        }
        const t0 = (min - a[axis]) / delta,
          t1 = (max - a[axis]) / delta;
        low = Math.max(low, Math.min(t0, t1));
        high = Math.min(high, Math.max(t0, t1));
        if (low > high) return null;
      }
      return [a.clone().lerp(b, low), a.clone().lerp(b, high)];
    };
    for (const path of paths.curves) {
      if (!network.has(path.entryId)) continue;
      const curve = new THREE.CubicBezierCurve3(
        ...path.controls.map(
          (p) => new THREE.Vector3(p[0], p[1], p[2] - manifest.seaZ + 2),
        ),
      );
      const color = path.entryId === 0x017a430a ? 0x6e6c61 : 0x4b535b,
        points = curve.getPoints(64),
        vertices = batches.get(color) || [];
      for (let i = 1; i < points.length; i++) {
        const segment = clip(points[i - 1], points[i]);
        if (segment) vertices.push(...segment);
      }
      batches.set(color, vertices);
    }
    for (const [color, vertices] of batches)
      if (vertices.length)
        this.content.add(
          new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(vertices),
            new THREE.LineBasicMaterial({ color }),
          ),
        );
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
      this.content.add(plot);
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
      this.content.add(outline);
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
      if (site.claimed) {
        const mayor = document.createElement("small");
        mayor.className = "region-city-mayor";
        mayor.textContent = `Mayor: ${site.creatorName?.trim() || "Guest mayor"}`;
        button.append(mayor);
        button.title = `${site.name} · ${mayor.textContent}`;
      } else button.title = `${site.name} · Available to claim`;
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
      const placed = [];
      const buttons = [...this.labels.values()].map(({ button }) => button)
        .filter(button => !button.hidden)
        .sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      for (const button of buttons) {
        const bounds = button.getBoundingClientRect();
        let shift = 0;
        for (const other of placed)
          if (bounds.left < other.right + 4 && other.left < bounds.right + 4 &&
              bounds.top + shift < other.bottom + 4 && other.top < bounds.bottom + shift + 4)
            shift = other.bottom + 4 - bounds.top;
        shift = Math.max(0, Math.min(shift, rect.bottom - bounds.bottom - 2));
        if (shift) button.style.top = `${parseFloat(button.style.top) + shift}px`;
        placed.push({ left: bounds.left, right: bounds.right, top: bounds.top + shift, bottom: bounds.bottom + shift });
      }
    }
  }
}

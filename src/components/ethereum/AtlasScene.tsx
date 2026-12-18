'use client';
// 이더리움 관계망을 회전 가능한 WebGL 3D 장면으로 렌더링한다.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { directoryLinks, directoryNodes } from './atlas-inventory';
import { flowSteps, groups, links, nodes, type GroupId } from './atlas-data';
import styles from './EthereumAtlas.module.css';

interface AtlasSceneProps {
  selectedId: string;
  enabledGroups: GroupId[];
  showLinks: boolean;
  showFlow: boolean;
  step: number;
  zoom: number;
  center: { x: number; y: number };
  mode: 'rules' | 'implementation';
  motionEnabled: boolean;
  viewReset: number;
  onSelect: (id: string) => void;
  onZoom: (delta: number) => void;
}

const groupDepth: Record<GroupId, number> = {
  rules: -75,
  prysm: 55,
  engine: 120,
  geth: 25,
  storage: -55,
};
const groupColor = new Map(groups.map((group) => [group.id, group.color]));
const nodeById = new Map(nodes.map((node) => [node.id, node]));
const worldPoint = (x: number, y: number, z: number) => new THREE.Vector3((x - 400) * 0.88, (400 - y) * 0.88, z);

export default function AtlasScene(props: AtlasSceneProps) {
  const { selectedId, onSelect } = props;
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<Record<string, HTMLButtonElement | null>>({});
  const directoryLabel = useRef<HTMLSpanElement>(null);
  const current = useRef(props);
  const [unavailable, setUnavailable] = useState(false);
  current.current = props;

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setUnavailable(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = styles.sceneCanvas;
    element.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(43, 1, 1, 2500);
    const target = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const light = new THREE.PointLight(0xffffff, 850, 1400);
    light.position.set(-220, 320, 520);
    scene.add(light, new THREE.AmbientLight(0x93b6cc, 1.2));

    const shellMaterial = new THREE.MeshPhongMaterial({ color: 0x10202b, transparent: true, opacity: 0.18, side: THREE.BackSide, depthWrite: false });
    const wireMaterial = new THREE.MeshBasicMaterial({ color: 0x527d8b, wireframe: true, transparent: true, opacity: 0.085, depthWrite: false });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(365, 36, 24), shellMaterial);
    const wire = new THREE.Mesh(new THREE.SphereGeometry(365, 16, 10), wireMaterial);
    scene.add(shell, wire);

    const rings = [0, 1].map((index) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(363, 0.75, 5, 120),
        new THREE.MeshBasicMaterial({ color: index ? 0x466e80 : 0x6297a2, transparent: true, opacity: 0.27 }),
      );
      ring.rotation.set(index ? 0.8 : 0.15, index ? -0.5 : 0.3, 0);
      scene.add(ring);
      return ring;
    });

    const clusterGeometry = new THREE.SphereGeometry(1, 20, 12);
    groups.forEach((group) => {
      const mesh = new THREE.Mesh(
        clusterGeometry,
        new THREE.MeshPhongMaterial({ color: group.color, transparent: true, opacity: 0.065, depthWrite: false, side: THREE.BackSide }),
      );
      mesh.position.copy(worldPoint(group.x, group.y, groupDepth[group.id]));
      mesh.scale.setScalar(group.radius * 0.85);
      scene.add(mesh);
    });

    const sphereGeometries = [3, 4, 6].map((radius) => new THREE.SphereGeometry(radius, 12, 8));
    const materials = new Map(groups.map((group) => [group.id, new THREE.MeshPhongMaterial({
      color: group.color,
      emissive: group.color,
      emissiveIntensity: 0.3,
      shininess: 85,
      specular: 0xffffff,
    })]));
    const nodeMeshes = nodes.filter((node) => !node.directory).map((node, index) => {
      const anchor = node.id === node.group;
      const mesh = new THREE.Mesh(
        sphereGeometries[anchor ? 2 : node.source ? 1 : 0],
        materials.get(node.group)!,
      );
      mesh.userData.id = node.id;
      scene.add(mesh);
      return { node, mesh, index, base: worldPoint(node.x, node.y, groupDepth[node.group] + (index % 5 - 2) * 12) };
    });
    const meshById = new Map(nodeMeshes.map(({ node, mesh }) => [node.id, mesh]));
    const pickableMeshes = nodeMeshes.map(({ mesh }) => mesh);

    const directoryBases = directoryNodes.map((node) => worldPoint(node.x, node.y, groupDepth[node.group] + (node.z ?? 0)));
    const directoryPositions = directoryBases.map((point) => point.clone());
    const directoryIndex = new Map(directoryNodes.map((node, index) => [node.id, index]));
    const directoryGeometry = new THREE.BufferGeometry();
    const directoryCoordinates = new Float32Array(directoryNodes.length * 3);
    const directoryColors = new Float32Array(directoryNodes.length * 3);
    directoryGeometry.setAttribute('position', new THREE.BufferAttribute(directoryCoordinates, 3));
    directoryGeometry.setAttribute('color', new THREE.BufferAttribute(directoryColors, 3));
    const directoryPoints = new THREE.Points(directoryGeometry, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
    scene.add(directoryPoints);

    const directoryLineGeometry = new THREE.BufferGeometry();
    const directoryLineCoordinates = new Float32Array(directoryLinks.length * 6);
    directoryLineGeometry.setAttribute('position', new THREE.BufferAttribute(directoryLineCoordinates, 3));
    const directoryLines = new THREE.LineSegments(directoryLineGeometry, new THREE.LineBasicMaterial({ color: 0x678b97, transparent: true, opacity: 0.28, depthWrite: false }));
    scene.add(directoryLines);
    const directoryParent = new Map(directoryLinks.map(([parent, child]) => [child, parent]));
    const pointFor = (id: string) => {
      const index = directoryIndex.get(id);
      return index === undefined ? meshById.get(id)!.position : directoryPositions[index];
    };
    const selectedDirectory = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const selectedDirectoryLink = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    scene.add(selectedDirectory, selectedDirectoryLink);

    const edges = links.filter(([, to]) => !nodeById.get(to)?.directory).map(([from, to], index) => {
      const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const material = new THREE.LineBasicMaterial({ color: groupColor.get(nodeById.get(from)!.group), transparent: true, opacity: 0.22, depthWrite: false });
      const line = new THREE.Line(geometry, material);
      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 8, 6),
        new THREE.MeshBasicMaterial({ color: groupColor.get(nodeById.get(from)!.group) }),
      );
      scene.add(line, particle);
      return { from, to, line, particle, index };
    });
    const flowEdges = flowSteps.slice(1).map((item, index) => {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: 0x21dbed, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      scene.add(line);
      return { from: flowSteps[index].nodeId, to: item.nodeId, line, index };
    });

    const projectedPoint = new THREE.Vector3();
    const clock = new THREE.Clock();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drag = { x: 0, y: 0, active: false, moved: false };
    let yaw = -0.23;
    let pitch = 0.14;
    let lastReset = current.current.viewReset;
    let elapsed = 0;
    let frame = 0;
    let width = 1;
    let height = 1;
    let hoveredId: string | undefined;
    let lastDark: boolean | undefined;

    const resize = () => {
      width = element.clientWidth;
      height = element.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const pickNode = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      let nearest: string | undefined;
      let distance = 14 * 14;
      for (const mesh of pickableMeshes) {
        if (!mesh.visible) continue;
        projectedPoint.copy(mesh.position).project(camera);
        if (projectedPoint.z < -1 || projectedPoint.z > 1) continue;
        const dx = (projectedPoint.x + 1) * rect.width / 2 - (event.clientX - rect.left);
        const dy = (1 - projectedPoint.y) * rect.height / 2 - (event.clientY - rect.top);
        const next = dx * dx + dy * dy;
        if (next < distance) {
          distance = next;
          nearest = mesh.userData.id as string;
        }
      }
      for (let index = 0; index < directoryNodes.length; index++) {
        if (!current.current.enabledGroups.includes(directoryNodes[index].group)) continue;
        projectedPoint.copy(directoryPositions[index]).project(camera);
        if (projectedPoint.z < -1 || projectedPoint.z > 1) continue;
        const dx = (projectedPoint.x + 1) * rect.width / 2 - (event.clientX - rect.left);
        const dy = (1 - projectedPoint.y) * rect.height / 2 - (event.clientY - rect.top);
        const next = dx * dx + dy * dy;
        if (next < distance && next < 9 * 9) {
          distance = next;
          nearest = directoryNodes[index].id;
        }
      }
      return nearest;
    };

    const onPointerDown = (event: PointerEvent) => {
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.active = true;
      drag.moved = false;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag.active) {
        hoveredId = pickNode(event);
        renderer.domElement.style.cursor = hoveredId ? 'pointer' : 'grab';
        return;
      }
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      yaw += dx * 0.006;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.006, -1.05, 1.05);
      drag.x = event.clientX;
      drag.y = event.clientY;
    };
    const onPointerUp = (event: PointerEvent) => {
      drag.active = false;
      if (drag.moved) return;
      const id = pickNode(event);
      if (id) current.current.onSelect(id);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      current.current.onZoom(event.deltaY > 0 ? -0.15 : 0.15);
    };
    const onPointerLeave = () => { hoveredId = undefined; };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const state = current.current;
      const dark = document.documentElement.classList.contains('dark');
      if (dark !== lastDark) {
        shellMaterial.color.set(dark ? 0x10202b : 0xdce8ee);
        shellMaterial.opacity = dark ? 0.18 : 0.08;
        wireMaterial.color.set(dark ? 0x527d8b : 0x79929e);
        wireMaterial.opacity = dark ? 0.05 : 0.045;
        rings.forEach((ring) => {
          (ring.material as THREE.MeshBasicMaterial).opacity = dark ? 0.27 : 0.14;
        });
        materials.forEach((material, group) => {
          material.color.set(groupColor.get(group)!);
          material.emissive.set(groupColor.get(group)!);
          material.emissiveIntensity = dark ? 0.3 : 0.06;
          if (!dark) material.color.multiplyScalar(0.58);
        });
        edges.forEach(({ from, line }) => {
          const material = line.material as THREE.LineBasicMaterial;
          material.color.set(groupColor.get(nodeById.get(from)!.group)!);
          if (!dark) material.color.multiplyScalar(0.35);
        });
        flowEdges.forEach(({ line }) => {
          (line.material as THREE.LineBasicMaterial).color.set(dark ? 0x21dbed : 0x007d95);
        });
        directoryNodes.forEach((node, index) => {
          const color = new THREE.Color(groupColor.get(node.group)!);
          if (!dark) color.multiplyScalar(0.48);
          directoryColors[index * 3] = color.r;
          directoryColors[index * 3 + 1] = color.g;
          directoryColors[index * 3 + 2] = color.b;
        });
        (directoryGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
        (directoryLines.material as THREE.LineBasicMaterial).color.set(dark ? 0x7598a4 : 0x6e8791);
        (directoryLines.material as THREE.LineBasicMaterial).opacity = dark ? 0.31 : 0.34;
        lastDark = dark;
      }
      if (state.viewReset !== lastReset) {
        yaw = -0.23;
        pitch = 0.14;
        lastReset = state.viewReset;
      }
      const delta = Math.min(clock.getDelta(), 0.05);
      if (state.motionEnabled && !reducedMotion) elapsed += delta;
      const center = state.center;
      desiredTarget.copy(worldPoint(center.x, center.y, 0));
      target.lerp(desiredTarget, 0.12);
      const distance = 1100 / state.zoom;
      camera.position.set(
        target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
        target.y + Math.sin(pitch) * distance,
        target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
      );
      camera.lookAt(target);
      rings[0].rotation.y = elapsed * 0.08 + 0.3;
      rings[1].rotation.x = elapsed * -0.06 + 0.8;

      for (const { node, mesh, index, base } of nodeMeshes) {
        const anchor = node.id === node.group;
        const phase = index * 2.13;
        const radius = anchor ? 2 : node.source ? 8 : 5;
        mesh.position.set(
          base.x + Math.cos(elapsed * (0.45 + index % 3 * 0.1) + phase) * radius,
          base.y + Math.sin(elapsed * (0.45 + index % 3 * 0.1) + phase) * radius,
          base.z + Math.sin(elapsed * 0.8 + phase) * radius * 1.6,
        );
        mesh.visible = state.enabledGroups.includes(node.group);
        mesh.scale.setScalar(node.id === state.selectedId ? 1.35 : 1);
      }

      directoryNodes.forEach((node, index) => {
        const base = directoryBases[index];
        const point = directoryPositions[index];
        point.set(
          base.x + Math.cos(elapsed * 0.35 + index * 1.7) * 2.5,
          base.y + Math.sin(elapsed * 0.35 + index * 1.7) * 2.5,
          base.z + Math.sin(elapsed * 0.5 + index * 1.7) * 3,
        );
        const offset = index * 3;
        if (state.enabledGroups.includes(node.group)) {
          directoryCoordinates[offset] = point.x;
          directoryCoordinates[offset + 1] = point.y;
          directoryCoordinates[offset + 2] = point.z;
        } else {
          directoryCoordinates[offset] = 5000;
          directoryCoordinates[offset + 1] = 5000;
          directoryCoordinates[offset + 2] = 5000;
        }
      });
      (directoryGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      directoryLinks.forEach(([parent, child], index) => {
        const childNode = nodeById.get(child)!;
        const parentNode = nodeById.get(parent)!;
        const visible = state.showLinks && state.enabledGroups.includes(childNode.group) && state.enabledGroups.includes(parentNode.group);
        const a = pointFor(parent);
        const b = pointFor(child);
        const offset = index * 6;
        directoryLineCoordinates.set(visible
          ? [a.x, a.y, a.z, b.x, b.y, b.z]
          : [5000, 5000, 5000, 5000, 5000, 5000], offset);
      });
      (directoryLineGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      const selectedIndex = directoryIndex.get(state.selectedId);
      selectedDirectory.visible = selectedIndex !== undefined && state.enabledGroups.includes(directoryNodes[selectedIndex].group);
      selectedDirectoryLink.visible = selectedDirectory.visible && state.showLinks;
      if (selectedDirectory.visible) {
        selectedDirectory.position.copy(directoryPositions[selectedIndex!]);
        const color = new THREE.Color(groupColor.get(directoryNodes[selectedIndex!].group)!);
        if (!dark) color.multiplyScalar(0.48);
        (selectedDirectory.material as THREE.MeshBasicMaterial).color.copy(color);
        (selectedDirectoryLink.material as THREE.LineBasicMaterial).color.copy(color);
        const parent = pointFor(directoryParent.get(state.selectedId)!);
        const positions = selectedDirectoryLink.geometry.attributes.position as THREE.BufferAttribute;
        positions.setXYZ(0, parent.x, parent.y, parent.z);
        positions.setXYZ(1, selectedDirectory.position.x, selectedDirectory.position.y, selectedDirectory.position.z);
        positions.needsUpdate = true;
      }

      for (const { from, to, line, particle, index } of edges) {
        const a = meshById.get(from)!;
        const b = meshById.get(to)!;
        const active = from === state.selectedId || to === state.selectedId;
        line.visible = state.showLinks && a.visible && b.visible;
        particle.visible = line.visible && active && state.motionEnabled && !reducedMotion;
        const positions = line.geometry.attributes.position as THREE.BufferAttribute;
        positions.setXYZ(0, a.position.x, a.position.y, a.position.z);
        positions.setXYZ(1, b.position.x, b.position.y, b.position.z);
        positions.needsUpdate = true;
        (line.material as THREE.LineBasicMaterial).opacity = active ? 0.95 : dark ? 0.48 : 0.72;
        if (particle.visible) particle.position.lerpVectors(a.position, b.position, (elapsed * 0.48 + index * 0.17) % 1);
      }
      for (const { from, to, line, index } of flowEdges) {
        const a = meshById.get(from)!;
        const b = meshById.get(to)!;
        line.visible = state.showFlow && index < state.step && a.visible && b.visible;
        const positions = line.geometry.attributes.position as THREE.BufferAttribute;
        positions.setXYZ(0, a.position.x, a.position.y, a.position.z);
        positions.setXYZ(1, b.position.x, b.position.y, b.position.z);
        positions.needsUpdate = true;
      }

      renderer.render(scene, camera);
      const connected = new Set(links.flatMap(([from, to]) => from === state.selectedId ? [to] : to === state.selectedId ? [from] : []));
      for (const { node, mesh } of nodeMeshes) {
        const label = labels.current[node.id];
        if (!label) continue;
        const projected = mesh.position.clone().project(camera);
        const showLabel = node.id === node.group || node.id === state.selectedId || node.id === hoveredId
          || (connected.has(node.id) && state.zoom >= 1.1)
          || (!node.source && state.zoom >= 1.8)
          || (node.source && state.zoom >= 2.4);
        const visible = mesh.visible && showLabel && projected.z > -1 && projected.z < 1
          && Math.abs(projected.x) < 0.94 && Math.abs(projected.y) < 0.94;
        label.style.display = visible ? 'block' : 'none';
        if (!visible) continue;
        label.style.left = `${(projected.x + 1) * width / 2}px`;
        label.style.top = `${(1 - projected.y) * height / 2 - 11}px`;
        label.style.zIndex = String(Math.round(2500 - mesh.position.distanceTo(camera.position)));
        label.style.opacity = node.id === state.selectedId ? '1' : node.group === 'rules' && state.mode === 'implementation' ? '0.55' : '0.86';
      }
      const activeDirectoryId = hoveredId && directoryIndex.has(hoveredId) ? hoveredId : state.selectedId;
      const activeDirectoryIndex = directoryIndex.get(activeDirectoryId);
      const tooltip = directoryLabel.current;
      if (tooltip) {
        const visible = activeDirectoryIndex !== undefined && state.enabledGroups.includes(directoryNodes[activeDirectoryIndex].group);
        tooltip.style.display = visible ? 'block' : 'none';
        if (visible) {
          const node = directoryNodes[activeDirectoryIndex!];
          const projected = directoryPositions[activeDirectoryIndex!].clone().project(camera);
          tooltip.textContent = node.label;
          tooltip.style.left = `${(projected.x + 1) * width / 2}px`;
          tooltip.style.top = `${(1 - projected.y) * height / 2 - 13}px`;
          tooltip.style.borderColor = groupColor.get(node.group)!;
        }
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);
      const geometries = new Set<THREE.BufferGeometry>();
      const usedMaterials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
          geometries.add(object.geometry);
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => usedMaterials.add(item));
          else usedMaterials.add(material);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      usedMaterials.forEach((material) => material.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={host} className={styles.sceneHost} aria-label="회전 가능한 이더리움 3D 관계망">
      {unavailable && <p className={styles.sceneError}>이 브라우저에서는 WebGL 지도를 표시할 수 없습니다.</p>}
      {nodes.filter((node) => !node.directory).map((node) => (
        <button
          key={node.id}
          ref={(element) => { labels.current[node.id] = element; }}
          type="button"
          className={`${styles.sceneLabel} ${node.source ? styles.sceneModule : ''} ${node.id === selectedId ? styles.sceneSelected : ''}`}
          style={{ borderColor: groupColor.get(node.group) }}
          onClick={() => onSelect(node.id)}
          aria-label={`${node.label} 선택`}
        >
          {node.label}
        </button>
      ))}
      <span ref={directoryLabel} className={`${styles.sceneLabel} ${styles.directoryHover}`} />
    </div>
  );
}

// 고정 버전의 Geth·Prysm 디렉터리 목록을 3D 지도 노드와 계층 연결로 변환한다.

import inventory from './module-inventory.json';
import type { AtlasNode, GroupId } from './atlas-data';

const groupFor = (client: string, category: string): GroupId => {
  if (category.includes('Engine API')) return 'engine';
  if (client === 'geth' && category === '저장·인덱스') return 'storage';
  return client === 'geth' ? 'geth' : 'prysm';
};

const centers: Record<GroupId, [number, number]> = {
  rules: [400, 205],
  prysm: [215, 395],
  engine: [400, 410],
  geth: [585, 390],
  storage: [410, 605],
};

const hash = (value: string) => {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
};

const entries = inventory.filter((item) => item.path !== '(root)');
const roots = new Map<GroupId, string[]>();
for (const entry of entries) {
  const group = groupFor(entry.client, entry.category);
  const root = entry.path.split('/')[0];
  const list = roots.get(group) ?? [];
  if (!list.includes(root)) list.push(root);
  roots.set(group, list);
}
roots.forEach((list) => list.sort());

export const directoryNodes: AtlasNode[] = entries.map((item) => {
  const group = groupFor(item.client, item.category);
  const segments = item.path.split('/');
  const top = roots.get(group)!;
  const rootAngle = (top.indexOf(segments[0]) + 0.5) / top.length * Math.PI * 2;
  const branch = segments.slice(1).reduce((offset, segment, index) =>
    offset + (hash(segment) / 0xffffffff - 0.5) * (0.65 / (index + 1)), 0);
  const angle = rootAngle + branch;
  const depth = segments.length;
  const radius = Math.min(225, 47 + depth * 32 + hash(item.path) % 22);
  const [cx, cy] = centers[group];
  return {
    id: `dir:${item.client}:${item.path}`,
    label: item.path,
    group,
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
    z: (hash(`${item.client}:${item.path}`) % 181) - 90,
    description: `${item.client === 'geth' ? 'Geth' : 'Prysm'} ${item.category} 영역의 Go 디렉터리입니다. Go 파일 ${item.goFiles}개와 테스트 파일 ${item.testFiles}개를 포함합니다.`,
    directory: { client: item.client as 'geth' | 'prysm', path: item.path, url: item.url, category: item.category },
  };
});

const directoryIds = new Set(directoryNodes.map((node) => node.id));
export const directoryLinks: [string, string][] = directoryNodes.map((node) => {
  const { client, path } = node.directory!;
  const segments = path.split('/');
  while (segments.length > 1) {
    segments.pop();
    const parent = `dir:${client}:${segments.join('/')}`;
    if (directoryIds.has(parent)) return [parent, node.id];
  }
  return [node.group, node.id];
});

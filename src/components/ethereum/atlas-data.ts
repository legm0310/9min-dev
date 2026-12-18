// 이더리움 관계망의 대표 노드와 군집 위치를 정의한다.

export type GroupId = 'rules' | 'prysm' | 'engine' | 'geth' | 'storage';

export interface AtlasNode {
  id: string;
  label: string;
  group: GroupId;
  x: number;
  y: number;
  description: string;
}

export const groups: {
  id: GroupId;
  label: string;
  color: string;
  x: number;
  y: number;
  radius: number;
}[] = [
  {
    id: 'rules',
    label: '이더리움 규칙',
    color: '#12cbd1',
    x: 400,
    y: 205,
    radius: 145,
  },
  {
    id: 'prysm',
    label: 'Prysm',
    color: '#56e49a',
    x: 220,
    y: 395,
    radius: 135,
  },
  {
    id: 'engine',
    label: 'Engine API',
    color: '#52baf6',
    x: 400,
    y: 410,
    radius: 105,
  },
  { id: 'geth', label: 'Geth', color: '#dddf72', x: 585, y: 390, radius: 135 },
  {
    id: 'storage',
    label: '상태 저장',
    color: '#8bbcf8',
    x: 400,
    y: 610,
    radius: 125,
  },
];

export const nodes: AtlasNode[] = [
  {
    id: 'rules',
    label: '이더리움 규칙',
    group: 'rules',
    x: 400,
    y: 205,
    description: '실행과 합의가 따라야 하는 규칙을 살펴봅니다.',
  },
  {
    id: 'fork',
    label: '포크 선택',
    group: 'rules',
    x: 340,
    y: 135,
    description: '어느 체인을 헤드로 볼지 결정하는 합의 규칙입니다.',
  },
  {
    id: 'transition',
    label: '상태 전이',
    group: 'rules',
    x: 482,
    y: 176,
    description: '블록 처리 전후 상태가 어떻게 달라져야 하는지 정의합니다.',
  },
  {
    id: 'validator',
    label: '검증자 임무',
    group: 'rules',
    x: 325,
    y: 252,
    description: '검증자가 슬롯에 수행하는 제안과 투표 임무입니다.',
  },
  {
    id: 'prysm',
    label: 'Prysm',
    group: 'prysm',
    x: 220,
    y: 395,
    description: '합의 계층을 실행하는 클라이언트의 분석 영역입니다.',
  },
  {
    id: 'beacon',
    label: 'beacon-chain',
    group: 'prysm',
    x: 178,
    y: 330,
    description: '비콘 체인의 블록 처리와 포크 선택을 분석할 영역입니다.',
  },
  {
    id: 'proposal',
    label: '블록 제안',
    group: 'prysm',
    x: 285,
    y: 340,
    description: '제안 임무에서 실행 페이로드 요청까지의 흐름입니다.',
  },
  {
    id: 'attestation',
    label: '투표 처리',
    group: 'prysm',
    x: 172,
    y: 470,
    description: '검증자의 투표가 합의 상태에 반영되는 흐름입니다.',
  },
  {
    id: 'engine',
    label: 'Engine API',
    group: 'engine',
    x: 400,
    y: 410,
    description: '합의 클라이언트와 실행 클라이언트를 연결하는 API입니다.',
  },
  {
    id: 'fcu',
    label: 'forkchoiceUpdated',
    group: 'engine',
    x: 386,
    y: 340,
    description: '선택된 실행 헤드와 페이로드 생성 요청을 전달합니다.',
  },
  {
    id: 'getPayload',
    label: 'getPayload',
    group: 'engine',
    x: 474,
    y: 430,
    description: 'Geth가 준비한 실행 페이로드를 요청합니다.',
  },
  {
    id: 'newPayload',
    label: 'newPayload',
    group: 'engine',
    x: 363,
    y: 480,
    description: '받은 실행 페이로드의 검증을 요청합니다.',
  },
  {
    id: 'geth',
    label: 'Geth',
    group: 'geth',
    x: 585,
    y: 390,
    description: '실행 계층을 담당하는 클라이언트의 분석 영역입니다.',
  },
  {
    id: 'txpool',
    label: 'txpool',
    group: 'geth',
    x: 550,
    y: 320,
    description: '전파된 트랜잭션을 관리하는 영역입니다.',
  },
  {
    id: 'evm',
    label: 'EVM',
    group: 'geth',
    x: 657,
    y: 345,
    description: '스마트 계약 실행과 상태 변경을 담당합니다.',
  },
  {
    id: 'payload',
    label: '페이로드 생성',
    group: 'geth',
    x: 620,
    y: 460,
    description: '제안 블록에 넣을 실행 페이로드를 구성합니다.',
  },
  {
    id: 'storage',
    label: '상태 저장',
    group: 'storage',
    x: 400,
    y: 610,
    description: '실행 결과가 저장되는 구조를 탐색할 영역입니다.',
  },
  {
    id: 'state',
    label: '계정 상태',
    group: 'storage',
    x: 337,
    y: 574,
    description: '계정과 계약의 최신 상태를 나타냅니다.',
  },
  {
    id: 'trie',
    label: 'Trie',
    group: 'storage',
    x: 473,
    y: 584,
    description: '상태의 루트 해시를 계산하는 자료구조입니다.',
  },
  {
    id: 'db',
    label: 'DB',
    group: 'storage',
    x: 406,
    y: 684,
    description: '체인과 상태 데이터를 영속화하는 영역입니다.',
  },
];

export const links: [string, string][] = [
  ['rules', 'fork'],
  ['rules', 'transition'],
  ['rules', 'validator'],
  ['prysm', 'beacon'],
  ['prysm', 'proposal'],
  ['prysm', 'attestation'],
  ['engine', 'fcu'],
  ['engine', 'getPayload'],
  ['engine', 'newPayload'],
  ['geth', 'txpool'],
  ['geth', 'evm'],
  ['geth', 'payload'],
  ['storage', 'state'],
  ['storage', 'trie'],
  ['storage', 'db'],
  ['geth', 'storage'],
  ['fork', 'beacon'],
  ['attestation', 'fork'],
  ['transition', 'evm'],
  ['validator', 'proposal'],
  ['proposal', 'engine'],
  ['beacon', 'fcu'],
  ['fcu', 'geth'],
  ['getPayload', 'payload'],
  ['newPayload', 'beacon'],
  ['payload', 'evm'],
  ['txpool', 'payload'],
  ['evm', 'state'],
  ['state', 'trie'],
  ['trie', 'db'],
];

export const flowSteps = [
  {
    label: '검증자 임무',
    nodeId: 'validator',
    description: '검증자에게 블록 제안 임무가 주어집니다.',
  },
  {
    label: '포크 선택',
    nodeId: 'fork',
    description: 'Prysm이 제안의 기준이 될 헤드를 선택합니다.',
  },
  {
    label: '빌드 요청',
    nodeId: 'fcu',
    description: '캐시된 payloadId가 없으면 Prysm이 forkchoiceUpdated로 빌드를 요청합니다.',
  },
  {
    label: '페이로드 생성',
    nodeId: 'payload',
    description: 'Geth가 실행 블록 후보를 빌드하고 payloadId로 식별합니다.',
  },
  {
    label: '페이로드 회수',
    nodeId: 'getPayload',
    description: 'Prysm이 getPayload로 빌드된 실행 페이로드를 회수합니다.',
  },
  {
    label: '블록 전파',
    nodeId: 'proposal',
    description: '검증자가 블록에 서명하고 Prysm이 제안을 제출합니다.',
  },
];

const random = (seed: number) => {
  let value = Math.imul(seed + 1, 2654435761);
  value ^= value >>> 16;
  value = Math.imul(value, 2246822507);
  value ^= value >>> 13;
  return (value >>> 0) / 4294967296;
};

export const satellites = groups
  .flatMap((group, groupIndex) =>
    Array.from({ length: group.id === 'engine' ? 27 : 41 }, (_, index) => {
      const angle = random(groupIndex * 200 + index + 1) * Math.PI * 2;
      const distance =
        Math.sqrt(random(groupIndex * 300 + index + 57)) * group.radius;
      return {
        id: `${group.id}-${index}`,
        group: group.id,
        x: Math.round((group.x + Math.cos(angle) * distance) * 100) / 100,
        y: Math.round((group.y + Math.sin(angle) * distance) * 100) / 100,
        radius:
          index % 9 === 0 ? 3.1 : 1.8 + random(index + groupIndex * 33) * 1.3,
      };
    }),
  )
  .filter((node) => Math.hypot(node.x - 400, node.y - 400) < 340);

export const rim = Array.from({ length: 125 }, (_, index) => {
  const angle = (index / 125) * Math.PI * 2;
  const radius = 341 + (random(index + 98) - 0.5) * 10;
  return {
    x: Math.round((400 + Math.cos(angle) * radius) * 100) / 100,
    y: Math.round((400 + Math.sin(angle) * radius) * 100) / 100,
  };
});

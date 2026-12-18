// 고정된 명세와 Geth·Prysm 소스에 근거한 Atlas 분석 항목을 정의한다.

export type AnalysisKind = 'rules' | 'geth' | 'prysm' | 'flows';
export type AnalysisStatus = '명세 대조' | '코드 경로 확인' | '구조 확인' | '코드 추적';

export interface SourceRef {
  label: string;
  url: string;
}

export interface AnalysisSection {
  title: string;
  body: string;
  sources: SourceRef[];
  facts?: { label: string; value: string }[];
}

export interface AnalysisEntry {
  id: string;
  kind: AnalysisKind;
  title: string;
  summary: string;
  status: AnalysisStatus;
  sections: AnalysisSection[];
}

const revisions = {
  geth: '8f1cb1550562e2066276b9b815af025758e03926',
  prysm: '6272efe84ef5af291952f648574fc6efa2abe73c',
  consensus: '6bff4db28e214ae7654943ea445ac1aeb5674e8c',
  execution: '7577049e27dc1fb9bd1ea645e5df1cb584c72a50',
  engine: 'ea956d3f4e433b6896d5d7b23fd0e6f96aef424c',
} as const;

const source = (label: string, repo: string, revision: string, path: string): SourceRef => ({
  label,
  url: `https://github.com/${repo}/blob/${revision}/${path}`,
});

const g = (label: string, path: string) => source(label, 'ethereum/go-ethereum', revisions.geth, path);
const p = (label: string, path: string) => source(label, 'OffchainLabs/prysm', revisions.prysm, path);
const c = (label: string, path: string) => source(label, 'ethereum/consensus-specs', revisions.consensus, path);
const e = (label: string, path: string) => source(label, 'ethereum/execution-specs', revisions.execution, path);
const a = (label: string, path: string) => source(label, 'ethereum/execution-apis', revisions.engine, path);

export const atlasSource = (client: 'geth' | 'prysm' | 'consensus' | 'execution', path: string): SourceRef => {
  const refs = { geth: g, prysm: p, consensus: c, execution: e };
  return refs[client](path, path);
};

const section = (title: string, body: string, ...sources: SourceRef[]): AnalysisSection => ({ title, body, sources });
const trace = (title: string, body: string, facts: { label: string; value: string }[], ...sources: SourceRef[]): AnalysisSection => ({ title, body, facts, sources });
const at = (ref: SourceRef, line: number): SourceRef => ({ ...ref, url: `${ref.url}#L${line}` });

export const baseline = {
  geth: 'v1.17.11',
  prysm: 'v7.4.0',
  network: '메인넷 · Fulu / Osaka',
};

export const entries: AnalysisEntry[] = [
  {
    id: 'rules', kind: 'rules', title: '이더리움 규칙', status: '명세 대조',
    summary: '합의와 실행 규칙을 클라이언트 구현과 분리해 읽는 출발점입니다.',
    sections: [
      section('분석 범위', '현재 기준은 메인넷 Fulu 합의 규칙과 대응하는 Osaka 실행 규칙입니다. 이전 포크의 규칙은 누적 적용되며, 저장소에 있는 미래 포크 코드를 현재 메인넷 동작으로 간주하지 않습니다.', c('메인넷 포크 설정', 'configs/mainnet.yaml'), e('Osaka 실행 규칙', 'src/ethereum/forks/osaka/fork.py')),
      section('구현 연결', 'Prysm은 합의 상태 전이와 포크 선택을, Geth는 트랜잭션·블록 실행을 구현합니다. 두 클라이언트는 Engine API로 실행 헤드와 페이로드를 교환합니다.', c('Fulu 명세', 'specs/fulu/beacon-chain.md'), a('Engine API', 'src/engine/README.md')),
    ],
  },
  {
    id: 'fork', kind: 'rules', title: '포크 선택', status: '명세 대조',
    summary: '비콘 체인의 헤드를 고르는 규칙과 실행 헤드 통지를 연결합니다.',
    sections: [
      section('규칙', '합의 계층은 투표와 정당화·최종화 체크포인트를 고려해 헤드를 선택합니다. 선택된 비콘 헤드와 실행 페이로드의 블록 해시는 서로 다른 값입니다.', c('포크 선택 명세', 'specs/phase0/fork-choice.md')),
      section('구현', 'Prysm의 forkchoice 저장소가 헤드를 계산하고 blockchain 서비스가 실행 헤드·safe·finalized 해시를 Geth에 전달합니다.', p('포크 선택', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go'), p('실행 헤드 통지', 'beacon-chain/blockchain/execution_engine.go'), g('Geth forkchoiceUpdated', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'transition', kind: 'rules', title: '상태 전이', status: '명세 대조',
    summary: '합의 상태와 실행 상태가 각각 어떤 입력으로 갱신되는지 살펴봅니다.',
    sections: [
      section('두 상태', '비콘 상태 전이는 슬롯·에폭·블록 연산을 처리합니다. 실행 상태 전이는 트랜잭션과 블록을 적용합니다. 두 상태는 분리되어 있으며 블록 안의 실행 페이로드로 연결됩니다.', c('Fulu 상태 전이', 'specs/fulu/beacon-chain.md'), e('Osaka 실행 전이', 'src/ethereum/forks/osaka/fork.py')),
      section('구현', 'Prysm의 ExecuteStateTransition과 Geth의 StateProcessor.Process를 각각 추적해야 합니다.', p('Prysm 상태 전이', 'beacon-chain/core/transition/transition.go'), g('Geth 상태 처리', 'core/state_processor.go')),
    ],
  },
  {
    id: 'validator', kind: 'rules', title: '검증자 임무', status: '명세 대조',
    summary: '슬롯별 블록 제안·증명 임무와 Prysm 검증자 실행을 연결합니다.',
    sections: [
      section('규칙', '검증자는 배정된 슬롯과 위원회에 따라 블록 제안 또는 attestation을 수행합니다. 서명 대상과 슬롯은 합의 규칙으로 정해집니다.', c('Fulu 비콘 규칙', 'specs/fulu/beacon-chain.md')),
      section('구현', 'Prysm validator 프로세스는 beacon node에서 임무와 블록 데이터를 받아 제안 또는 attestation을 생성합니다.', p('블록 제안', 'validator/client/propose.go'), p('Attestation 제출', 'validator/client/attest.go')),
    ],
  },
  {
    id: 'prysm', kind: 'prysm', title: 'Prysm', status: '구조 확인',
    summary: 'beacon node와 validator가 분리된 합의 클라이언트입니다.',
    sections: [
      section('실행 진입점', 'beacon node와 validator는 서로 다른 CLI와 노드 서비스를 시작합니다.', p('beacon node', 'cmd/beacon-chain/main.go'), p('validator', 'cmd/validator/main.go')),
      section('주요 영역', 'beacon-chain 아래에 블록 처리·포크 선택·상태 전이·P2P·동기화·저장이 있고 validator 아래에 제안·투표·키 관리가 있습니다.', p('beacon node 조립', 'beacon-chain/node/node.go'), p('validator 서비스', 'validator/client/service.go')),
    ],
  },
  {
    id: 'beacon', kind: 'prysm', title: 'beacon-chain', status: '코드 경로 확인',
    summary: '비콘 블록의 수신, 상태 전이, 포크 선택과 실행 검증을 조정합니다.',
    sections: [
      section('블록 입력', 'ReceiveBlock은 서명된 비콘 블록과 루트, 데이터 가용성 검사기를 받아 처리합니다.', p('ReceiveBlock', 'beacon-chain/blockchain/receive_block.go')),
      section('내부 연결', '블록 처리 과정에서 상태 전이, 실행 페이로드 검증, forkchoice 갱신이 연결됩니다. 각 단계의 실패·optimistic 처리 조건은 흐름 페이지에서 분리해 추적합니다.', p('상태 전이', 'beacon-chain/core/transition/transition.go'), p('실행 엔진 연결', 'beacon-chain/blockchain/execution_engine.go')),
    ],
  },
  {
    id: 'proposal', kind: 'prysm', title: '블록 제안', status: '코드 경로 확인',
    summary: 'validator의 슬롯 임무에서 beacon block과 실행 페이로드가 조립되는 경로입니다.',
    sections: [
      section('호출 경로', 'validator의 ProposeBlock이 beacon node의 GetBeaconBlock 경로로 이어집니다. beacon node는 제안 헤더와 실행 페이로드를 준비합니다.', p('ProposeBlock', 'validator/client/propose.go'), p('GetBeaconBlock', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go')),
      section('실행 계층', 'Prysm은 forkchoiceUpdated로 페이로드 빌드를 요청하고 getPayload로 결과를 회수합니다. Geth는 Engine API에서 요청을 받아 miner에 빌드를 위임합니다.', p('Prysm 페이로드 요청', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), g('Geth Engine API', 'eth/catalyst/api.go'), g('Geth 빌더', 'miner/miner.go')),
    ],
  },
  {
    id: 'attestation', kind: 'prysm', title: '투표 처리', status: '코드 경로 확인',
    summary: '검증자가 만든 attestation이 비콘 노드의 포크 선택과 에폭 처리에 사용됩니다.',
    sections: [
      section('생성·수신', 'validator의 SubmitAttestation과 beacon node의 attestation 처리 경로를 구분합니다.', p('SubmitAttestation', 'validator/client/attest.go'), p('수신 처리', 'beacon-chain/blockchain/receive_attestation.go')),
      section('상태 영향', '투표는 헤드 선택에 반영되고, 에폭 처리에서는 정당화·최종화에 필요한 참여 정보를 다룹니다. 즉시 finality가 생긴다고 해석하면 안 됩니다.', p('포크 선택 투표', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go'), p('정당화·최종화', 'beacon-chain/core/epoch/precompute/justification_finalization.go')),
    ],
  },
  {
    id: 'engine', kind: 'rules', title: 'Engine API', status: '명세 대조',
    summary: '합의 클라이언트와 실행 클라이언트 사이의 버전별 메시지 경계입니다.',
    sections: [
      section('계약', 'forkchoiceUpdated는 실행 헤드·safe·finalized 해시와 선택적인 페이로드 속성을 전달합니다. getPayload는 빌드된 페이로드를 회수하고 newPayload는 받은 페이로드의 실행 검증을 요청합니다.', a('Engine API 명세', 'src/engine/README.md'), a('Osaka 엔드포인트', 'src/engine/osaka.md')),
      section('양쪽 구현', 'Prysm은 JSON-RPC 호출자, Geth는 engine 네임스페이스의 서버입니다. 실제 메서드 버전은 포크에 따라 선택됩니다.', p('Prysm 호출자', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth 서버', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'fcu', kind: 'rules', title: 'forkchoiceUpdated', status: '명세 대조',
    summary: '합의 헤드 통지와 선택적인 실행 페이로드 빌드 요청입니다.',
    sections: [
      section('입출력', '입력에는 headBlockHash, safeBlockHash, finalizedBlockHash와 선택적인 payloadAttributes가 포함됩니다. 응답에는 실행 상태와 페이로드 빌드를 시작한 경우 payloadId가 포함될 수 있습니다.', a('Engine API', 'src/engine/README.md')),
      section('구현 경계', 'Prysm은 EngineCaller.ForkchoiceUpdated를 호출하고 Geth의 ConsensusAPI가 forkchoiceUpdated 내부 처리로 연결합니다.', p('Prysm 호출', 'beacon-chain/blockchain/execution_engine.go'), p('JSON-RPC 선택', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth 처리', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'getPayload', kind: 'rules', title: 'getPayload', status: '명세 대조',
    summary: 'payloadId로 Geth가 빌드한 실행 페이로드를 가져옵니다.',
    sections: [
      section('입출력', '선행 forkchoiceUpdated에서 받은 payloadId를 입력으로 사용합니다. 페이로드와 포크별 추가 데이터가 응답에 포함됩니다.', a('Engine API', 'src/engine/osaka.md')),
      section('구현 경계', 'Prysm은 슬롯에 따라 메서드를 고르고, Geth는 버전·포크 검사를 거쳐 캐시된 페이로드를 반환합니다.', p('Prysm GetPayload', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth GetPayload', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'newPayload', kind: 'rules', title: 'newPayload', status: '명세 대조',
    summary: '받은 실행 페이로드를 실행 클라이언트에 검증 요청합니다.',
    sections: [
      section('입출력', '실행 페이로드와 해당 포크에서 필요한 추가 인자를 전달하고 VALID, INVALID, SYNCING 등의 상태를 받습니다.', a('Engine API', 'src/engine/osaka.md')),
      section('구현 경계', 'Prysm의 호출자는 상태를 해석하고 Geth는 포크별 인자를 검사한 뒤 newPayload 내부 처리로 진입합니다.', p('Prysm NewPayload', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth NewPayload', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'geth', kind: 'geth', title: 'Geth', status: '구조 확인',
    summary: '노드, 네트워크, 트랜잭션 풀, EVM, 상태 저장과 Engine API를 조립하는 실행 클라이언트입니다.',
    sections: [
      section('시작', 'CLI가 노드 설정을 만들고 Ethereum 백엔드를 등록합니다.', g('CLI', 'cmd/geth/main.go'), g('노드 조립', 'cmd/geth/config.go'), g('백엔드', 'eth/backend.go')),
      section('핵심 영역', 'eth/catalyst가 합의 클라이언트 요청을 받고 core와 miner가 블록 처리 및 페이로드 빌드를 담당합니다.', g('Engine API', 'eth/catalyst/api.go'), g('블록 처리', 'core/blockchain.go'), g('페이로드 빌드', 'miner/miner.go')),
    ],
  },
  {
    id: 'txpool', kind: 'geth', title: 'txpool', status: '코드 경로 확인',
    summary: '실행 전에 트랜잭션을 검증하고 관리하는 영역입니다.',
    sections: [
      section('입력', 'JSON-RPC에서 디코딩된 트랜잭션은 TxPool.Add 경로를 통해 풀에 전달됩니다. 레거시·blob 등 하위 풀은 별도 제약을 적용합니다.', g('RPC 제출', 'internal/ethapi/api.go'), g('TxPool.Add', 'core/txpool/txpool.go')),
      section('다음 단계', '풀에 들어간 것과 블록에 포함되어 실행된 것은 다른 상태입니다. 블록 빌더와 StateProcessor가 실제 포함·실행을 결정합니다.', g('블록 빌더', 'miner/miner.go'), g('트랜잭션 실행', 'core/state_processor.go')),
    ],
  },
  {
    id: 'evm', kind: 'geth', title: 'EVM', status: '코드 경로 확인',
    summary: '트랜잭션 메시지와 계약 코드를 실행해 상태 변경을 계산합니다.',
    sections: [
      section('실행 경로', 'StateProcessor가 블록의 트랜잭션을 적용하고 EVM은 메시지 실행에 사용됩니다. 오류가 모든 경우에 동일한 블록 무효를 의미하지는 않습니다.', g('StateProcessor', 'core/state_processor.go'), g('EVM', 'core/vm/evm.go')),
      section('상태', '실행 중 계정·저장소 변경은 StateDB를 거쳐 반영됩니다. 합의 계층의 비콘 상태와 구별합니다.', g('StateDB', 'core/state/statedb.go'), e('Osaka 실행 규칙', 'src/ethereum/forks/osaka/fork.py')),
    ],
  },
  {
    id: 'payload', kind: 'geth', title: '페이로드 생성', status: '코드 경로 확인',
    summary: '합의 계층의 요청에 맞춰 실행 블록 후보를 빌드합니다.',
    sections: [
      section('요청', 'payloadAttributes가 있는 forkchoiceUpdated가 빌드의 시작점입니다. Geth는 miner.BuildPayload에 빌드를 위임하고 payloadId로 후보를 식별합니다.', g('forkchoiceUpdated', 'eth/catalyst/api.go'), g('BuildPayload', 'miner/miner.go')),
      section('회수', 'Prysm은 payloadId로 getPayload를 호출해 후보를 받아 비콘 블록 구성에 사용합니다. 빌드 실패나 기한 문제는 별도 검증이 필요합니다.', p('Prysm 제안', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), g('getPayload', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'storage', kind: 'geth', title: '실행 상태 저장', status: '구조 확인',
    summary: '계정 상태와 체인 데이터를 DB·Trie 계층으로 영속화합니다.',
    sections: [
      section('레이어', 'StateDB가 실행 중 상태를 제공하고 rawdb와 ethdb가 체인 데이터를 다룹니다. Trie와 triedb는 상태 자료구조와 저장 계층입니다.', g('StateDB', 'core/state/statedb.go'), g('rawdb', 'core/rawdb/database.go'), g('triedb', 'triedb/database.go')),
    ],
  },
  {
    id: 'state', kind: 'geth', title: '계정 상태', status: '코드 경로 확인',
    summary: '실행 계층의 계정 잔액·nonce·코드·저장소를 조회하고 갱신합니다.',
    sections: [
      section('StateDB', 'Geth의 StateDB는 실행 중 변경을 추적합니다. 비콘 검증자 상태는 Prysm의 별도 상태 모델에 있습니다.', g('StateDB', 'core/state/statedb.go'), p('비콘 상태', 'beacon-chain/state/state-native/beacon_state.go')),
    ],
  },
  {
    id: 'trie', kind: 'geth', title: 'Trie', status: '구조 확인',
    summary: '실행 상태의 루트 계산과 노드 관리를 담당하는 자료구조입니다.',
    sections: [
      section('구조', 'Geth의 trie와 triedb를 구분해 분석합니다. StateDB의 값 변경이 즉시 디스크 기록과 같지는 않습니다.', g('Trie', 'trie/trie.go'), g('Trie DB', 'triedb/database.go')),
    ],
  },
  {
    id: 'db', kind: 'geth', title: 'DB', status: '구조 확인',
    summary: '체인·상태 데이터가 저장되는 백엔드와 접근 계층입니다.',
    sections: [
      section('접근', 'ethdb 인터페이스와 rawdb의 키·레코드 접근을 출발점으로 봅니다. 실제 백엔드와 고대 데이터 저장은 별도 하위 분석 대상입니다.', g('ethdb 인터페이스', 'ethdb/database.go'), g('rawdb 접근', 'core/rawdb/accessors_chain.go')),
    ],
  },
];

export const flows: AnalysisEntry[] = [
  {
    id: 'block-proposal', kind: 'flows', title: '블록 제안', status: '코드 추적',
    summary: '검증자 임무에서 실행 페이로드를 받아 서명된 비콘 블록을 제안하는 경로입니다.',
    sections: [
      trace('1. 임무와 요청', 'validator는 슬롯 0을 건너뛰고 RANDAO reveal에 서명합니다. BeaconBlock 요청에는 slot·randaoReveal·graffiti·builderConfig가 들어갑니다. beacon node는 동기화 중이거나 optimistic 상태일 때 블록 생성을 거절합니다.', [
        { label: '입력', value: 'slot, validator 공개키' },
        { label: '출력', value: 'BeaconBlock 요청 또는 제안 중단' },
        { label: '중단 조건', value: 'RANDAO 서명 실패, beacon node 동기화·optimistic 상태' },
      ], at(p('Prysm ProposeBlock', 'validator/client/propose.go'), 48), at(p('Prysm GetBeaconBlock', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go'), 55)),
      trace('2. 비콘 블록 구성', 'GetBeaconBlock은 부모 상태와 제안자 인덱스를 구하고 BuildBlockParallel로 진행합니다. Fulu 경로의 buildBlockFulu는 합의 필드 구성과 로컬 실행 페이로드 조회를 진행합니다. 로컬 결과와 builder 입찰을 비교하는 별도 분기가 있습니다.', [
        { label: '입력', value: '부모 비콘 상태, 제안 슬롯, RANDAO reveal' },
        { label: '출력', value: '합의 필드와 실행 데이터가 포함된 서명 전 블록' },
        { label: '분기', value: '로컬 페이로드와 builder 입찰, builder 건너뛰기' },
      ], at(p('GetBeaconBlock', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go'), 55), at(p('buildBlockFulu', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go'), 251)),
      trace('3. payloadId 캐시와 빌드 요청', 'getLocalPayloadFromEngine은 slot·parentRoot·parentFull로 payloadId 캐시를 조회합니다. 캐시 적중 시 바로 getPayload를 호출합니다. 캐시가 없거나 그 조회가 기한을 넘기면 head·safe·finalized 실행 해시 및 Fulu용 PayloadAttributesV3를 구성해 forkchoiceUpdatedV3를 호출합니다.', [
        { label: '입력', value: 'slot, parentRoot, 부모 상태, fee recipient 설정' },
        { label: '출력', value: 'payloadId 또는 실행 페이로드' },
        { label: '분기', value: '캐시 적중, 캐시 미스, 캐시 조회 시간 초과, 다른 조회 오류' },
      ], at(p('Prysm 캐시·속성 구성', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), 63), at(p('Fulu Engine 메서드 선택', 'beacon-chain/execution/engine_jsonrpc.go'), 202)),
      trace('4. Geth 후보 생성', 'Geth forkchoiceUpdated는 헤드가 알려졌는지 확인하고 체인 헤드를 갱신한 뒤 payloadAttributes를 검증합니다. 동일한 빌드가 이미 있으면 기존 payloadId를 돌려줍니다. 새 빌드라면 miner는 트랜잭션이 없는 초기 후보를 먼저 만들고 백그라운드에서 트랜잭션 포함 후보를 갱신합니다.', [
        { label: '입력', value: 'ForkchoiceState, PayloadAttributesV3' },
        { label: '출력', value: 'PayloadStatus와 payloadId' },
        { label: '분기', value: '알 수 없는 헤드 → SYNCING, 기존 빌드 재사용, 빌드 실패' },
      ], at(g('Geth forkchoiceUpdated', 'eth/catalyst/api.go'), 277), at(g('BuildPayload 호출', 'eth/catalyst/api.go'), 429), at(g('초기·백그라운드 후보', 'miner/payload_building.go'), 265)),
      trace('5. 후보 회수', 'Prysm은 Fulu 슬롯에서 getPayloadV5를 사용합니다. Geth는 payloadId와 포크를 확인하고 저장된 후보를 반환합니다. 실제 후보는 조회 시점에 따라 트랜잭션을 포함한 버전 또는 초기 빈 버전일 수 있습니다.', [
        { label: '입력', value: 'payloadId, 제안 슬롯' },
        { label: '출력', value: '실행 페이로드와 포크별 추가 데이터' },
        { label: '실패 조건', value: '알 수 없는 payloadId, 허용되지 않은 포크·버전' },
      ], at(p('Prysm getPayload 버전 선택', 'beacon-chain/execution/engine_jsonrpc.go'), 280), at(g('Geth getPayload', 'eth/catalyst/api.go'), 568), at(g('후보 Resolve', 'miner/payload_building.go'), 177)),
      trace('6. 서명과 제출', 'beacon node가 돌려준 블록의 슬롯이 임무 슬롯과 일치하는지 확인한 뒤 validator가 서명합니다. slashing protection 검사를 통과해야 ProposeBeaconBlock을 호출합니다. Fulu 블록은 데이터 컬럼 관련 부가 데이터를 함께 묶는 경로가 있습니다.', [
        { label: '입력', value: '서명 전 비콘 블록, validator 키' },
        { label: '출력', value: '서명된 블록 제출과 블록 루트 응답' },
        { label: '중단 조건', value: '슬롯 불일치, 서명 실패, slashing protection 실패' },
      ], at(p('서명·보호 검사·제출', 'validator/client/propose.go'), 112), at(p('블록 제출 RPC', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go'), 307)),
      section('검증 범위', '이 추적은 고정된 소스의 Fulu 로컬 실행 클라이언트 경로와 주요 분기를 읽어 확인한 결과입니다. builder 입찰 선택, 시간 초과, 재구성된 blob·data column 처리, 실제 두 프로세스 간 메시지 실행 재현은 별도 분석 대상입니다.', p('Prysm 제안 테스트', 'validator/client/propose_test.go'), g('Geth Engine API 테스트', 'eth/catalyst/api_test.go')),
    ],
  },
  {
    id: 'block-import', kind: 'flows', title: '블록 수신·검증', status: '코드 추적',
    summary: '받은 비콘 블록의 합의 상태 전이와 실행 페이로드 검증 경로입니다.',
    sections: [
      trace('1. 수신과 중복 검사', 'ReceiveBlock은 서명된 비콘 블록·루트·데이터 가용성 검사기를 받습니다. 블랙리스트, 이미 forkchoice에 있는 블록, 동시 처리 중인 블록을 먼저 걸러낸 뒤 부모의 사전 상태를 읽습니다.', [
        { label: '입력', value: 'signed beacon block, blockRoot, AvailabilityChecker' },
        { label: '출력', value: '읽기 전용 블록과 preState 또는 조기 종료' },
        { label: '중단 조건', value: '블랙리스트, 블록 복사 실패, preState 조회 실패' },
      ], at(p('ReceiveBlock', 'beacon-chain/blockchain/receive_block.go'), 74)),
      trace('2. 합의·실행 병렬 검사', 'Fulu 경로에서 validateExecutionAndConsensus는 합의 상태 전이와 실행 페이로드 검증을 각각 goroutine으로 시작하고 둘 다 끝난 후 결과를 사용합니다. 명세는 실행 검증을 상태 전이의 추상 동작으로 설명하지만 Prysm 구현은 이를 병렬 작업으로 나눕니다.', [
        { label: '입력', value: 'preState, 받은 블록' },
        { label: '출력', value: 'postState, isValidPayload, error' },
        { label: '중단 조건', value: '합의 전이 오류 또는 실행 검증 오류' },
      ], at(p('병렬 검증', 'beacon-chain/blockchain/receive_block.go'), 220), at(p('상태 전이', 'beacon-chain/blockchain/receive_block.go'), 566), at(c('Fulu process_block', 'specs/fulu/beacon-chain.md'), 94)),
      trace('3. Engine API 응답 해석', 'Fulu 실행 페이로드에는 versioned hashes, parent beacon block root, execution requests가 준비됩니다. Prysm은 newPayloadV4를 호출하고 VALID는 검증 완료, ACCEPTED·SYNCING은 optimistic 상태, INVALID는 lastValidHash를 포함한 무효 블록으로 해석합니다.', [
        { label: '입력', value: '실행 페이로드, versioned hashes, parent root, execution requests' },
        { label: '출력', value: '실행 검증 여부 또는 무효·예상 밖 오류' },
        { label: '상태', value: 'VALID / ACCEPTED·SYNCING / INVALID' },
      ], at(p('Prysm 호출과 분기', 'beacon-chain/blockchain/execution_engine.go'), 216), at(p('Prysm JSON-RPC 메서드', 'beacon-chain/execution/engine_jsonrpc.go'), 122), at(g('Geth newPayloadV4', 'eth/catalyst/api.go'), 875)),
      trace('4. Geth 실행·지연', 'Geth는 payload를 블록으로 변환합니다. 이미 가진 블록은 VALID, 부모가 없거나 snap 동기화 조건이면 SYNCING, 부모 상태가 없으면 ACCEPTED를 돌려줄 수 있습니다. 조건이 충족되면 InsertBlockWithoutSetHead로 실행 검증하고, 성공해도 이 호출 자체가 실행 체인 헤드를 바꾸지는 않습니다.', [
        { label: '입력', value: 'Engine API의 실행 페이로드와 포크별 인자' },
        { label: '출력', value: 'VALID, ACCEPTED, SYNCING, INVALID 등' },
        { label: '상태 변화', value: '검증한 실행 블록 저장. 정규 헤드 갱신은 별도 forkchoiceUpdated 경로' },
      ], at(g('Geth newPayload', 'eth/catalyst/api.go'), 947), at(g('지연 import', 'eth/catalyst/api.go'), 1116)),
      trace('5. 가용성·저장·헤드', 'Prysm은 합의·실행 결과를 받은 후 데이터 가용성을 확인합니다. 그 뒤 postState 정보를 저장하고 forkchoice 잠금 아래 노드 삽입·투표 반영·헤드 계산을 수행합니다. 받은 블록이 새 헤드가 아니면 FCU를 보내지 않고 종료하며, 새 헤드라면 실행 클라이언트에 forkchoiceUpdated를 보냅니다.', [
        { label: '입력', value: 'postState, isValidPayload, 데이터 가용성 결과' },
        { label: '출력', value: 'forkchoice 저장, 선택된 headRoot, 필요 시 FCU' },
        { label: '중단 조건', value: 'DA 실패, postState 저장 실패, forkchoice 삽입 실패' },
      ], at(p('ReceiveBlock 후반', 'beacon-chain/blockchain/receive_block.go'), 110), at(p('postBlockProcess', 'beacon-chain/blockchain/process_block.go'), 63)),
      section('검증 범위', 'Fulu 단일 수신 경로를 추적했습니다. 배치 수신, 초기 동기화, Gloas의 별도 실행 페이로드 envelope 경로는 여기에 섞지 않았습니다. 소스에 있는 기존 테스트는 참고했지만 두 클라이언트를 함께 실행해 재현하지는 않았습니다.', p('Prysm 수신 테스트', 'beacon-chain/blockchain/receive_block_test.go'), p('Engine 상태 테스트', 'beacon-chain/blockchain/process_block_test.go'), g('Geth Engine 테스트', 'eth/catalyst/api_test.go')),
    ],
  },
  {
    id: 'transaction-execution', kind: 'flows', title: '트랜잭션 실행', status: '코드 추적',
    summary: 'Geth의 RPC 제출부터 풀, 블록 포함, EVM·상태 갱신까지의 경로입니다.',
    sections: [
      trace('1. RPC 제출', 'SendRawTransaction은 서명된 바이트를 디코딩합니다. SubmitTransaction은 수수료 상한과 replay protection을 확인한 뒤 EthAPIBackend.SendTx로 전달합니다. 로컬 트랜잭션 추적기가 켜져 있으면 일시적 풀 거절을 추후 재제출 대상으로 보관할 수 있어 RPC 해시 반환을 즉시 풀 수용과 동일시하면 안 됩니다.', [
        { label: '입력', value: '서명된 트랜잭션 바이트' },
        { label: '출력', value: '트랜잭션 해시 또는 제출 오류' },
        { label: '분기', value: '디코딩 실패, 수수료 상한·서명 보호 오류, 일시적 풀 거절' },
      ], at(g('SendRawTransaction', 'internal/ethapi/api.go'), 1764), at(g('SubmitTransaction', 'internal/ethapi/api.go'), 1666), at(g('EthAPIBackend.SendTx', 'eth/api_backend.go'), 361)),
      trace('2. 풀과 블록 후보', 'TxPool.Add는 트랜잭션을 받아들이는 하위 풀을 찾고 각 풀의 오류를 되돌립니다. 이후 miner.fillTransactions는 base fee·blob fee 등으로 pending 후보를 걸러 가격·nonce 순서로 블록에 담으려 합니다. 풀에 존재하는 모든 트랜잭션이 후보 블록에 들어가는 것은 아닙니다.', [
        { label: '입력', value: '검증된 트랜잭션과 현재 헤더의 수수료 조건' },
        { label: '출력', value: '하위 풀 상태와 선택된 블록 후보 트랜잭션' },
        { label: '분기', value: '지원하지 않는 트랜잭션 타입, 수수료·gas 필터, nonce·가격 순서' },
      ], at(g('TxPool.Add', 'core/txpool/txpool.go'), 326), at(g('miner.fillTransactions', 'miner/worker.go'), 600)),
      trace('3. 블록 실행', 'StateProcessor.Process는 실행 조건에 따라 순차 또는 병렬 경로를 택합니다. 순차 경로에서는 부모 헤더를 읽고 EVM을 만든 뒤 각 트랜잭션을 메시지로 변환해 applyTransactionWithEVM을 호출합니다. 블록 전후 시스템 호출과 인출 처리도 트랜잭션 루프와 별도로 수행합니다.', [
        { label: '입력', value: '블록, 부모 상태, 체인 설정' },
        { label: '출력', value: '영수증·로그·gas 사용량·실행 요청' },
        { label: '중단 조건', value: '부모 헤더 누락, 메시지 변환 또는 트랜잭션 적용 오류' },
      ], at(g('StateProcessor.Process', 'core/state_processor.go'), 69), at(g('병렬 실행', 'core/state_processor_parallel.go'), 1), e('Osaka 상태 전이', 'src/ethereum/forks/osaka/fork.py')),
      trace('4. EVM 결과와 영수증', 'applyTransactionWithEVM은 ApplyMessage 결과를 StateDB에 확정하고 영수증을 만듭니다. EVM 실행 결과의 Failed는 실패 상태 영수증으로 남을 수 있지만, 적용 함수가 오류를 반환하면 블록 처리 자체가 중단됩니다. 이 둘은 서로 다른 실패입니다.', [
        { label: '입력', value: '트랜잭션 메시지, EVM, StateDB, gas pool' },
        { label: '출력', value: '영수증 상태·로그·gas 사용량과 상태 변화' },
        { label: '구별', value: '계약 실행 실패 영수증과 블록을 무효화하는 적용 오류' },
      ], at(g('ApplyMessage', 'core/state_transition.go'), 399), at(g('applyTransactionWithEVM', 'core/state_processor.go'), 270), at(g('영수증 상태', 'core/state_processor.go'), 319)),
      section('검증 범위', 'RPC 제출부터 순차 블록 실행까지의 코드 경로와 병렬 경로 선택 조건을 확인했습니다. 실제 트랜잭션 하나의 opcode 추적, 병렬 충돌 처리, Osaka 가스 규칙의 수치 비교는 별도 분석이 필요합니다.', g('블록 처리 테스트', 'core/state_processor_test.go'), g('트랜잭션 풀 테스트', 'core/txpool/legacypool/legacypool_test.go')),
    ],
  },
  {
    id: 'fork-choice', kind: 'flows', title: '포크 선택·헤드 통지', status: '코드 추적',
    summary: 'Prysm의 비콘 헤드 선택이 Geth의 실행 헤드 갱신으로 이어지는 경로입니다.',
    sections: [
      trace('1. 비콘 노드와 투표', '새 블록은 forkchoice 저장소에 삽입됩니다. attestation은 수신 즉시 모두 헤드 가중치에 반영되는 것이 아니라, 처리 가능한 시점에 각 검증자의 최신 투표로 등록됩니다. Prysm은 같은 epoch의 후속 투표보다 더 높은 target epoch의 투표를 최신 메시지로 채택합니다.', [
        { label: '입력', value: '블록 루트, 검증자 인덱스, attestation 슬롯' },
        { label: '상태 변화', value: 'forkchoice 노드와 validator별 최신 투표' },
        { label: '시점', value: 'attestation 슬롯 이후에 포크 선택용 투표 처리' },
      ], at(p('InsertNode·ProcessAttestation', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go'), 88), at(p('attestation 처리 시점', 'beacon-chain/blockchain/receive_attestation.go'), 231), c('포크 선택 명세', 'specs/phase0/fork-choice.md')),
      trace('2. 합의 헤드 계산', 'ForkChoice.Head는 검증자 잔액과 proposer boost를 갱신하고 블록 트리의 가중치·최선 후손을 계산해 비콘 블록 루트를 돌려줍니다. 블록을 수신했을 때와 attestation을 처리했을 때 모두 헤드 갱신 경로가 있지만, 시점과 입력은 다릅니다.', [
        { label: '입력', value: '최신 투표, 검증자 잔액, 정당화·최종화 체크포인트' },
        { label: '출력', value: '선택된 비콘 블록 루트' },
        { label: '구별', value: '비콘 블록 루트와 실행 페이로드 블록 해시는 다른 식별자' },
      ], at(p('ForkChoice.Head', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go'), 56), at(p('UpdateHead', 'beacon-chain/blockchain/receive_attestation.go'), 153)),
      trace('3. 실행 헤드 통지', 'Prysm은 선택된 비콘 헤드에서 실행 페이로드의 blockHash를 꺼내고 safe·finalized 실행 해시와 함께 forkchoiceUpdated를 호출합니다. 새 헤드가 아니고 페이로드 속성도 없으면 FCU를 생략할 수 있습니다. 블록 수신 후 헤드가 아닌 블록도 FCU를 보내지 않습니다.', [
        { label: '입력', value: '선택된 비콘 헤드와 실행 페이로드 헤더' },
        { label: '출력', value: 'headBlockHash·safeBlockHash·finalizedBlockHash' },
        { label: '분기', value: '헤드 불변·속성 없음, 수신 블록이 비정규 헤드' },
      ], at(p('notifyForkchoiceUpdate', 'beacon-chain/blockchain/execution_engine.go'), 45), at(p('sendFCU', 'beacon-chain/blockchain/forkchoice_update_execution.go'), 61), at(p('postBlockProcess', 'beacon-chain/blockchain/process_block.go'), 63)),
      trace('4. Geth 정규 체인 갱신', 'Geth는 전달받은 headBlockHash가 로컬에 없으면 동기화를 시도하며 SYNCING을 반환할 수 있습니다. 알려진 블록이면 SetCanonical로 정규 실행 헤드를 이동시키고 safe·finalized 헤더를 갱신합니다. payloadAttributes가 있을 때만 새 실행 페이로드 빌드를 시작합니다.', [
        { label: '입력', value: 'ForkchoiceState, 선택적 payloadAttributes' },
        { label: '출력', value: 'PayloadStatus와 선택적 payloadId' },
        { label: '분기', value: '알 수 없는 실행 헤드 → 동기화, 무효 조상 → INVALID, 알려진 헤드 → 정규화' },
      ], at(g('Geth forkchoiceUpdated', 'eth/catalyst/api.go'), 277), at(g('SetCanonical', 'core/blockchain.go'), 2898)),
      section('검증 범위', 'Fulu의 일반 비콘 헤드 경로를 추적했습니다. Gloas의 payload envelope·builder 투표는 현재 메인넷 경로에서 제외했습니다. 재구성되는 모든 투표 가중치와 proposer boost 수식을 명세 테스트로 재현하는 작업은 남아 있습니다.', p('Prysm forkchoice 테스트', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice_test.go'), g('Geth FCU 테스트', 'eth/catalyst/api_test.go')),
    ],
  },
  {
    id: 'sync', kind: 'flows', title: '동기화', status: '코드 추적',
    summary: 'Prysm의 비콘 체인 동기화와 Geth의 실행 데이터 동기화를 나눠 봅니다.',
    sections: [
      trace('1. Prysm 초기 동기화 시작', '시계·검증기 초기화가 끝나고 동기화가 필요한 경우 최소 피어 수를 기다립니다. 기원 체크포인트의 sidecar를 확보한 다음 roundRobinSync를 시작합니다. 피어 요구 수가 0이거나 이미 헤드 슬롯에 도달했으면 일반 동기화로 바로 전환합니다.', [
        { label: '입력', value: '기원 상태, 현재 슬롯, 피어, 체크포인트' },
        { label: '출력', value: '초기 동기화 시작 또는 Synced 표시' },
        { label: '분기', value: '피어 0개 설정·제네시스 이전·이미 최신 슬롯' },
      ], at(p('InitialSync.Start', 'beacon-chain/sync/initial-sync/service.go'), 136)),
      trace('2. 비콘 블록 수집·처리', 'roundRobinSync는 먼저 알려진 최종화 에폭까지, 이어 비최종화 헤드까지 블록 큐를 사용합니다. 수집 블록은 중복 여부와 부모 존재를 확인한 후 블록 수신 함수로 넘깁니다. Fulu의 data column sidecar도 큐와 처리 경로에 포함됩니다.', [
        { label: '입력', value: '피어의 슬롯 범위, 블록·sidecar' },
        { label: '출력', value: '검증·저장된 비콘 블록과 갱신된 헤드 슬롯' },
        { label: '분기', value: '중복 블록·부모 부재·sidecar 처리 실패' },
      ], at(p('roundRobinSync', 'beacon-chain/sync/initial-sync/round_robin.go'), 44), at(p('processBlock', 'beacon-chain/sync/initial-sync/round_robin.go'), 368)),
      trace('3. Geth 실행 체인 동기화', 'Prysm이 forkchoiceUpdated로 알린 실행 헤드가 Geth에 없으면 Geth는 헤더를 찾고 BeaconSync를 시작하며 SYNCING을 반환합니다. 다운로더는 skeleton 헤더를 기준으로 공통 조상을 찾고, 헤더·본문·영수증을 병렬로 받습니다. Snap 모드라면 pivot 상태 동기화도 함께 진행합니다.', [
        { label: '입력', value: '합의 클라이언트가 알린 실행 head·finalized 해시' },
        { label: '출력', value: '다운로더 작업 시작과 SYNCING 상태' },
        { label: '분기', value: '알 수 없는 헤더·Full/Snap 모드·pivot 재조정' },
      ], at(g('forkchoiceUpdated', 'eth/catalyst/api.go'), 277), at(g('BeaconSync', 'eth/downloader/beaconsync.go'), 135), at(g('syncToHead', 'eth/downloader/downloader.go'), 466)),
      trace('4. 미완료 실행 검증과 합류', 'Geth가 실행 상태를 아직 갖추지 못했다면 새 페이로드를 즉시 가져오지 않고 동기화 경로를 연장하며 SYNCING을 돌려줄 수 있습니다. Prysm은 이를 실행 검증 미완료로 취급하는 optimistic 경로를 갖습니다. 합의 블록을 받았다는 사실과 실행 페이로드가 VALID로 확인됐다는 사실을 구분해야 합니다.', [
        { label: '입력', value: 'newPayload 또는 forkchoiceUpdated 응답' },
        { label: '출력', value: 'VALID 대기 또는 optimistic 상태' },
        { label: '분기', value: 'SYNCING·ACCEPTED·INVALID·VALID' },
      ], at(g('delayPayloadImport', 'eth/catalyst/api.go'), 1116), at(p('notifyNewPayload', 'beacon-chain/blockchain/execution_engine.go'), 216)),
      section('검증 범위', '초기 동기화와 Engine API 합류 경로를 고정 버전 소스에서 추적했습니다. 실제 피어 장애, 재구성, 대규모 상태 동기화 시간과 복구는 실행 환경에서 재현하지 않았습니다.', p('Prysm 초기 동기화 테스트', 'beacon-chain/sync/initial-sync/round_robin_test.go'), g('Geth 다운로더 테스트', 'eth/downloader/downloader_test.go')),
    ],
  },
  {
    id: 'attestation-finality', kind: 'flows', title: 'Attestation·finality', status: '코드 추적',
    summary: '검증자 투표가 포크 선택과 에폭별 정당화·최종화에 기여하는 경로입니다.',
    sections: [
      trace('1. 검증자 투표 생성', '검증자 클라이언트는 배정된 위원회와 슬롯의 attestation 데이터를 받아 서명합니다. source·target 에폭을 기록하는 slashing protection 검사를 통과하면 Electra 이후 형식인 SingleAttestation을 비콘 노드에 제출합니다.', [
        { label: '입력', value: 'slot·validator duty·attestation data' },
        { label: '출력', value: '서명된 SingleAttestation 제출' },
        { label: '분기', value: '위원회 부재·슬롯/target 불일치·slashing protection 실패' },
      ], at(p('SubmitAttestation', 'validator/client/attest.go'), 33), at(p('slashing protection·제출', 'validator/client/attest.go'), 130)),
      trace('2. 포크 선택 투표 반영', 'Prysm은 투표를 풀에서 가져오되 attestation 슬롯의 다음 슬롯이 되어야 처리합니다. 가리키는 블록과 상태가 존재하는지 확인하고 OnAttestation으로 전달합니다. 포크 선택 저장소는 유효한 최신 투표를 기록하고 헤드 계산 시 가중치를 반영합니다.', [
        { label: '입력', value: 'attestation pool의 투표, 알려진 비콘 블록·상태' },
        { label: '출력', value: 'forkchoice 최신 투표와 선택 헤드 갱신 가능성' },
        { label: '분기', value: '아직 다음 슬롯 전·블록/상태 부재·checkpoint 불일치' },
      ], at(p('processAttestations', 'beacon-chain/blockchain/receive_attestation.go'), 223), at(p('OnAttestation', 'beacon-chain/blockchain/process_attestation.go'), 42), at(p('ProcessAttestation', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go'), 88)),
      trace('3. 에폭 경계의 정당화·최종화', '에폭 전이에서 참여 잔액을 집계합니다. 현재·이전 에폭 target에 참여한 잔액이 활성 잔액의 2/3 이상이면 justification bits를 설정하고, 연속된 비트 패턴과 기존 체크포인트 관계로 finalized checkpoint를 계산합니다. 개별 투표 한 건이 즉시 최종화하는 구조가 아닙니다.', [
        { label: '입력', value: '에폭별 target 참여 잔액·활성 잔액·기존 checkpoint' },
        { label: '출력', value: 'justified/finalized checkpoint와 justification bits' },
        { label: '분기', value: '2/3 미달·연속 비트 패턴 불일치' },
      ], at(p('에폭 전이 호출', 'beacon-chain/core/transition/transition.go'), 577), at(p('ProcessJustificationAndFinalizationPreCompute', 'beacon-chain/core/epoch/precompute/justification_finalization.go'), 57), at(p('computeCheckpoints', 'beacon-chain/core/epoch/precompute/justification_finalization.go'), 153)),
      trace('4. 최종화 체크포인트 저장', '블록 수신 후 forkchoice의 finalized epoch이 전진하면 Prysm은 체크포인트를 데이터베이스에 저장합니다. 해당 루트가 실행 검증 완료 상태일 때만 last validated checkpoint를 갱신합니다. 저장 후 오래된 상태의 cold 이동을 비동기로 시작합니다.', [
        { label: '입력', value: 'post-state와 forkchoice finalized checkpoint' },
        { label: '출력', value: 'finalized checkpoint DB 기록, 조건부 last validated 기록' },
        { label: '분기', value: '기존 epoch 이하·optimistic 루트' },
      ], at(p('updateFinalizationOnBlock', 'beacon-chain/blockchain/receive_block.go'), 603), at(p('updateFinalized', 'beacon-chain/blockchain/process_block_helpers.go'), 318)),
      section('검증 범위', '투표 생성, forkchoice 반영, FFG 체크포인트 계산·저장까지 정적 호출 경로를 추적했습니다. 네트워크 집계, 무효 서명 전체 검증 조건, 다양한 참여율의 실제 최종화 지연은 별도 재현이 필요합니다.', p('Prysm finality 테스트', 'beacon-chain/core/epoch/precompute/justification_finalization_test.go'), c('Fulu 합의 명세', 'specs/fulu/beacon-chain.md')),
    ],
  },
];

export const allAnalysis = [...entries, ...flows];

export const analysisHref = (entry: AnalysisEntry) => `/ethereum/${entry.kind}/${entry.id}`;

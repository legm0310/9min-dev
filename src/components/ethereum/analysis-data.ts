// 고정된 명세와 Geth·Prysm 소스에 근거한 Atlas 분석 항목을 정의한다.

export type AnalysisKind = 'rules' | 'geth' | 'prysm' | 'flows';
export type AnalysisStatus = '명세 대조' | '코드 경로 확인' | '구조 확인';

export interface SourceRef {
  label: string;
  url: string;
}

export interface AnalysisSection {
  title: string;
  body: string;
  sources: SourceRef[];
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

const section = (title: string, body: string, ...sources: SourceRef[]): AnalysisSection => ({ title, body, sources });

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
    id: 'block-proposal', kind: 'flows', title: '블록 제안', status: '코드 경로 확인',
    summary: '검증자 임무에서 실행 페이로드를 받아 서명된 비콘 블록을 제안하는 경로입니다.',
    sections: [
      section('1. 검증자 임무와 블록 요청', 'validator는 슬롯 0을 건너뛰고 RANDAO reveal에 서명한 뒤 BeaconBlock 요청에 slot·randaoReveal·graffiti·builderConfig를 담습니다. beacon node의 GetBeaconBlock은 동기화 중이거나 optimistic 상태이면 제안을 거절합니다.', p('ProposeBlock', 'validator/client/propose.go'), p('GetBeaconBlock', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go')),
      section('2. 실행 페이로드 빌드', '기본 로컬 EL 경로에서 Prysm은 먼저 slot·parentRoot의 payloadId 캐시를 확인합니다. 캐시가 없거나 조회가 기한을 넘기면 parent hash와 safe·finalized hash, timestamp·prevRandao·fee recipient·withdrawals 등을 준비해 forkchoiceUpdated를 호출합니다. Geth는 헤드와 속성을 검사하고 miner.BuildPayload로 후보를 만듭니다. 캐시 적중 시 이 빌드 요청을 다시 하지 않습니다.', p('Prysm 캐시·속성', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), p('Prysm JSON-RPC', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth forkchoiceUpdated', 'eth/catalyst/api.go'), g('Geth 빌더', 'miner/miner.go')),
      section('3. 회수와 제안', 'Prysm은 payloadId로 getPayload를 호출합니다. Geth는 해당 후보가 없으면 UnknownPayload, 포크·버전이 맞지 않으면 UnsupportedFork를 반환합니다. 받은 페이로드는 비콘 블록 구성에 쓰이고 validator는 반환된 블록의 슬롯을 확인한 뒤 서명하고 slashing protection 검사 후 제출합니다.', p('Prysm 회수', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), g('Geth 회수', 'eth/catalyst/api.go'), p('서명·보호 검사', 'validator/client/propose.go')),
      section('다른 경로와 상태', '이 설명은 로컬 실행 클라이언트에서 페이로드를 받는 Fulu 경로를 중심으로 합니다. builder 선택, 제안 기한 초과, 실행 헤드 미확보, optimistic 상태에서는 분기하거나 중단됩니다. 각 분기의 실행 재현은 아직 완료하지 않았습니다.', p('제안 경로', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer.go'), p('실행 페이로드 경로', 'beacon-chain/rpc/prysm/v1alpha1/validator/proposer_execution_payload.go'), a('Engine API', 'src/engine/osaka.md')),
    ],
  },
  {
    id: 'block-import', kind: 'flows', title: '블록 수신·검증', status: '코드 경로 확인',
    summary: '받은 비콘 블록의 합의 상태 전이와 실행 페이로드 검증 경로입니다.',
    sections: [
      section('수신', 'Prysm ReceiveBlock은 서명 블록, 루트, 가용성 검사기를 받습니다. 상태 전이와 검증을 거쳐 forkchoice와 저장 경로에 반영합니다.', p('ReceiveBlock', 'beacon-chain/blockchain/receive_block.go'), p('상태 전이', 'beacon-chain/core/transition/transition.go')),
      section('실행 검증', '실행 페이로드는 Engine API newPayload로 Geth에 전달됩니다. Geth는 포크별 인자를 확인하고 블록 처리 결과를 VALID·INVALID·SYNCING 등으로 반환할 수 있습니다. Prysm은 optimistic 상태를 별도로 다룹니다.', p('Prysm Engine 호출', 'beacon-chain/execution/engine_jsonrpc.go'), g('Geth NewPayload', 'eth/catalyst/api.go'), p('실행 상태 처리', 'beacon-chain/blockchain/execution_engine.go')),
    ],
  },
  {
    id: 'transaction-execution', kind: 'flows', title: '트랜잭션 실행', status: '코드 경로 확인',
    summary: 'Geth의 RPC 제출부터 풀, 블록 포함, EVM·상태 갱신까지의 경로입니다.',
    sections: [
      section('제출과 대기', 'eth_sendRawTransaction 경로는 트랜잭션을 디코딩해 txpool로 보냅니다. 풀 수용은 블록 포함이나 성공 실행을 보장하지 않습니다.', g('RPC', 'internal/ethapi/api.go'), g('TxPool', 'core/txpool/txpool.go')),
      section('블록 실행', '페이로드 빌드 또는 블록 검증 중 StateProcessor가 트랜잭션을 처리하고 EVM과 StateDB를 사용합니다. 영수증과 상태 변경은 블록 처리 결과에서 확인합니다.', g('StateProcessor', 'core/state_processor.go'), g('EVM', 'core/vm/evm.go'), g('StateDB', 'core/state/statedb.go'), e('실행 명세', 'src/ethereum/forks/osaka/fork.py')),
    ],
  },
  {
    id: 'fork-choice', kind: 'flows', title: '포크 선택·헤드 통지', status: '코드 경로 확인',
    summary: 'Prysm의 비콘 헤드 선택이 Geth의 실행 헤드 갱신으로 이어지는 경로입니다.',
    sections: [
      section('합의 헤드', 'Prysm의 forkchoice 저장소는 투표와 체크포인트를 바탕으로 비콘 헤드를 계산합니다. 이것은 Geth가 자체적으로 비콘 포크 선택을 한다는 뜻이 아닙니다.', c('포크 선택 명세', 'specs/phase0/fork-choice.md'), p('Prysm 구현', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go')),
      section('실행 헤드', '선택한 비콘 헤드의 실행 페이로드 해시와 safe·finalized 해시를 forkchoiceUpdated로 전달합니다. Geth는 이를 실행 체인 헤드 처리에 사용합니다.', p('헤드 통지', 'beacon-chain/blockchain/execution_engine.go'), g('Geth 처리', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'sync', kind: 'flows', title: '동기화', status: '구조 확인',
    summary: 'Prysm의 비콘 체인 동기화와 Geth의 실행 데이터 동기화를 나눠 봅니다.',
    sections: [
      section('두 동기화', 'Prysm은 합의 블록·상태를, Geth는 실행 체인·상태를 각자의 네트워크와 저장소를 통해 동기화합니다. 하나의 공통 파이프라인으로 합치지 않습니다.', p('Prysm 초기 동기화', 'beacon-chain/sync/initial-sync/service.go'), g('Geth 다운로더', 'eth/downloader/downloader.go')),
      section('연결 조건', 'Prysm이 실행 페이로드를 검증 요청할 때 Geth가 필요한 실행 데이터를 아직 갖추지 못한 경우 상태 응답과 optimistic 처리 경로를 검토해야 합니다.', p('Prysm 실행 엔진', 'beacon-chain/blockchain/execution_engine.go'), g('Geth Engine API', 'eth/catalyst/api.go')),
    ],
  },
  {
    id: 'attestation-finality', kind: 'flows', title: 'Attestation·finality', status: '코드 경로 확인',
    summary: '검증자 투표가 포크 선택과 에폭별 정당화·최종화에 기여하는 경로입니다.',
    sections: [
      section('투표', 'validator가 attestation을 만들고 beacon node가 수신·처리합니다. 유효한 투표는 forkchoice의 헤드 판단에 반영됩니다.', p('투표 생성', 'validator/client/attest.go'), p('투표 수신', 'beacon-chain/blockchain/receive_attestation.go'), p('포크 선택', 'beacon-chain/forkchoice/doubly-linked-tree/forkchoice.go')),
      section('최종화', '에폭 처리에서 참여·정당화·최종화를 계산합니다. 개별 투표 하나가 즉시 블록을 최종화하는 구조는 아닙니다.', p('에폭 처리', 'beacon-chain/core/epoch/precompute/justification_finalization.go'), c('합의 명세', 'specs/fulu/beacon-chain.md')),
    ],
  },
];

export const allAnalysis = [...entries, ...flows];

export const analysisHref = (entry: AnalysisEntry) => `/ethereum/${entry.kind}/${entry.id}`;

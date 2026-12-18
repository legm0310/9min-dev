'use client';
// 이더리움 관계망 초안의 탐색과 흐름 재생을 제공한다.

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { allAnalysis, analysisHref, atlasSource, baseline, flows } from './analysis-data';
import AtlasScene from './AtlasScene';
import { directoryNodes } from './atlas-inventory';
import {
  flowSteps,
  groups,
  links,
  nodes,
  type GroupId,
} from './atlas-data';
import styles from './EthereumAtlas.module.css';

const allGroups = groups.map((group) => group.id);
const nodeMap = new Map(nodes.map((node) => [node.id, node]));
const analysisMap = new Map(allAnalysis.map((entry) => [entry.id, entry]));
const flowIdsByNode: Record<string, string[]> = {
  rules: ['fork-choice', 'block-import', 'transaction-execution'],
  fork: ['fork-choice', 'attestation-finality'],
  transition: ['block-import', 'transaction-execution'],
  validator: ['block-proposal', 'attestation-finality'],
  prysm: ['block-proposal', 'block-import', 'sync', 'attestation-finality'],
  beacon: ['block-import', 'fork-choice', 'sync'],
  proposal: ['block-proposal'],
  attestation: ['attestation-finality', 'fork-choice'],
  engine: ['block-proposal', 'block-import', 'fork-choice', 'sync'],
  fcu: ['fork-choice', 'block-proposal', 'sync'],
  getPayload: ['block-proposal'],
  newPayload: ['block-import', 'sync'],
  geth: ['transaction-execution', 'block-proposal', 'block-import', 'sync'],
  txpool: ['transaction-execution'],
  evm: ['transaction-execution', 'block-import'],
  payload: ['block-proposal', 'block-import'],
  storage: ['transaction-execution'],
  state: ['transaction-execution'],
  trie: ['transaction-execution'],
  db: ['transaction-execution'],
};

export default function EthereumAtlas() {
  const [mode, setMode] = useState<'rules' | 'implementation'>('rules');
  const [enabledGroups, setEnabledGroups] = useState<GroupId[]>(allGroups);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('proposal');
  const [step, setStep] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [showLinks, setShowLinks] = useState(true);
  const [showFlow, setShowFlow] = useState(true);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 400, y: 400 });
  const [viewReset, setViewReset] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStep((current) => {
        const next = current + 1;
        if (next >= flowSteps.length) {
          setPlaying(false);
          return current;
        }
        setSelectedId(flowSteps[next].nodeId);
        return next;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [playing]);

  const selected = nodeMap.get(selectedId) ?? nodes[0];
  const selectedAnalysis = analysisMap.get(selected.analysisId ?? selected.id);
  const connectedIds = new Set([
    selected.id,
    ...links.flatMap(([from, to]) => from === selected.id ? [to] : to === selected.id ? [from] : []),
  ]);
  const connectedNodes = nodes.filter((node) => node.id !== selected.id && connectedIds.has(node.id));
  const relatedFlows = flows.filter((flow) =>
    (flowIdsByNode[selected.id] ?? (selected.analysisId ? [selected.analysisId] : [])).includes(flow.id));
  const directSource = selected.directory
    ? { label: selected.directory.path, url: selected.directory.url }
    : selected.source ? atlasSource(selected.source.client, selected.source.path) : null;
  const sources = [directSource, ...(selectedAnalysis?.sections.flatMap((section) => section.sources) ?? [])]
    .filter((source) => source !== null)
    .filter((source, index, all) => all.findIndex((item) => item.url === source.url) === index)
    .slice(0, 4);
  const selectedGroup = groups.find((group) => group.id === selected.group)!;
  const searchResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? nodes
          .filter((node) => node.label.toLowerCase().includes(term) || node.source?.path.toLowerCase().includes(term))
          .slice(0, 5)
      : [];
  }, [query]);
  const isVisible = (group: GroupId) => enabledGroups.includes(group);
  const toggleGroup = (group: GroupId) => {
    const next = enabledGroups.includes(group)
      ? enabledGroups.filter((item) => item !== group)
      : [...enabledGroups, group];
    setEnabledGroups(next);
    if (!next.includes(selected.group) && next.length > 0) setSelectedId(next[0]);
  };
  const selectNode = (id: string, focus = false) => {
    const node = nodeMap.get(id);
    if (!node) return;
    setPlaying(false);
    setSelectedId(id);
    if (focus) {
      setEnabledGroups((current) => current.includes(node.group) ? current : [...current, node.group]);
      setCenter({ x: node.x, y: node.y });
      setZoom(1.5);
    }
  };
  const chooseStep = (index: number) => {
    setPlaying(false);
    setStep(index);
    setSelectedId(flowSteps[index].nodeId);
  };
  const changeZoom = (delta: number) => {
    setZoom((current) => Math.min(2.6, Math.max(1, current + delta)));
  };

  return (
    <main className={styles.atlas}>
      <div className={styles.titleBar}>
        <div className={styles.titleRow}>
          <h1>Ethereum Atlas</h1>
          <span className={styles.demoLabel}>Geth {baseline.geth} · Prysm {baseline.prysm} · {baseline.network}</span>
        </div>
        <div className={styles.tabs} aria-label="지도 보기 방식">
          <button
            className={mode === 'rules' ? styles.activeTab : ''}
            onClick={() => {
              setPlaying(false);
              setMode('rules');
              setEnabledGroups((current) => current.includes('rules') ? current : [...current, 'rules']);
              setSelectedId('rules');
              setCenter({ x: 400, y: 400 });
              setZoom(1);
              setViewReset((value) => value + 1);
            }}
            aria-pressed={mode === 'rules'}
          >
            이더리움 규칙
          </button>
          <button
            className={mode === 'implementation' ? styles.activeTab : ''}
            onClick={() => {
              setPlaying(false);
              setMode('implementation');
              setEnabledGroups((current) => current.includes('prysm') ? current : [...current, 'prysm']);
              setSelectedId('prysm');
              setCenter({ x: 400, y: 400 });
              setZoom(1);
              setViewReset((value) => value + 1);
            }}
            aria-pressed={mode === 'implementation'}
          >
            클라이언트 구현
          </button>
        </div>
      </div>

      <div className={styles.workspace}>
        <aside className={styles.filters} aria-label="관계망 탐색">
          <h2>탐색</h2>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="주제 또는 모듈 검색"
            aria-label="주제 또는 모듈 검색"
          />
          {searchResults.length > 0 && (
            <div className={styles.searchResults}>
              {searchResults.map((node) => (
                <button
                  key={node.id}
                  onClick={() => {
                    selectNode(node.id, true);
                    setQuery('');
                  }}
                >
                  {node.label}
                </button>
              ))}
            </div>
          )}
          <h3>군집</h3>
          {groups.map((group) => (
            <label className={styles.checkRow} key={group.id}>
              <input
                type="checkbox"
                checked={isVisible(group.id)}
                onChange={() => toggleGroup(group.id)}
              />
              <span
                className={styles.swatch}
                style={{ backgroundColor: group.color }}
              />
              {group.label}
            </label>
          ))}
          <h3>표시</h3>
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={showLinks}
              onChange={() => setShowLinks((value) => !value)}
            />
            관계선
          </label>
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={showFlow}
              onChange={() => setShowFlow((value) => !value)}
            />
            현재 흐름
          </label>
          <p className={styles.hint}>
            노드를 선택하거나 지도를 끌어서 탐색할 수 있습니다.
          </p>
          <Link className={styles.inventoryLink} href="/ethereum/modules">전체 디렉터리 보기 →</Link>
          <h3>실행 흐름</h3>
          <div className={styles.flowList}>
            {flows.map((flow) => (
              <Link key={flow.id} href={analysisHref(flow)}>{flow.title}<span>↗</span></Link>
            ))}
          </div>
        </aside>

        <section className={styles.mapPanel} aria-label="이더리움 관계망">
          <div className={styles.mapTools}>
            <button onClick={() => changeZoom(0.25)} aria-label="확대">
              +
            </button>
            <button onClick={() => changeZoom(-0.25)} aria-label="축소">
              −
            </button>
            <button
              onClick={() => {
                setCenter({ x: 400, y: 400 });
                setZoom(1);
                setViewReset((value) => value + 1);
              }}
              aria-label="지도 초기화"
            >
              ⌖
            </button>
            <button
              onClick={() => setMotionEnabled((value) => !value)}
              aria-label={motionEnabled ? '노드 움직임 일시정지' : '노드 움직임 재개'}
              aria-pressed={!motionEnabled}
            >
              {motionEnabled ? 'Ⅱ' : '▶'}
            </button>
          </div>
          <AtlasScene
            selectedId={selectedId}
            enabledGroups={enabledGroups}
            showLinks={showLinks}
            showFlow={showFlow}
            step={step}
            zoom={zoom}
            center={center}
            mode={mode}
            motionEnabled={motionEnabled}
            viewReset={viewReset}
            onSelect={selectNode}
            onZoom={changeZoom}
          />
          <span className={styles.mapStats}>{nodes.length - directoryNodes.length}개 분석 노드 · {directoryNodes.length}개 디렉터리 · {Math.round(zoom * 100)}%</span>
          <span className={styles.mapCaption}>
            드래그로 회전 · 휠로 확대 · 작은 노드에 포인터를 올리면 이름이 보입니다.
          </span>
        </section>

        <aside className={styles.inspector} aria-label="선택한 노드 설명">
          <h2>선택한 연결</h2>
          <div className={styles.inspectorBody}>
            <span
              className={styles.eyebrow}
              style={{ color: selectedGroup.color }}
            >
              {selectedGroup.label}
            </span>
            <h3>{selected.label}</h3>
            <p>{selected.source || selected.directory ? selected.description : selectedAnalysis?.summary ?? selected.description}</p>
            {(selected.source || selected.directory) && <span className={styles.sourcePath}>{selected.source?.path ?? selected.directory?.path}</span>}
            <div className={styles.neighbors}>
              <h4>직접 연결된 노드 · {connectedNodes.length}개</h4>
              <div>
                {connectedNodes.filter((node) => isVisible(node.group)).slice(0, 24).map((node) => (
                  <button key={node.id} type="button" onClick={() => selectNode(node.id, true)}>
                    <span style={{ backgroundColor: groups.find((group) => group.id === node.group)!.color }} />
                    {node.label}
                  </button>
                ))}
              </div>
            </div>
            {selectedAnalysis && (
              <>
                <span className={styles.status}>{selected.source ? '고정 소스 연결' : selectedAnalysis.status}</span>
                <Link className={styles.analysisLink} href={analysisHref(selectedAnalysis)}>
                  {selected.source ? '관련 흐름 분석 보기 →' : `${selected.label} 분석 보기 →`}
                </Link>
              </>
            )}
            <div className={styles.relatedSection}>
              <h4>관련 심층 흐름</h4>
              {relatedFlows.map((flow) => (
                <Link key={flow.id} href={analysisHref(flow)}>{flow.title} →</Link>
              ))}
            </div>
            <div className={styles.relatedSection}>
              <h4>근거 소스</h4>
              {sources.map((source) => (
                <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>
              ))}
            </div>
            <div className={styles.detailBox}>
              <span>블록 제안 재생 단계</span>
              <strong>{flowSteps[step].label}</strong>
              <p>{flowSteps[step].description}</p>
            </div>
          </div>
        </aside>
      </div>

      <div className={styles.timeline} aria-label="블록 제안 흐름 재생">
        <button
          className={styles.playButton}
          onClick={() => {
            if (step === flowSteps.length - 1) chooseStep(0);
            setPlaying((value) => !value);
          }}
          aria-label={playing ? '일시정지' : '재생'}
        >
          {playing ? 'Ⅱ' : '▶'}
        </button>
        <div className={styles.steps}>
          {flowSteps.map((item, index) => (
            <button
              key={item.label}
              onClick={() => chooseStep(index)}
              className={
                index === step
                  ? styles.currentStep
                  : index < step
                    ? styles.pastStep
                    : ''
              }
              aria-current={index === step ? 'step' : undefined}
            >
              <span className={styles.stepDot} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <span className={styles.stepCount}>
          {String(step + 1).padStart(2, '0')} /{' '}
          {String(flowSteps.length).padStart(2, '0')}
        </span>
      </div>
    </main>
  );
}

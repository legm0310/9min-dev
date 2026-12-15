'use client';
// 이더리움 규칙·모듈·흐름의 근거와 분석 단계를 탭으로 보여준다.

import Link from 'next/link';
import { useState } from 'react';
import { allAnalysis, analysisHref, baseline, type AnalysisEntry } from './analysis-data';
import styles from './AnalysisDetail.module.css';

const kindLabel = {
  rules: '이더리움 규칙',
  geth: 'Geth 구현',
  prysm: 'Prysm 구현',
  flows: '종단 간 흐름',
};

export default function AnalysisDetail({ entry }: { entry: AnalysisEntry }) {
  const [active, setActive] = useState(0);
  const current = entry.sections[active];
  const neighbors = allAnalysis.filter((item) => item.kind === entry.kind && item.id !== entry.id).slice(0, 6);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/ethereum" className={styles.back}>← 전체 지도</Link>
        <span className={styles.kind}>{kindLabel[entry.kind]} · {entry.status}</span>
        <h1>{entry.title}</h1>
        <p>{entry.summary}</p>
        <div className={styles.baseline}>
          <span>Geth {baseline.geth}</span>
          <span>Prysm {baseline.prysm}</span>
          <span>{baseline.network}</span>
        </div>
      </header>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="분석 단계">
          <h2>분석 단계</h2>
          {entry.sections.map((item, index) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setActive(index)}
              className={index === active ? styles.active : ''}
              aria-current={index === active ? 'step' : undefined}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>{item.title}
            </button>
          ))}
        </nav>

        <article className={styles.content}>
          <div className={styles.contentTop}>
            <span>분석 {active + 1} / {entry.sections.length}</span>
            <span>{entry.status}</span>
          </div>
          <h2>{current.title}</h2>
          <p>{current.body}</p>
          {current.facts && (
            <dl className={styles.facts}>
              {current.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <h3>근거 자료</h3>
          <ul className={styles.sources}>
            {current.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>
              </li>
            ))}
          </ul>
          <div className={styles.controls}>
            <button type="button" onClick={() => setActive(Math.max(0, active - 1))} disabled={active === 0}>← 이전 단계</button>
            <button type="button" onClick={() => setActive(Math.min(entry.sections.length - 1, active + 1))} disabled={active === entry.sections.length - 1}>다음 단계 →</button>
          </div>
        </article>

        <aside className={styles.related}>
          <h2>같은 영역</h2>
          {neighbors.map((item) => (
            <Link key={item.id} href={analysisHref(item)}>{item.title}<span>{item.status}</span></Link>
          ))}
          <Link href="/ethereum" className={styles.mapLink}>관계망으로 돌아가기 →</Link>
        </aside>
      </div>
    </main>
  );
}

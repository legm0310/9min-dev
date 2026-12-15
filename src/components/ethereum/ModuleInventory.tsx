'use client';
// 고정된 Geth·Prysm 소스의 전체 Go 디렉터리를 검색하고 분류별로 보여준다.

import Link from 'next/link';
import { useMemo, useState } from 'react';
import inventory from './module-inventory.json';
import { baseline } from './analysis-data';
import styles from './ModuleInventory.module.css';

export default function ModuleInventory() {
  const [client, setClient] = useState<'all' | 'geth' | 'prysm'>('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const categories = useMemo(() => Array.from(new Set(inventory.map((item) => item.category))).sort(), []);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return inventory.filter((item) =>
      (client === 'all' || item.client === client) &&
      (category === 'all' || item.category === category) &&
      (!term || item.path.toLowerCase().includes(term) || item.category.toLowerCase().includes(term)),
    );
  }, [client, category, query]);

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link href="/ethereum" className={styles.back}>← 전체 지도</Link>
        <h1>Geth·Prysm 전체 구조</h1>
        <p>고정된 소스에서 Go 파일이 있는 디렉터리를 모두 표시합니다. 분류는 구조 탐색을 위한 초안이며, 상세 분석이 완료된 항목은 Atlas 지도에서 확인할 수 있습니다.</p>
        <div className={styles.baseline}>Geth {baseline.geth} · Prysm {baseline.prysm} · {inventory.length}개 디렉터리</div>
        <div className={styles.filters}>
          <label>클라이언트
            <select value={client} onChange={(event) => setClient(event.target.value as typeof client)}>
              <option value="all">전체</option><option value="geth">Geth</option><option value="prysm">Prysm</option>
            </select>
          </label>
          <label>분류
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">전체</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>디렉터리 검색
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="예: forkchoice, txpool" />
          </label>
        </div>
        <p className={styles.count}>{visible.length}개 표시 · 코드 경로는 고정 커밋을 가리킵니다.</p>
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>클라이언트</th><th>디렉터리</th><th>분류</th><th>Go 파일</th><th>테스트</th></tr></thead>
            <tbody>{visible.map((item) => (
              <tr key={`${item.client}:${item.path}`}>
                <td>{item.client === 'geth' ? 'Geth' : 'Prysm'}</td>
                <td><a href={item.url} target="_blank" rel="noopener noreferrer">{item.path} ↗</a></td>
                <td>{item.category}</td>
                <td>{item.goFiles}</td>
                <td>{item.testFiles}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

// 이더리움 규칙·클라이언트·흐름 분석의 상세 페이지를 렌더링한다.

import { notFound } from 'next/navigation';
import AnalysisDetail from '@/components/ethereum/AnalysisDetail';
import { allAnalysis } from '@/components/ethereum/analysis-data';

export function generateStaticParams() {
  return allAnalysis.map(({ kind, id }) => ({ kind, slug: id }));
}

export default async function EthereumAnalysisPage({
  params,
}: {
  params: Promise<{ kind: string; slug: string }>;
}) {
  const { kind, slug } = await params;
  const entry = allAnalysis.find((item) => item.kind === kind && item.id === slug);
  if (!entry) notFound();
  return <AnalysisDetail entry={entry} />;
}

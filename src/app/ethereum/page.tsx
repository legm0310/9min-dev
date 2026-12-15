// 이더리움 관계망 초안 페이지를 렌더링한다.
import type { Metadata } from 'next';
import EthereumAtlas from '@/components/ethereum/EthereumAtlas';

export const metadata: Metadata = {
  title: 'Ethereum Atlas | 이규민의 개발 기행',
  description: '이더리움 규칙과 Geth·Prysm 구현, 코드 경로를 탐색하는 관계망',
};

export default function EthereumPage() {
  return <EthereumAtlas />;
}

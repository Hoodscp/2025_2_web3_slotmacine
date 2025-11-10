// Sepolia 설정 및 앱에서 사용하는 상수들
import { parseEther } from 'ethers'

//export const CONTRACT_ADDRESS = '0x2a66286e157f69a61c607f74bfc86f4b12219523'
export const CONTRACT_ADDRESS = '0xe45ab9f776d7c26d61f1c083a3a710fb64e73664'
export const SEPOLIA_CHAIN_ID = 11155111

// 0.01 ETH
export const TICKET_PRICE_WEI = parseEther('0.01')

// 메타마스크 네트워크 추가용 파라미터(편의상 제공)
export const SEPOLIA_NETWORK_PARAMS = {
  chainId: '0xAA36A7', // 11155111
  chainName: 'Sepolia',
  nativeCurrency: {
    name: 'Sepolia ETH',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: [
    // 인프라 제공자별 RPC URL을 본인 키로 넣어 사용하세요.
    'https://sepolia.infura.io/v3/YOUR_KEY',
    'https://sepolia.gateway.tenderly.co',
  ],
  blockExplorerUrls: ['https://sepolia.etherscan.io/'],
}

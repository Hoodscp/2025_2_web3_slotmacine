import {
  BrowserProvider,
  Contract,
  Eip1193Provider,
  JsonRpcSigner,
  formatEther,
  parseEther,
} from 'ethers'
import contractABI from '@/lib/contractABI.json'
import { CONTRACT_ADDRESS, SEPOLIA_CHAIN_ID } from '@/lib/constants'

//  ABI는 배열 그대로 사용 (abiJson.abi 아님)
const abi = contractABI

// 기본 provider
export function getInjectedProvider(): Eip1193Provider | null {
  if (typeof window === 'undefined') return null
  const anyWindow = window as unknown as { ethereum?: Eip1193Provider }
  return anyWindow.ethereum ?? null
}

export function getBrowserProvider(): BrowserProvider {
  const injected = getInjectedProvider()
  if (!injected) throw new Error('메타마스크가 설치되어 있지 않습니다.')
  return new BrowserProvider(injected)
}

export async function getSigner(): Promise<JsonRpcSigner> {
  const provider = getBrowserProvider()
  return await provider.getSigner()
}

//  Sepolia 네트워크 확인
export async function ensureSepolia(): Promise<void> {
  const provider = getBrowserProvider()
  const network = await provider.getNetwork()
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
    throw new Error('Sepolia 네트워크로 전환해주세요.')
  }
}

//  계약 객체 가져오기
export async function getContract(withSigner = false): Promise<Contract> {
  const provider = getBrowserProvider()
  if (withSigner) {
    const signer = await getSigner()
    return new Contract(CONTRACT_ADDRESS, abi, signer)
  }
  return new Contract(CONTRACT_ADDRESS, abi, provider)
}

//  지갑 주소
export async function getAddress(): Promise<string> {
  const signer = await getSigner()
  return await signer.getAddress()
}

//  사용자 잔고
export async function getUserBalance(address: string) {
  const provider = getBrowserProvider()
  return provider.getBalance(address)
}

//  컨트랙트 잔고
export async function getContractBalance() {
  const provider = getBrowserProvider()
  return provider.getBalance(CONTRACT_ADDRESS)
}

//  티켓 가격
export async function getTicketPrice() {
  const contract = await getContract(false)
  return await contract.getTicketPrice()
}

//  슬롯머신 스핀
export async function spinOnce(ticketPrice: bigint) {
  await ensureSepolia()
  const contract = await getContract(true)
  const tx = await contract.spin({ value: ticketPrice })
  return tx
}

//  소유자 입금
export async function ownerDeposit(amountWei: bigint) {
  await ensureSepolia()
  const contract = await getContract(true)
  const tx = await contract.deposit({ value: amountWei })
  return tx
}

//  소유자 출금
export async function ownerWithdraw(amountWei: bigint) {
  await ensureSepolia()
  const contract = await getContract(true)
  const tx = await contract.withdraw(amountWei)
  return tx
}

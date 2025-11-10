'use client'

import { useEffect, useMemo, useState } from 'react'
import { formatEther, parseEther } from 'ethers'
import {
  ensureSepolia,
  getAddress,
  getUserBalance,
  getContractBalance,
  spinOnce,
  ownerDeposit,
  ownerWithdraw,
  getTicketPrice,
  getContract,
} from '@/lib/eth'
import {
  CONTRACT_ADDRESS,
  SEPOLIA_CHAIN_ID,
  TICKET_PRICE_WEI,
} from '@/lib/constants'

export default function Page() {
  const [connected, setConnected] = useState(false)
  const [account, setAccount] = useState('')
  const [chainId, setChainId] = useState<number | null>(null)

  const [userBalance, setUserBalance] = useState('0')
  const [contractBalance, setContractBalance] = useState('0')
  const [ticketPrice, setTicketPrice] = useState<bigint>(TICKET_PRICE_WEI)

  const [isOwner, setIsOwner] = useState(false)

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [depositAmount, setDepositAmount] = useState('0.05')
  const [withdrawAmount, setWithdrawAmount] = useState('0.02')

  const shortAddr = useMemo(() => {
    if (!account) return ''
    return `${account.slice(0, 6)}...${account.slice(-4)}`
  }, [account])

  /** 계정 변경, 네트워크 변경 감시 */
  useEffect(() => {
    if (typeof window === 'undefined' || !(window as any).ethereum) return
    const eth = (window as any).ethereum

    const handleAccountsChanged = async (accs: string[]) => {
      if (accs.length === 0) {
        setConnected(false)
        setAccount('')
        setIsOwner(false)
        return
      }
      setAccount(accs[0])
      await refreshBalances(accs[0])
      await checkOwner(accs[0])
    }

    const handleChainChanged = async (chainIdHex: string) => {
      const cid = parseInt(chainIdHex, 16)
      setChainId(cid)
      await ensureSepolia()
      if (account) await refreshBalances(account)
      await checkOwner(account)
    }

    eth.on('accountsChanged', handleAccountsChanged)
    eth.on('chainChanged', handleChainChanged)

    return () => {
      try {
        eth.removeListener('accountsChanged', handleAccountsChanged)
        eth.removeListener('chainChanged', handleChainChanged)
      } catch {}
    }
  }, [account])

  /** 메타마스크 연결 */
  const connect = async () => {
    try {
      setError('')
      setMessage('')
      await ensureSepolia()
      const acc = await getAddress()
      setAccount(acc)
      setConnected(true)
      await refreshBalances(acc)
      await fetchTicketPrice()
      await checkOwner(acc)
      setMessage('지갑 연결 완료')
    } catch (e: any) {
      setError(e?.shortMessage || e?.message || '지갑 연결 실패')
    }
  }

  /** 소유자 판별 */
  const checkOwner = async (addr: string) => {
    if (!addr) return
    try {
      const contract = await getContract()
      const owner = await contract.owner()
      setIsOwner(owner.toLowerCase() === addr.toLowerCase())
    } catch (e) {
      console.warn('owner 확인 실패', e)
      setIsOwner(false)
    }
  }

  /** 잔고 갱신 */
  const refreshBalances = async (addr?: string) => {
    try {
      const a = addr || account
      if (!a) return
      const [ub, cb] = await Promise.all([
        getUserBalance(a),
        getContractBalance(),
      ])
      setUserBalance(formatEther(ub))
      setContractBalance(formatEther(cb))
    } catch (e: any) {
      setError(e?.message || '잔고 조회 실패')
    }
  }

  /** 티켓 가격 조회 */
  const fetchTicketPrice = async () => {
    try {
      const price = await getTicketPrice()
      setTicketPrice(price)
    } catch {}
  }

  /** 스핀 실행 */
  const handleSpin = async () => {
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const ub = parseFloat(userBalance)
      if (ub < 0.01) {
        setError('지갑 잔고가 부족합니다.')
        setLoading(false)
        return
      }
      const tx = await spinOnce(ticketPrice)
      await tx.wait()
      await refreshBalances()
      setMessage('🎰 스핀 완료! 결과는 트랜잭션에서 확인하세요.')
    } catch (e: any) {
      const msg = e?.info?.error?.message || e?.message || '스핀 실패'
      if (msg.includes('InsufficientContractBalance')) {
        setError('컨트랙트 잔고가 부족합니다.')
      } else if (msg.includes('IncorrectTicketPrice')) {
        setError('티켓 가격이 일치하지 않습니다.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  /** 소유자 입금 */
  const handleDeposit = async () => {
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const tx = await ownerDeposit(parseEther(depositAmount))
      await tx.wait()
      await refreshBalances()
      setMessage('입금 완료')
    } catch (e: any) {
      setError(e?.message || '입금 실패')
    } finally {
      setLoading(false)
    }
  }

  /** 소유자 출금 */
  const handleWithdraw = async () => {
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const tx = await ownerWithdraw(parseEther(withdrawAmount))
      await tx.wait()
      await refreshBalances()
      setMessage('출금 완료')
    } catch (e: any) {
      const msg = e?.message || '출금 실패'
      if (msg.includes('InsufficientContractBalance')) {
        setError('컨트랙트 잔고가 부족합니다.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-2xl p-6">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">
            🎰 Sepolia 슬롯머신 : 92113774 이지훈
          </h1>
          {!connected ? (
            <button
              onClick={connect}
              className="rounded-xl bg-black px-4 py-2 text-white hover:opacity-90"
            >
              메타마스크 연결
            </button>
          ) : (
            <div className="text-sm text-gray-700">
              {shortAddr}{' '}
              {chainId !== SEPOLIA_CHAIN_ID && '(네트워크 확인 필요)'}
            </div>
          )}
        </header>

        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <div className="text-sm text-gray-500">내 지갑 잔고</div>
            <div className="mt-1 text-xl font-semibold">
              {Number(userBalance).toFixed(4)} ETH
            </div>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <div className="text-sm text-gray-500">컨트랙트 잔고</div>
            <div className="mt-1 text-xl font-semibold">
              {Number(contractBalance).toFixed(4)} ETH
            </div>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-500">티켓 가격</div>
              <div className="text-lg font-semibold">
                {Number(formatEther(ticketPrice.toString())).toFixed(4)} ETH
              </div>
            </div>
            <button
              disabled={!connected || loading}
              onClick={handleSpin}
              className="rounded-2xl bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
            >
              스핀하기
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            확률: 꽝 30%, 0.01 ETH 30%, 0.02 ETH 20%, 0.03 ETH 20%
          </p>
        </section>

        {isOwner && (
          <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="mb-2 text-sm font-medium">소유자 입금</div>
              <div className="flex items-center gap-2">
                <input
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2"
                  type="number"
                  min="0"
                  step="0.001"
                />
                <button
                  onClick={handleDeposit}
                  disabled={!connected || loading}
                  className="rounded-xl bg-green-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  입금
                </button>
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="mb-2 text-sm font-medium">소유자 출금</div>
              <div className="flex items-center gap-2">
                <input
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2"
                  type="number"
                  min="0"
                  step="0.001"
                />
                <button
                  onClick={handleWithdraw}
                  disabled={!connected || loading}
                  className="rounded-xl bg-red-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  출금
                </button>
              </div>
            </div>
          </section>
        )}

        {message && (
          <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-green-800">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
            {error}
          </div>
        )}

        <footer className="mt-8 text-xs text-gray-500">
          테스트넷: Sepolia · 컨트랙트 주소:{' '}
          {CONTRACT_ADDRESS || '(배포 후 설정)'}.<br />본 예제는 교육용이며
          난수는 보안에 취약합니다.
        </footer>
      </div>
    </main>
  )
}

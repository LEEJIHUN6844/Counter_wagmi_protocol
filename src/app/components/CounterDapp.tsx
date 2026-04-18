"use client";

import { useMemo, useState, useEffect } from "react";
import { formatUnits, parseEther } from "viem";
import {
  useConnect,
  useConnection,
  useDisconnect,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi"; 
import { sepolia } from "wagmi/chains";
import { contract } from "@/contract";

function shortAddress(address?: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export default function CounterDapp() {
  const [isMounted, setIsMounted] = useState(false);
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState("");

  const connection = useConnection();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { connect, connectors, isPending: isConnecting, error: connectError } = useConnect();

  const injectedConnector = useMemo(
    () => connectors.find((c) => c.type === "injected") ?? connectors[0],
    [connectors]
  );

  // 팁 목록 가져오기
  const {
    data: tips,
    isLoading: isTipsLoading,
    error: tipsError,
    refetch: refetchTips,
  } = useReadContract({
    ...contract,
    functionName: "getAllTips",
  });

  const { data: owner } = useReadContract({
    ...contract,
    functionName: "owner",
  });

  // 팁 보내기
  const {
    data: txHash,
    writeContractAsync,
    isPending: isWriting,
    error: writeError,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const [actionError, setActionError] = useState<string | null>(null);

  const isOnSepolia = connection.chainId === sepolia.id;
  const canWrite = connection.isConnected && isOnSepolia && !isWriting;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  
  useEffect(() => {
    if (isConfirmed) {
      refetchTips();
      setMessage("");
      setAmount("");
    }
  }, [isConfirmed, refetchTips]);

  async function handleSendTip() {
    setActionError(null);
    if (!message || !amount) {
      setActionError("메시지와 금액을 모두 입력해주세요.");
      return;
    }
    
    try {
      await writeContractAsync({
        ...contract,
        functionName: "sendTip",
        args: [message],
        value: parseEther(amount),
      });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!isMounted) return null;

  return (
    <div className="flex min-h-screen flex-col items-center bg-zinc-50 px-6 py-12 text-zinc-950 dark:bg-black dark:text-zinc-50">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        
        {/* 헤더 및 지갑 연결부 */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-8">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">Sepolia Tip Jar ☕️</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              컨트랙트: <span className="font-mono">{shortAddress(contract.address)}</span>
            </p>
            {typeof owner === "string" && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                운영자: <span className="font-mono">{shortAddress(owner)}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            {connection.isConnected ? (
              <>
                <div className="text-sm text-zinc-600 dark:text-zinc-400">
                  내 지갑: <span className="font-mono text-zinc-950 dark:text-zinc-50">{shortAddress(connection.address)}</span>
                </div>
                <div className="flex gap-2">
                  {!isOnSepolia && (
                    <button
                      className="h-10 rounded-full border border-amber-500 text-amber-600 px-4 text-sm font-medium hover:bg-amber-50"
                      onClick={() => switchChain({ chainId: sepolia.id })}
                      disabled={isSwitching}
                    >
                      Sepolia로 전환
                    </button>
                  )}
                  <button
                    className="h-10 rounded-full border border-zinc-200 px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                    onClick={() => disconnect()}
                  >
                    연결 해제
                  </button>
                </div>
              </>
            ) : (
              <button
                className="h-10 rounded-full bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                onClick={() => injectedConnector && connect({ connector: injectedConnector })}
                disabled={!injectedConnector || isConnecting}
              >
                지갑 연결하기
              </button>
            )}
          </div>
        </div>

        {/* 팁 보내기 입력 폼 */}
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6 shadow-inner dark:border-zinc-800 dark:bg-zinc-900/30 mb-8">
          <h2 className="text-lg font-semibold mb-4">팁 보내기</h2>
          <div className="flex flex-col gap-3">
            <input
              type="text"
              placeholder="응원 메시지를 남겨주세요!"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
            />
            <div className="flex gap-3">
              <input
                type="number"
                placeholder="금액 (ETH)"
                step="0.001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-300 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                onClick={handleSendTip}
                disabled={!canWrite || !message || !amount}
              >
                전송하기
              </button>
            </div>
          </div>
          
          {/* 에러 및 진행상태 알림 */}
          <div className="mt-4 space-y-2 text-sm">
            {!connection.isConnected && <p className="text-zinc-500">팁을 보내려면 지갑을 연결해주세요.</p>}
            {actionError && <p className="text-red-500">{actionError}</p>}
            {(writeError || receiptError) && (
               <p className="text-red-500 break-all">{writeError?.message || receiptError?.message}</p>
            )}
            {isWriting && <p className="text-blue-500">메타마스크 서명 대기 중...</p>}
            {isConfirming && <p className="text-amber-500">블록체인에 기록 중입니다. 잠시만 기다려주세요...</p>}
            {isConfirmed && <p className="text-emerald-500 font-semibold">팁 전송 성공! 목록을 확인해보세요.</p>}
          </div>
        </div>

        {/* 팁 목록 리스트 */}
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center justify-between">
            최근 팁 내역
            <span className="text-sm font-normal text-zinc-500">{Array.isArray(tips) ? tips.length : 0}건</span>
          </h2>
          
          <div className="space-y-3">
            {isTipsLoading ? (
              <p className="text-center text-sm py-8 text-zinc-500">목록을 불러오는 중입니다...</p>
            ) : tipsError ? (
  <div className="text-center py-8">
    <p className="text-sm text-red-500 font-bold">목록을 불러오지 못했습니다.</p>
    <p className="text-xs text-red-400 mt-2 break-all">{tipsError.message}</p>
  </div>
) : Array.isArray(tips) && tips.length > 0 ? (
              [...tips].reverse().map((tip: any, index: number) => (
                <div key={index} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-mono text-sm text-blue-600 dark:text-blue-400">
                      {shortAddress(tip.sender)}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {new Date(Number(tip.timestamp) * 1000).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm mb-2">&quot;{tip.message}&quot;</p>
                  <p className="text-sm font-semibold">
                    <span className="text-indigo-600 dark:text-indigo-400">{formatUnits(tip.amount, 18)}</span> ETH
                  </p>
                </div>
              ))
            ) : (
              <p className="text-center text-sm py-8 text-zinc-500">아직 받은 팁이 없습니다. 첫 팁의 주인공이 되어보세요!</p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
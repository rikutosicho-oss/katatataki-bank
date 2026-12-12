'use client'

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type CouponHistory = {
  serialNumber: string;
  beatsPerSession: number;
  totalServiceUses: number;
  remainingServiceUses: number;
  usedServiceCount: number;
  createdAt: number;
  expiredAt: number | null;
  status: "active" | "used" | "expired";
};

function formatSerial(serial: string) {
  return serial.replace(/(\d{4})(?=\d)/g, "$1-");
}

export default function HistoryPage() {
  const [coupons, setCoupons] = useState<CouponHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/coupons", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.errorMessage || "履歴を読み込めませんでした");
      setCoupons(data.coupons || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "通信に失敗しました");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <section className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold tracking-widest text-blue-600">KATATATAKI BANK</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">肩たたき券の発行履歴</h1>
            <p className="mt-1 text-sm text-slate-600">最近発行した50件。肩をたたく回数とサービス利用回数を別々に表示するよ。</p>
          </div>
          <button onClick={() => void loadHistory()} className="rounded-lg border bg-white px-4 py-2 text-sm font-bold text-slate-700">更新</button>
        </div>

        {loading && <p className="rounded-xl bg-white p-5 text-slate-600">読み込み中...</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
        {!loading && !error && coupons.length === 0 && (
          <div className="rounded-xl bg-white p-6 text-center text-slate-600">まだ発行履歴がないよ。最初の券を発行してみよう！</div>
        )}

        <div className="space-y-3">
          {coupons.map((coupon) => {
            const progress = coupon.totalServiceUses > 0
              ? (coupon.usedServiceCount / coupon.totalServiceUses) * 100
              : 0;
            return (
              <article key={coupon.serialNumber} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-lg font-bold tracking-wide text-slate-900">{formatSerial(coupon.serialNumber)}</p>
                  <span className={coupon.status === "active" ? "rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800" : coupon.status === "expired" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700"}>
                    {coupon.status === "active" ? "利用可能" : coupon.status === "expired" ? "期限切れ" : "利用完了"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="text-sm text-slate-600">1回のサービスで肩をたたく回数</p>
                    <p className="mt-1 text-2xl font-bold text-blue-800">{coupon.beatsPerSession > 0 ? coupon.beatsPerSession + "回" : "旧発行券・未設定"}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-sm text-slate-600">サービス利用の残り回数</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">{coupon.remainingServiceUses}回 <span className="text-sm font-normal text-slate-500">/ {coupon.totalServiceUses}回</span></p>
                    <p className="mt-1 text-xs text-slate-500">利用済み {coupon.usedServiceCount}回</p>
                  </div>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: progress + "%" }} />
                </div>

                <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>発行：{coupon.createdAt ? new Date(coupon.createdAt).toLocaleString("ja-JP") : "日時不明"}</span>
                  <span>期限：{coupon.expiredAt ? new Date(coupon.expiredAt).toLocaleDateString("ja-JP") : "なし"}</span>
                </div>
                <div className="mt-3">
                  <Link className="text-sm font-bold text-blue-700 underline" href={"/update?sn=" + formatSerial(coupon.serialNumber)}>この券を利用する</Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="rounded-lg border bg-white px-4 py-2 font-bold text-slate-700">トップへ戻る</Link>
          <Link href="/create" className="rounded-lg bg-blue-600 px-4 py-2 font-bold text-white">新しい券を発行</Link>
        </div>
      </section>
    </main>
  );
}

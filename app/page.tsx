import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <section className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-lg">
        <p className="text-sm font-bold tracking-widest text-blue-600">KATATATAKI BANK</p>
        <h1 className="mt-3 text-3xl font-bold">肩たたき銀行</h1>
        <p className="mt-3 text-gray-600">肩たたき券を発行して、QRコードから利用を確認できるよ。</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Link className="rounded-lg bg-blue-600 px-5 py-3 text-center font-bold text-white" href="/create">券を発行する</Link>
          <Link className="rounded-lg border border-blue-600 px-5 py-3 text-center font-bold text-blue-700" href="/update">券を利用する</Link>
          <Link className="rounded-lg border border-slate-300 px-5 py-3 text-center font-bold text-slate-700 sm:col-span-2" href="/history">発行履歴・残り回数を見る</Link>
        </div>
      </section>
    </main>
  );
}

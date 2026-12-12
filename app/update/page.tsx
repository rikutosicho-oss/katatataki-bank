'use client'

import React, { ChangeEvent, FormEvent, useState } from "react";
import Link from "next/link";
import "bootstrap/dist/css/bootstrap.min.css";
import { useSearchParams } from "next/navigation";

type Result = {
  message?: string;
  errorMessage?: string;
  beatsPerSession?: number;
  totalServiceUses?: number;
  remainingServiceUses?: number;
  usedServiceCount?: number;
};

export default function Update() {
  const [updateMessage, setUpdateMessage] = useState<JSX.Element>(<></>);
  const [submitDisabled, setSubmitDisabled] = useState(false);
  const [serialNumber, setSerialNumber] = useState(useSearchParams().get("sn") ?? "");

  function handleOnChange(event: ChangeEvent<HTMLInputElement>) {
    const digits = event.target.value.replace(/[^0-9]/g, "").slice(0, 12);
    const parts = digits.match(/.{1,4}/g) ?? [];
    setSerialNumber(parts.join("-"));
  }

  async function onSubmitUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitDisabled(true);
    setUpdateMessage(<div className="alert alert-secondary">確認中...</div>);

    try {
      const formData = new FormData(event.currentTarget);
      formData.set("serialNumber", serialNumber.replace(/[^0-9]/g, ""));
      const response = await fetch("/api/coupons", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData)),
      });
      const data: Result = await response.json();

      if (!response.ok || data.errorMessage) {
        setUpdateMessage(<div className="alert alert-danger">{data.errorMessage || "利用確認に失敗しました"}</div>);
        return;
      }

      setUpdateMessage(
        <div className="alert alert-success">
          <h2 className="h5">{data.message}</h2>
          <div className="mt-3 rounded border bg-white p-3">
            <div className="text-secondary small">このサービス1回分で肩をたたく回数</div>
            <div className="display-6 fw-bold text-primary">{data.beatsPerSession ?? "未設定"}{data.beatsPerSession ? "回" : ""}</div>
          </div>
          <div className="mt-3">
            <div>サービス利用回数：{data.usedServiceCount}回 / {data.totalServiceUses}回 利用済み</div>
            <div className="fw-bold">サービス利用残り：{data.remainingServiceUses}回</div>
          </div>
        </div>
      );
    } catch {
      setUpdateMessage(<div className="alert alert-danger">通信に失敗しました。もう一度試してね。</div>);
    } finally {
      setSubmitDisabled(false);
    }
  }

  return (
    <main className="container py-5" style={{ maxWidth: 720 }}>
      <h1 className="mb-2">肩たたきサービスを利用</h1>
      <p className="text-secondary mb-4">利用を記録すると、サービス利用回数だけが1回減るよ。肩をたたく回数は毎回表示されるよ。</p>

      <form className="card card-body shadow-sm" onSubmit={onSubmitUpdate}>
        <div className="mb-3">
          <label className="form-label" htmlFor="serialNumber">シリアル番号</label>
          <input value={serialNumber} onChange={handleOnChange} className="form-control form-control-lg" type="text" id="serialNumber" name="serialNumber" required autoComplete="off" />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="passCode">5桁のパスコード</label>
          <input className="form-control form-control-lg" type="password" inputMode="numeric" pattern="[0-9]{5}" id="passCode" name="passCode" required minLength={5} maxLength={5} />
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={submitDisabled}>
          {submitDisabled ? "確認中..." : "サービスを1回利用する"}
        </button>
      </form>

      <div className="mt-4">{updateMessage}</div>
      <div className="mt-4 d-flex flex-wrap gap-3">
        <Link href="/history">発行履歴を見る</Link>
        <Link href="/">トップへ戻る</Link>
      </div>
    </main>
  );
}

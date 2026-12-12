'use client'

import React, { FormEvent, useState } from "react";
import Link from "next/link";
import "bootstrap/dist/css/bootstrap.min.css";
import { renderSVG } from "uqr";

export default function Create() {
  const [createMessage, setCreateMessage] = useState<JSX.Element>(<></>);
  const [submitDisabled, setSubmitDisabled] = useState(false);
  const [svgQrCode, setSvgQrCode] = useState<string | null>(null);

  async function onSubmitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitDisabled(true);
    setSvgQrCode(null);
    setCreateMessage(
      <div className="alert alert-secondary" role="status">券を発行中...</div>
    );

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData)),
      });
      const data = await response.json();

      if (!response.ok) {
        setCreateMessage(
          <div className="alert alert-danger">{data.errorMessage || "発行に失敗しました"}</div>
        );
        return;
      }

      const serial = String(data.serialNumber);
      const readableSerial = serial.slice(0, 4) + "-" + serial.slice(4, 8) + "-" + serial.slice(8, 12);
      const qr = renderSVG(new URL("/update?sn=" + readableSerial, location.href).href);
      setSvgQrCode(qr);
      setCreateMessage(
        <div className="alert alert-success">
          <h2 className="h5">肩たたき券を発行したよ！</h2>
          <p className="mb-1">シリアル番号：<strong>{readableSerial}</strong></p>
          <p className="mb-1">1回のサービスで肩をたたく回数：<strong>{data.beatsPerSession}回</strong></p>
          <p className="mb-0">サービス利用回数：<strong>{data.totalServiceUses}回</strong></p>
        </div>
      );
    } catch {
      setCreateMessage(
        <div className="alert alert-danger">通信に失敗したよ。もう一度試してね。</div>
      );
    } finally {
      setSubmitDisabled(false);
    }
  }

  async function downloadQrCode(svg: string) {
    const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = svgUrl;
      });
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      const rect = parsed.querySelector("rect");
      if (!rect) return;

      const canvas = document.createElement("canvas");
      canvas.width = rect.width.baseVal.value;
      canvas.height = rect.height.baseVal.value;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = "katatataki-coupon-qr.png";
      link.click();
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }

  return (
    <main className="container py-5" style={{ maxWidth: 720 }}>
      <h1 className="mb-2">肩たたき券を発行</h1>
      <p className="text-secondary mb-4">「肩をたたく回数」と「サービスを利用できる回数」を別々に設定できるよ。</p>

      <form className="card card-body shadow-sm" onSubmit={onSubmitCreate}>
        <div className="mb-3">
          <label className="form-label fw-bold" htmlFor="beatsPerSession">1回のサービスで肩をたたく回数</label>
          <div className="input-group input-group-lg">
            <input className="form-control" type="number" id="beatsPerSession" name="beatsPerSession" required min="1" max="99999" placeholder="例：50" />
            <span className="input-group-text">回</span>
          </div>
          <div className="form-text">例：1回の利用につき、肩を50回たたく。</div>
        </div>

        <div className="mb-3">
          <label className="form-label fw-bold" htmlFor="serviceUses">肩たたきサービスを利用できる回数</label>
          <div className="input-group input-group-lg">
            <input className="form-control" type="number" id="serviceUses" name="serviceUses" required min="1" max="99999" placeholder="例：10" />
            <span className="input-group-text">回</span>
          </div>
          <div className="form-text">例：肩たたきサービスを全部で10回利用できる。</div>
        </div>

        <div className="mb-3">
          <label className="form-label" htmlFor="expiredAt">有効期限（任意）</label>
          <input className="form-control form-control-lg" type="date" id="expiredAt" name="expiredAt" />
        </div>

        <div className="mb-3">
          <label className="form-label fw-bold" htmlFor="passCode">5桁のパスコード</label>
          <input className="form-control form-control-lg" type="password" inputMode="numeric" pattern="[0-9]{5}" id="passCode" name="passCode" required minLength={5} maxLength={5} placeholder="5桁の数字" />
        </div>

        <button className="btn btn-primary btn-lg" type="submit" disabled={submitDisabled}>
          {submitDisabled ? "発行中..." : "肩たたき券を発行する"}
        </button>
      </form>

      <div className="mt-4">{createMessage}</div>
      {svgQrCode && (
        <section className="card card-body mt-3 align-items-center">
          <div className="mb-3" dangerouslySetInnerHTML={{ __html: svgQrCode }} style={{ width: 180, height: 180 }} />
          <button onClick={() => void downloadQrCode(svgQrCode)} className="btn btn-outline-primary">QRコードをダウンロード</button>
        </section>
      )}

      <div className="mt-4 d-flex flex-wrap gap-3">
        <Link href="/history">発行履歴を見る</Link>
        <Link href="/">トップへ戻る</Link>
      </div>
    </main>
  );
}

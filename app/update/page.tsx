'use client'
import React from 'react';
import { ChangeEvent, FormEvent, useState } from "react";
import 'bootstrap/dist/css/bootstrap.min.css'
import { useSearchParams } from 'next/navigation'

export default function Update() {
    const [updateMessage, setUpdateMessage] = useState<JSX.Element>(<></>)
    const [submitUpdateDisabled, setSubmitUpdateDisabled] = useState(false)
    const [serialNumber, setSerialNumber] = useState(useSearchParams().get('sn') ?? '')

    function handleOnChange(event: ChangeEvent<HTMLInputElement>) {
        const value = Array.from(event.target.value.replace(/[^0-9]/g, ''))
        const splitValue = value.reduce((acc: string[], curr, index) => {
            if (index % 4 === 0) return [...acc, value.slice(index, index + 4).join('')];
            return acc;
        }, [] as string[])
        if (value.length <= 12) setSerialNumber(splitValue.join('-'));
    }

    async function onSubmitUpdate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setSubmitUpdateDisabled(true)
        setUpdateMessage(<div className="card text-bg-dark"><div className="card-body">確認中...</div></div>)

        try {
            const formData = new FormData(event.currentTarget)
            formData.set("serialNumber", serialNumber.replace(/[^0-9]/g, ''))
            const response = await fetch('/api/coupons', {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(formData)),
            })
            const data = await response.json()
            if (!response.ok || data.errorMessage) {
                setUpdateMessage(<div className="card text-bg-danger"><div className="card-body">{data.errorMessage || "利用確認に失敗しました"}</div></div>)
            } else {
                setUpdateMessage(
                    <div className="card text-bg-success">
                        <div className="card-body">
                            <div>{data.message}</div>
                            <div className="mt-2 fw-bold">残り回数：{data.remaining}回 / {data.totalNumber}回</div>
                            <div>利用済み：{data.usedCount}回</div>
                        </div>
                    </div>
                )
            }
        } catch {
            setUpdateMessage(<div className="card text-bg-danger"><div className="card-body">通信に失敗しました。もう一度試してください。</div></div>)
        } finally {
            setSubmitUpdateDisabled(false)
        }
    }

    return (
        <div className="container mt-[30%]">
            <h1>券を利用する</h1>
            <p className="text-secondary">利用するたびに残り回数が1回ずつ減るよ。</p>
            <form onSubmit={onSubmitUpdate}>
                <div className="form-floating mb-3">
                    <input value={serialNumber} onChange={handleOnChange} className="form-control form-control-lg" type="text" id="serialNumber" name="serialNumber" required />
                    <label className="form-label" htmlFor="serialNumber">シリアル番号</label>
                </div>
                <div className="form-floating mb-3">
                    <input className="form-control form-control-lg" type="password" inputMode="numeric" id="passCode" name="passCode" required minLength={5} maxLength={5} pattern="[0-9]{5}" />
                    <label className="form-label" htmlFor="passCode">5桁のパスコード</label>
                </div>
                <button className="btn btn-primary btn-lg mb-3" type="submit" disabled={submitUpdateDisabled}>1回利用する</button>
            </form>
            {updateMessage}
        </div>
    )
}

import sha256 from "crypto-js/sha256";
import { kv } from "@vercel/kv";
import { NextRequest, NextResponse } from "next/server";
import { randomInt, timingSafeEqual } from "node:crypto";

function couponHash(serial: string, pin: string): Buffer {
  const salt = process.env.SALT;
  if (!salt || salt.length < 32) throw new Error("SALT must be at least 32 characters");
  return Buffer.from(sha256(`${pin}:${salt}:${serial}`).toString(), "hex");
}
function equalHash(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}
function generateId() {
  return Array.from({ length: 12 }, () => randomInt(0, 10)).join("");
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const number = Number(data.number);
    if (!Number.isInteger(number) || number < 1 || number > 99999)
      return NextResponse.json({ errorMessage: "回数は1回以上99999回以下にしてください" }, { status: 400 });
    const expiredAt = data.expiredAt;
    if (expiredAt && (typeof expiredAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(expiredAt) || Number.isNaN(Date.parse(expiredAt))))
      return NextResponse.json({ errorMessage: "有効期限は正しい日付で入力してください" }, { status: 400 });
    const passCode = String(data.passCode ?? "");
    if (!/^\d{5}$/.test(passCode))
      return NextResponse.json({ errorMessage: "パスコードは5桁の数字で入力してください" }, { status: 400 });

    let serialNumber = "";
    for (let i = 0; i < 8; i++) {
      const candidate = generateId();
      const result = await kv.set(candidate, {
        hash: couponHash(candidate, passCode).toString("hex"),
        expiredAt: expiredAt ? new Date(expiredAt + "T23:59:59.999Z").getTime() : null,
        number
      }, { nx: true });
      if (result === "OK") { serialNumber = candidate; break; }
    }
    if (!serialNumber) return NextResponse.json({ errorMessage: "番号の発行に失敗しました。もう一度試してください" }, { status: 503 });
    return NextResponse.json({ serialNumber });
  } catch (error) {
    console.error("Coupon creation failed", error);
    return NextResponse.json({ errorMessage: "発行に失敗しました。KVと環境変数の設定を確認してください" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const data = await req.json();
    const serial = String(data.serialNumber ?? "").replace(/\D/g, "");
    const pin = String(data.passCode ?? "");
    if (!/^\d{12}$/.test(serial)) return NextResponse.json({ errorMessage: "シリアル番号は12桁の数字で入力してください" }, { status: 400 });
    if (!/^\d{5}$/.test(pin)) return NextResponse.json({ errorMessage: "パスコードは5桁の数字で入力してください" }, { status: 400 });

    const coupon = await kv.get<{hash:string; expiredAt:number|null; number:number; usedAt?:string}>(serial);
    if (!coupon) return NextResponse.json({ errorMessage: "無効なシリアル番号です" }, { status: 404 });
    if (!equalHash(Buffer.from(coupon.hash, "hex"), couponHash(serial, pin)))
      return NextResponse.json({ errorMessage: "パスコードが違います" }, { status: 403 });
    if (coupon.usedAt) return NextResponse.json({ message: "この券は既に利用されています" });
    if (coupon.expiredAt && Date.now() > coupon.expiredAt)
      return NextResponse.json({ message: "この券は有効期限が切れています" });

    const result = await kv.eval(
      `local raw = redis.call('GET', KEYS[1])
       if not raw then return -1 end
       local obj = cjson.decode(raw)
       if obj.usedAt then return 0 end
       obj.usedAt = ARGV[1]
       redis.call('SET', KEYS[1], cjson.encode(obj))
       return 1`,
      [serial],
      [new Date().toISOString()]
    );
    if (Number(result) === 0) return NextResponse.json({ message: "この券は既に利用されています" });
    if (Number(result) !== 1) return NextResponse.json({ errorMessage: "利用確認に失敗しました" }, { status: 500 });
    return NextResponse.json({ message: `${coupon.number}回券が正常に利用されました` });
  } catch (error) {
    console.error("Coupon validation failed", error);
    return NextResponse.json({ errorMessage: "確認に失敗しました。KVと環境変数の設定を確認してください" }, { status: 500 });
  }
}
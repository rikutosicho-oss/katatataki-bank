import sha256 from "crypto-js/sha256";
import { kv } from "@vercel/kv";
import { NextRequest, NextResponse } from "next/server";
import { randomInt, timingSafeEqual } from "node:crypto";

type Coupon = {
  hash: string;
  expiredAt: number | null;
  // number / totalNumber / remaining are kept for compatibility with older coupons.
  number: number;
  totalNumber?: number;
  remaining?: number;
  totalServiceUses?: number;
  remainingServiceUses?: number;
  beatsPerSession?: number;
  createdAt?: number;
  usedAt?: string;
  lastUsedAt?: string;
};

function couponHash(serial: string, pin: string): Buffer {
  const salt = process.env.SALT;
  if (!salt || salt.length < 32) throw new Error("SALT must be at least 32 characters");
  return Buffer.from(sha256(pin + ":" + salt + ":" + serial).toString(), "hex");
}

function equalHash(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

function generateId() {
  return Array.from({ length: 12 }, () => randomInt(0, 10)).join("");
}

// 発行履歴：PINハッシュなどの秘密情報は返さない
export async function GET() {
  try {
    const serials = await kv.lrange<string>("coupon:history", 0, 49);
    const coupons = await Promise.all(serials.map(async (serial) => {
      const coupon = await kv.get<Coupon>(serial);
      if (!coupon) return null;

      const totalServiceUses = Number(coupon.totalServiceUses ?? coupon.totalNumber ?? coupon.number ?? 0);
      const remainingServiceUses = Number(
        coupon.remainingServiceUses ?? coupon.remaining ?? (coupon.usedAt ? 0 : coupon.number ?? 0)
      );
      return {
        serialNumber: serial,
        beatsPerSession: Number(coupon.beatsPerSession ?? 0),
        totalServiceUses,
        remainingServiceUses,
        usedServiceCount: Math.max(0, totalServiceUses - remainingServiceUses),
        createdAt: Number(coupon.createdAt ?? 0),
        expiredAt: coupon.expiredAt ?? null,
        status: remainingServiceUses <= 0
          ? "used"
          : (coupon.expiredAt && Date.now() > coupon.expiredAt ? "expired" : "active"),
      };
    }));
    return NextResponse.json({ coupons: coupons.filter(Boolean) });
  } catch (error) {
    console.error("Coupon history failed", error);
    return NextResponse.json({ errorMessage: "発行履歴を読み込めませんでした" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const serviceUses = Number(data.serviceUses ?? data.number);
    const beatsPerSession = Number(data.beatsPerSession);

    if (!Number.isInteger(serviceUses) || serviceUses < 1 || serviceUses > 99999)
      return NextResponse.json({ errorMessage: "サービス利用回数は1回以上99999回以下にしてください" }, { status: 400 });
    if (!Number.isInteger(beatsPerSession) || beatsPerSession < 1 || beatsPerSession > 99999)
      return NextResponse.json({ errorMessage: "肩をたたく回数は1回以上99999回以下にしてください" }, { status: 400 });

    const expiredAt = data.expiredAt;
    if (expiredAt && (typeof expiredAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(expiredAt) || Number.isNaN(Date.parse(expiredAt))))
      return NextResponse.json({ errorMessage: "有効期限は正しい日付で入力してください" }, { status: 400 });

    const passCode = String(data.passCode ?? "");
    if (!/^\d{5}$/.test(passCode))
      return NextResponse.json({ errorMessage: "パスコードは5桁の数字で入力してください" }, { status: 400 });

    let serialNumber = "";
    for (let i = 0; i < 8; i++) {
      const candidate = generateId();
      const coupon: Coupon = {
        hash: couponHash(candidate, passCode).toString("hex"),
        expiredAt: expiredAt ? new Date(expiredAt + "T23:59:59.999Z").getTime() : null,
        number: serviceUses,
        totalNumber: serviceUses,
        remaining: serviceUses,
        totalServiceUses: serviceUses,
        remainingServiceUses: serviceUses,
        beatsPerSession,
        createdAt: Date.now(),
      };
      const result = await kv.set(candidate, coupon, { nx: true });
      if (result === "OK") {
        serialNumber = candidate;
        break;
      }
    }

    if (!serialNumber)
      return NextResponse.json({ errorMessage: "番号の発行に失敗しました。もう一度試してください" }, { status: 503 });

    await kv.lpush("coupon:history", serialNumber);
    await kv.ltrim("coupon:history", 0, 49);

    return NextResponse.json({
      serialNumber,
      beatsPerSession,
      totalServiceUses: serviceUses,
      remainingServiceUses: serviceUses,
    });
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

    if (!/^\d{12}$/.test(serial))
      return NextResponse.json({ errorMessage: "シリアル番号は12桁の数字で入力してください" }, { status: 400 });
    if (!/^\d{5}$/.test(pin))
      return NextResponse.json({ errorMessage: "パスコードは5桁の数字で入力してください" }, { status: 400 });

    const coupon = await kv.get<Coupon>(serial);
    if (!coupon) return NextResponse.json({ errorMessage: "無効なシリアル番号です" }, { status: 404 });
    if (!equalHash(Buffer.from(coupon.hash, "hex"), couponHash(serial, pin)))
      return NextResponse.json({ errorMessage: "パスコードが違います" }, { status: 403 });
    if (coupon.expiredAt && Date.now() > coupon.expiredAt)
      return NextResponse.json({ errorMessage: "この券は有効期限が切れています" }, { status: 410 });

    // サービスを1回使うたびに、残りサービス利用回数をRedis上で原子的に1減らす
    const script = [
      "local raw = redis.call('GET', KEYS[1])",
      "if not raw then return -3 end",
      "local obj = cjson.decode(raw)",
      "local remaining = tonumber(obj.remainingServiceUses or obj.remaining)",
      "if not remaining then",
      "  if obj.usedAt then remaining = 0 else remaining = tonumber(obj.totalServiceUses or obj.totalNumber or obj.number) or 0 end",
      "end",
      "if remaining <= 0 then return -1 end",
      "local expiry = tonumber(obj.expiredAt or 0)",
      "if expiry > 0 and tonumber(ARGV[1]) > expiry then return -2 end",
      "remaining = remaining - 1",
      "obj.remainingServiceUses = remaining",
      "obj.remaining = remaining",
      "obj.lastUsedAt = ARGV[2]",
      "if remaining == 0 then obj.usedAt = ARGV[2] end",
      "redis.call('SET', KEYS[1], cjson.encode(obj))",
      "return remaining",
    ].join("\\n");

    const result = Number(await kv.eval(
      script,
      [serial],
      [Date.now().toString(), new Date().toISOString()]
    ));

    if (result === -1)
      return NextResponse.json({ errorMessage: "この券のサービス利用回数は残っていません" }, { status: 409 });
    if (result === -2)
      return NextResponse.json({ errorMessage: "この券は有効期限が切れています" }, { status: 410 });
    if (result < 0)
      return NextResponse.json({ errorMessage: "利用確認に失敗しました" }, { status: 500 });

    const totalServiceUses = Number(coupon.totalServiceUses ?? coupon.totalNumber ?? coupon.number);
    const beatsPerSession = Number(coupon.beatsPerSession ?? 0);

    return NextResponse.json({
      message: result === 0 ? "この券のサービス利用回数はすべて終了しました" : "サービス利用を1回記録しました",
      beatsPerSession,
      totalServiceUses,
      remainingServiceUses: result,
      usedServiceCount: totalServiceUses - result,
    });
  } catch (error) {
    console.error("Coupon validation failed", error);
    return NextResponse.json({ errorMessage: "確認に失敗しました。KVと環境変数の設定を確認してください" }, { status: 500 });
  }
}

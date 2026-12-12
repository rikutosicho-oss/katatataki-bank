import { ipAddress, next } from "@vercel/edge";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "10 s"),
  analytics: true,
});

export const config = { matcher: ["/api/coupons"] };

export default async function middleware(request: Request) {
  const ip = ipAddress(request) || "127.0.0.1";
  const { success } = await ratelimit.limit(ip);
  return success
    ? next()
    : NextResponse.json(
        { errorMessage: "少し時間をおいてからもう一度試してください" },
        { status: 429 }
      );
}

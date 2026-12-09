import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();
    const expectedUser = process.env.ADMIN_USERNAME;
    const expectedPassword = process.env.ADMIN_PASSWORD;
    const secret = process.env.ADMIN_SESSION_SECRET;

    if (!expectedUser || !expectedPassword || !secret || secret.length < 32) {
      return NextResponse.json({ error: "إعدادات حساب الإدارة غير مكتملة على الخادم." }, { status: 503 });
    }

    if (
      typeof username !== "string" || typeof password !== "string" ||
      !safeEqual(username, expectedUser) || !safeEqual(password, expectedPassword)
    ) {
      return NextResponse.json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة." }, { status: 401 });
    }

    const key = new TextEncoder().encode(secret);
    const token = await new SignJWT({ role: "owner", username: expectedUser })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("8h")
      .sign(key);

    const response = NextResponse.json({ success: true });
    response.cookies.set("nexora_admin_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 8
    });
    return response;
  } catch {
    return NextResponse.json({ error: "تعذر إكمال تسجيل الدخول." }, { status: 400 });
  }
}

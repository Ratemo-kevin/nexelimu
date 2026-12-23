import { NextResponse } from "next/server";
import { withSuperAdminContext, feePayments, feeInvoices, eq, sql } from "@nexelimu/db";

export async function POST(req: Request) {
  const payload = await req.json();
  const stkCallback = payload?.Body?.stkCallback;
  if (!stkCallback) return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });

  const checkoutId: string = stkCallback.CheckoutRequestID;
  const resultCode: number = stkCallback.ResultCode;
  const items: Array<{ Name: string; Value?: string | number }> = stkCallback.CallbackMetadata?.Item || [];
  const mpesaReceipt = String(items.find((i) => i.Name === "MpesaReceiptNumber")?.Value || "");

  await withSuperAdminContext(async (tx) => {
    const [payment] = await tx.select().from(feePayments).where(eq(feePayments.checkoutRequestId, checkoutId));
    if (!payment || payment.status === "CONFIRMED_VERIFIED") return;

    if (resultCode === 0) {
      await tx
        .update(feePayments)
        .set({ status: "CONFIRMED_VERIFIED", mpesaReceiptNo: mpesaReceipt || payment.mpesaReceiptNo })
        .where(eq(feePayments.id, payment.id));

      await tx
        .update(feeInvoices)
        .set({ paidKes: sql`${feeInvoices.paidKes} + ${payment.amountKes}`, updatedAt: new Date() })
        .where(eq(feeInvoices.studentId, payment.studentId));
    } else {
      await tx.update(feePayments).set({ status: "FAILED" }).where(eq(feePayments.id, payment.id));
    }
  });

  return NextResponse.json({ ResultCode: 0, ResultDesc: "Processed" });
}

import { describe, expect, it } from "vitest";
import {
  buildGuestTrackingEmail,
  buildOrderStatusEmail,
  buildPasswordResetEmail,
  escapeHtml,
} from "@/modules/notifications/resend";

describe("email templates & XSS escaping", () => {
  it("melakukan escaping karakter HTML berbahaya", () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
    );
  });

  it("membuat template email pelacakan tamu, status pesanan, dan reset sandi dengan aman", () => {
    const tracking = buildGuestTrackingEmail({
      orderNumber: "M1-20261227-ABC123",
      trackingUrl: "https://m1.example/pesanan/M1-20261227-ABC123?token=tok",
      recipientName: "<b>Adi</b>",
    });
    expect(tracking.subject).toContain("M1-20261227-ABC123");
    expect(tracking.html).not.toContain("<b>Adi</b>");
    expect(tracking.html).toContain("&lt;b&gt;Adi&lt;/b&gt;");

    const status = buildOrderStatusEmail({
      orderNumber: "M1-20261227-ABC123",
      newStatusLabel: "Dikirim",
      recipientName: "Adi",
      detailUrl: "https://m1.example/pesanan/M1-20261227-ABC123",
    });
    expect(status.subject).toContain("Dikirim");

    const reset = buildPasswordResetEmail({
      recipientName: "Adi",
      resetUrl: "https://m1.example/reset-password?token=abc",
    });
    expect(reset.html).toContain("reset-password");
  });
});

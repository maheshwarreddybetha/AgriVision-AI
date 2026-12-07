function createResendEmailDelivery({
  apiKey,
  from,
  fetchImpl = globalThis.fetch,
}) {
  if (!apiKey || !from) return null;
  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required for Resend email delivery.");
  }

  return async (email, code) => {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your AYVAM AI verification code",
        text: `Your AYVAM AI verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
        html: `<p>Your AYVAM AI verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
      }),
    });

    if (!response.ok) {
      const error = new Error(
        `Resend rejected the verification email (HTTP ${response.status}).`
      );
      error.code = `RESEND_${response.status}`;
      throw error;
    }
  };
}

module.exports = { createResendEmailDelivery };

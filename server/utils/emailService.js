const DEFAULT_EXPIRES_MINUTES = 30;
const DEFAULT_RESEND_API_URL = "https://api.resend.com/emails";

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getVerificationExpiryMinutes = () => {
  const parsed = Number(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_EXPIRES_MINUTES;
};

/**
 * Feature flag controlling mandatory email verification.
 * Defaults to true when omitted so deployments stay secure by default.
 */
const isEmailVerificationRequired = () => {
  const raw = process.env.EMAIL_VERIFICATION_REQUIRED;
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return true;
  }
  return String(raw).trim().toLowerCase() !== "false";
};

/**
 * Checks whether required Resend HTTPS API environment variables are set.
 */
const isEmailConfigured = () => {
  return Boolean(
    process.env.RESEND_API_KEY &&
      process.env.RESEND_API_KEY.trim() &&
      process.env.EMAIL_FROM &&
      process.env.EMAIL_FROM.trim()
  );
};

const createConfigurationError = () => {
  const err = new Error(
    "Email verification service is not configured on the server. Set RESEND_API_KEY and EMAIL_FROM (verified in Resend) in server/.env."
  );
  err.statusCode = 503;
  err.code = "EMAIL_NOT_CONFIGURED";
  return err;
};

/**
 * Sends an account verification email over HTTPS using the Resend Emails API.
 */
const sendVerificationEmail = async ({ to, name, token, role = "user" }) => {
  if (!isEmailConfigured()) {
    throw createConfigurationError();
  }

  const clientBaseUrl = (
    process.env.CLIENT_URL || "http://localhost:5173"
  ).replace(/\/+$/, "");
  const verificationUrl = `${clientBaseUrl}/verify-email?token=${encodeURIComponent(
    token
  )}`;
  const expiryMinutes = getVerificationExpiryMinutes();
  const fromAddress = process.env.EMAIL_FROM.trim();
  const resendApiUrl = (
    process.env.RESEND_API_URL || DEFAULT_RESEND_API_URL
  ).trim();

  const roleNote =
    role === "technician"
      ? "An administrator has created a FixFlow Technician account for you."
      : "Thank you for registering with FixFlow.";

  const textBody = [
    `Hello ${name},`,
    "",
    roleNote,
    "Please verify your email address before signing in by opening the link below:",
    verificationUrl,
    "",
    `This verification link expires in ${expiryMinutes} minutes and can only be used once.`,
    "If you did not expect this email, you can safely ignore it.",
  ].join("\n");

  const safeName = escapeHtml(name);
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Verify your FixFlow email address</h2>
      <p>Hello ${safeName},</p>
      <p>${roleNote}</p>
      <p>Please verify your email address before signing in:</p>
      <p style="margin: 24px 0;">
        <a href="${verificationUrl}" style="background-color: #2563eb; color: #ffffff; padding: 11px 20px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">
          Verify Email Address
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        If the button does not work, copy and paste this link into your browser:<br />
        <a href="${verificationUrl}">${verificationUrl}</a>
      </p>
      <p style="font-size: 13px; color: #64748b;">
        This link expires in ${expiryMinutes} minutes and can only be used once.
      </p>
    </div>
  `;

  let response;
  try {
    response = await fetch(resendApiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject: "Verify your FixFlow account",
        text: textBody,
        html: htmlBody,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (networkErr) {
    const err = new Error(
      `Resend API request failed: ${networkErr.message || "Network error"}`
    );
    err.statusCode = 502;
    throw err;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiMessage =
      data?.message || response.statusText || "Unknown Resend API error";
    const err = new Error(
      response.status === 401 || response.status === 403
        ? `Resend API authorization or sender verification failed: ${apiMessage}`
        : `Resend API error (${response.status}): ${apiMessage}`
    );
    err.statusCode = 502;
    throw err;
  }

  return {
    verificationUrl,
    emailId: data?.id || null,
  };
};

module.exports = {
  isEmailVerificationRequired,
  isEmailConfigured,
  createConfigurationError,
  getVerificationExpiryMinutes,
  sendVerificationEmail,
};

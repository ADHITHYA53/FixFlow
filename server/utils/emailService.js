const dns = require("dns").promises;
const net = require("net");
const nodemailer = require("nodemailer");

const DEFAULT_EXPIRES_MINUTES = 30;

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
 * Checks whether required SMTP configuration variables are present.
 */
const isEmailConfigured = () => {
  const hasHostAndPort = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT
  );
  if (!hasHostAndPort) return false;

  if (process.env.SMTP_ALLOW_UNAUTH === "true") {
    return true;
  }

  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
};

const createConfigurationError = () => {
  const err = new Error(
    "Email verification service is not configured on the server. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in server/.env."
  );
  err.statusCode = 503;
  err.code = "EMAIL_NOT_CONFIGURED";
  return err;
};

const createTransporter = async () => {
  if (!isEmailConfigured()) {
    throw createConfigurationError();
  }

  const rawHost = process.env.SMTP_HOST.trim();
  const port = Number(process.env.SMTP_PORT);
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;

  // Use the OS DNS resolver (dns.lookup) instead of Nodemailer's internal
  // dns.Resolver(), which ignores Windows DNS settings on loopback-c-ares setups.
  let connectHost = rawHost;
  if (!net.isIP(rawHost)) {
    const resolved = await dns.lookup(rawHost, { family: 4 });
    connectHost = resolved.address;
  }

  const tlsOptions = {};
  if (!net.isIP(rawHost)) {
    tlsOptions.servername = rawHost;
  }
  if (process.env.SMTP_TLS_REJECT_UNAUTHORIZED === "false") {
    tlsOptions.rejectUnauthorized = false;
  }

  const transportConfig = {
    host: connectHost,
    port,
    secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    ...(Object.keys(tlsOptions).length > 0 ? { tls: tlsOptions } : {}),
  };

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    transportConfig.auth = {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS,
    };
  }

  return nodemailer.createTransport(transportConfig);
};

/**
 * Sends an account verification email containing a one-time verification link.
 */
const sendVerificationEmail = async ({ to, name, token, role = "user" }) => {
  const transporter = await createTransporter();
  const clientBaseUrl = (
    process.env.CLIENT_URL || "http://localhost:5173"
  ).replace(/\/+$/, "");
  const verificationUrl = `${clientBaseUrl}/verify-email?token=${encodeURIComponent(
    token
  )}`;
  const expiryMinutes = getVerificationExpiryMinutes();
  const fromAddress =
    process.env.EMAIL_FROM ||
    (process.env.SMTP_USER
      ? `FixFlow Support <${process.env.SMTP_USER}>`
      : "FixFlow Support <no-reply@fixflow.local>");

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

  try {
    await transporter.sendMail({
      from: fromAddress,
      to,
      subject: "Verify your FixFlow account",
      text: textBody,
      html: htmlBody,
    });
  } catch (err) {
    if (err.code === "EAUTH" || err.responseCode === 535) {
      throw new Error(
        "SMTP authentication failed. Check SMTP_USER and SMTP_PASS in server/.env (Gmail requires a 16-character App Password)."
      );
    }
    throw err;
  }

  return { verificationUrl };
};

module.exports = {
  isEmailConfigured,
  createConfigurationError,
  getVerificationExpiryMinutes,
  sendVerificationEmail,
};

/**
 * OTP Service for SEENta
 * Dispatches real emails via the backend Nodemailer SMTP service,
 * while maintaining a seamless local fallback.
 */

const STORAGE_KEY = 'seenta_active_otps';
const EMAIL_LOG_KEY = 'seenta_sent_emails';
const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

function getStoredOTPs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveStoredOTPs(otps) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(otps));
  } catch (e) {
    console.error('Failed to save OTP to localStorage', e);
  }
}

function getStoredEmails() {
  try {
    return JSON.parse(localStorage.getItem(EMAIL_LOG_KEY)) || [];
  } catch {
    return [];
  }
}

function saveStoredEmail(emailData) {
  try {
    const list = getStoredEmails();
    list.unshift(emailData);
    localStorage.setItem(EMAIL_LOG_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (e) {
    console.error('Failed to save email log', e);
  }
}

export const otpService = {
  /**
   * Check if the real SMTP backend is online and configured
   */
  async checkBackendStatus() {
    try {
      const res = await fetch(`${API_URL}/status`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const text = await res.text();
        return text ? JSON.parse(text) : { status: 'ok', smtpConfigured: false };
      }
    } catch {
      // Backend not running or offline
    }
    return { status: 'offline', smtpConfigured: false };
  },

  /**
   * Dispatches OTP. Attempts real SMTP transmission via the backend API,
   * with local simulation fallback.
   */
  async sendOTP(email, recipientName = 'User') {
    let otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

    const otps = getStoredOTPs();
    otps[email.toLowerCase()] = {
      code: otp,
      expiresAt,
      attempts: 0,
      createdAt: Date.now()
    };
    saveStoredOTPs(otps);

    let isLiveDelivered = false;
    let liveMessage = '';

    // Dispatch real email via cloud mailer
    const response = await fetch(`${API_URL}/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, recipientName }),
      signal: AbortSignal.timeout(15000)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.delivered) {
      throw new Error(data.error || 'Failed to dispatch real verification email. Please check your connection or institutional email address.');
    }

    isLiveDelivered = true;
    liveMessage = data.message;

    // Refresh stored OTP with confirmed code
    const updatedOtps = getStoredOTPs();
    updatedOtps[email.toLowerCase()] = {
      code: otp,
      expiresAt,
      attempts: 0,
      createdAt: Date.now()
    };
    saveStoredOTPs(updatedOtps);

    // Save formatted simulation log
    const emailPayload = {
      id: 'msg_' + Date.now(),
      to: email,
      recipientName,
      subject: `[SEENta PUP Biñan] ${otp} is your verification code`,
      otp,
      isLiveDelivered,
      sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toLocaleDateString(),
      bodyHtml: `
        <div style="background-color: #f4f4f5; padding: 20px 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 520px; margin: auto; background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 14px; overflow: hidden;">
            <div style="border-top: 3px solid #800000; background-color: #ffffff; border-bottom: 1px solid #f0f0f0; padding: 20px 26px 16px 26px; text-align: left;">
              <div style="font-size: 20px; line-height: 1.1; color: #111111; letter-spacing: -0.4px;">
                <strong style="font-weight: 900;">SEEN</strong><span style="font-weight: 400;">ta</span>
              </div>
              <div style="color: #737373; font-size: 11px; font-weight: 500; margin-top: 4px;">
                PUP Bi&ntilde;an Campus &middot; Peer to Peer Lost &amp; Found
              </div>
            </div>
            <div style="padding: 26px 26px 22px 26px; text-align: left;">
              <p style="margin: 0 0 10px 0; font-size: 14.5px; color: #171717; font-weight: 600;">
                Mabuhay, ${recipientName}!
              </p>
              <p style="margin: 0 0 20px 0; font-size: 13.5px; line-height: 1.6; color: #525252;">
                You are verifying your account for the <strong style="color: #171717;">SEENta Peer to Peer Lost and Found Management System</strong> using your official PUP Webmail.
              </p>
              <div style="text-align: center; margin: 20px 0; background-color: #fafafa; border: 1px solid #e5e5e5; border-radius: 12px; padding: 22px 16px;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #737373; margin-bottom: 8px;">
                  Single-Use Security Code
                </div>
                <div style="font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #800000; font-family: 'Courier New', Courier, monospace; padding-left: 10px;">
                  ${otp}
                </div>
                <div style="font-size: 11px; color: #737373; margin-top: 8px;">
                  Valid for <strong style="color: #171717;">5 minutes</strong> &middot; Single use only
                </div>
              </div>
              <div style="margin: 16px 0 0 0; background-color: #fef2f2; border-left: 3px solid #800000; border-radius: 6px; padding: 11px 14px; font-size: 11.5px; color: #7f1d1d; line-height: 1.5;">
                <strong>Security Reminder:</strong> Never share this code with anyone. Campus administrators and security staff will never ask for your code.
              </div>
              <p style="margin: 18px 0 0 0; font-size: 11.5px; color: #737373; line-height: 1.5;">
                If you did not request this verification code, please ignore this email or report to the Campus Security Office.
              </p>
            </div>
            <div style="background-color: #fafafa; border-top: 1px solid #f0f0f0; padding: 14px 26px; text-align: center;">
              <p style="margin: 0; font-size: 10.5px; color: #737373; line-height: 1.5;">
                Polytechnic University of the Philippines<br/>
                Bi&ntilde;an Campus &middot; Zapote, Bi&ntilde;an City, Laguna
              </p>
            </div>
          </div>
        </div>
      `
    };

    saveStoredEmail(emailPayload);

    return {
      success: true,
      otp,
      expiresAt,
      isLiveDelivered,
      message: isLiveDelivered ? liveMessage : `OTP generated for ${email}`
    };
  },

  async verifyOTP(email, enteredCode) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = enteredCode.trim();

    // 1. Prioritize Server-Side Verification
    try {
      const response = await fetch(`${API_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode })
      });

      const text = await response.text();
      const data = text ? JSON.parse(text) : {};
      if (response.ok && data.valid) {
        return { valid: true };
      }
      if (data.error) {
        return { valid: false, error: data.error };
      }
    } catch {
      // Backend unreachable, fallback to client memory
    }

    // 2. Client-side fallback check
    const otps = getStoredOTPs();
    const record = otps[cleanEmail];

    if (!record) {
      return { valid: false, error: 'No OTP requested for this email. Please request a new code.' };
    }

    if (Date.now() > record.expiresAt) {
      delete otps[cleanEmail];
      saveStoredOTPs(otps);
      return { valid: false, error: 'OTP has expired. Please click "Resend Code" to receive a new one.' };
    }

    if (record.code !== cleanCode) {
      record.attempts = (record.attempts || 0) + 1;
      saveStoredOTPs(otps);
      if (record.attempts >= 5) {
        delete otps[cleanEmail];
        saveStoredOTPs(otps);
        return { valid: false, error: 'Too many incorrect attempts. Please request a fresh OTP.' };
      }
      return { valid: false, error: `Invalid OTP code. (${5 - record.attempts} attempts remaining)` };
    }

    delete otps[cleanEmail];
    saveStoredOTPs(otps);
    return { valid: true };
  },

  getLatestEmail(email = null) {
    const emails = getStoredEmails();
    if (!email) return emails[0] || null;
    return emails.find((e) => e.to.toLowerCase() === email.toLowerCase()) || emails[0] || null;
  },

  getAllEmails() {
    return getStoredEmails();
  }
};

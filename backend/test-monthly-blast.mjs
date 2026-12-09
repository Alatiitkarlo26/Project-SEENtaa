/**
 * Project SEENta — Safe Monthly Blast Test Trigger
 *
 * Exercises the exact End-of-Month Missing Items Digest email pipeline
 * against Supabase's active lost_item_reports and writes an execution log.
 *
 * Usage:
 *   node test-monthly-blast.mjs            # Sends real test digest to your 3 team accounts
 *   node test-monthly-blast.mjs --dry-run  # Preview only, no emails sent
 */

import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { db } from './db.js';
import { buildMonthlyDigestInnerHtml, escapeHtml } from './emailDigest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const isDryRun = process.argv.includes('--dry-run');

const TEST_RECIPIENT_EMAILS = new Set([
  'jiankarlohalatiit@iskolarngbayan.pup.edu.ph',
  'armijhonaaviles@iskolarngbayan.pup.edu.ph',
  'neilvenryancubaldo@iskolarngbayan.pup.edu.ph'
]);

function getManilaMonthKey() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}`;
}

async function sendDigestEmail({ to, recipientName, subject, heading, bodyText, customInnerHtml, actionUrl }) {
  const cleanEmail = to.trim().toLowerCase();
  const textBody = [
    `Mabuhay, ${recipientName}!`,
    '',
    heading,
    '--------------------------------------------------',
    bodyText,
    '',
    `View Missing Items on SEENta: ${actionUrl}`,
    '',
    'Polytechnic University of the Philippines',
    'Biñan Campus · Peer to Peer Lost & Found'
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #800000; padding: 16px 22px; color: #ffffff;">
        <div style="font-size: 16px; font-weight: 700; letter-spacing: 0.2px;">SEENta &bull; PUP Bi&ntilde;an Campus</div>
        <div style="font-size: 12px; color: #fde8e8; margin-top: 2px;">Peer-to-Peer Lost &amp; Found System</div>
      </div>
      <div style="padding: 22px;">
        <p style="margin: 0 0 8px 0; font-size: 14.5px; color: #171717; font-weight: 600;">Mabuhay, ${escapeHtml(recipientName)}!</p>
        <h2 style="margin: 0 0 14px 0; font-size: 17px; color: #800000; font-weight: 700;">${escapeHtml(heading)}</h2>
        ${customInnerHtml}
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 18px 0 6px 0;">
          <tr>
            <td align="center" style="border-radius: 9999px; background-color: #800000;">
              <a href="${actionUrl}" target="_blank" style="display: inline-block; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 11px 22px; border-radius: 9999px;">
                View Missing Items on SEENta &rarr;
              </a>
            </td>
          </tr>
        </table>
      </div>
      <div style="background-color: #fafafa; border-top: 1px solid #e5e5e5; padding: 12px 22px; font-size: 11px; color: #737373;">
        Automated Monthly Digest &bull; Polytechnic University of the Philippines &ndash; Bi&ntilde;an Campus
      </div>
    </div>
  `;

  if (process.env.GAS_MAILER_URL) {
    const gasRes = await fetch(process.env.GAS_MAILER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: cleanEmail, subject, text: textBody, html: htmlBody })
    });
    if (gasRes.ok) {
      return { success: true, mode: 'gas_https' };
    }
    const errText = await gasRes.text().catch(() => '');
    console.warn(`[GAS Mailer Fallback] HTTP ${gasRes.status}: ${errText.slice(0, 120)}`);
  }

  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  if (smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 10000
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"SEENta" <${smtpUser}>`,
      to: cleanEmail,
      subject,
      text: textBody,
      html: htmlBody
    });
    return { success: true, mode: 'smtp' };
  }

  return { success: false, mode: 'unconfigured', error: 'No mailer transport available' };
}

async function main() {
  const monthKey = getManilaMonthKey();
  const [lostReports, users] = await Promise.all([
    db.getLostReports(),
    db.getUsers()
  ]);

  const activeMissing = (lostReports || []).filter(
    (r) => !r.status || r.status === 'Active'
  );

  const recipients = (users || []).filter(
    (u) => u.email && TEST_RECIPIENT_EMAILS.has(u.email.toLowerCase())
  );

  const itemLines = activeMissing
    .map(
      (item, i) =>
        `${i + 1}. ${item.item_name} (${item.category || 'General'}) — Last seen: ${item.last_known_location || 'Campus'} on ${item.date_lost || 'N/A'}\n   Details: ${item.description || 'No description'}`
    )
    .join('\n\n');

  const bodyText = `Monthly Campus Lost & Found Digest (${monthKey})\n\nThe following ${activeMissing.length} missing item(s) are still unrecovered on PUP Biñan Campus. If you have seen or found any of these belongings, please post a Found Item listing on SEENta:\n\n${itemLines}`;
  const customInnerHtml = buildMonthlyDigestInnerHtml({ monthKey, activeMissing });
  const subject = `[SEENta TEST] End-of-Month Missing Items Digest (${monthKey}) — ${activeMissing.length} Unrecovered Item(s)`;
  const heading = `End-of-Month Missing Items Notice (${monthKey})`;
  const actionUrl = `${(process.env.FRONTEND_URL || 'https://seenta.vercel.app').replace(/\/$/, '')}/inventory`;

  console.log(`Active Missing Items: ${activeMissing.length}`);
  console.log(`Target Test Recipients (${recipients.length}): ${recipients.map((r) => r.email).join(', ')}`);

  if (isDryRun) {
    console.log('\n--- DRY RUN PREVIEW ---');
    console.log(`Subject: ${subject}`);
    console.log(bodyText);
    return;
  }

  let emailsDispatched = 0;
  let emailsFailed = 0;
  let lastMailerMode = 'none';

  for (const recipient of recipients) {
    try {
      const res = await sendDigestEmail({
        to: recipient.email,
        recipientName: recipient.full_name || recipient.first_name || 'Iskolar',
        subject,
        heading,
        bodyText,
        customInnerHtml,
        actionUrl
      });
      if (res.success) {
        emailsDispatched++;
        lastMailerMode = res.mode;
        console.log(`  [SENT via ${res.mode}] -> ${recipient.email}`);
      } else {
        emailsFailed++;
        console.error(`  [FAILED] -> ${recipient.email}: ${res.error}`);
      }
    } catch (err) {
      emailsFailed++;
      console.error(`  [ERROR] -> ${recipient.email}: ${err.message}`);
    }
  }

  const logEntry = {
    id: `mblast_test_${Date.now()}`,
    monthKey: `${monthKey}-test`,
    executedAt: new Date().toISOString(),
    triggerType: 'Manual Test Trigger (QA Verification)',
    status: emailsFailed === 0 && emailsDispatched > 0 ? 'Completed' : 'Partial/Failed',
    missingItemsCount: activeMissing.length,
    missingItemsSummary: activeMissing.slice(0, 20).map((item) => ({
      id: item.id,
      item_name: item.item_name,
      category: item.category,
      last_known_location: item.last_known_location,
      date_lost: item.date_lost
    })),
    recipientsTotal: recipients.length,
    emailsDispatched,
    emailsFailed,
    mailerMode: lastMailerMode
  };

  await db.createMonthlyBlastLog(logEntry);
  console.log(`\nLog recorded: ${logEntry.id} (${logEntry.status}, ${emailsDispatched}/${recipients.length} sent via ${lastMailerMode})`);
}

main().catch((err) => {
  console.error('[Test Monthly Blast] Error:', err.message);
  process.exit(1);
});

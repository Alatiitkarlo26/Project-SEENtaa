/**
 * Shared HTML builder for Project SEENta's End-of-Month Missing Items Digest email.
 * Uses email-client-safe table layouts and inline styles (Gmail / Outlook compatible).
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildMonthlyDigestInnerHtml({ monthKey, activeMissing = [] }) {
  const safeMonth = escapeHtml(monthKey);
  const count = activeMissing.length;

  const itemCardsHtml = activeMissing
    .map((item, idx) => {
      const name = escapeHtml(item.item_name || 'Unnamed Item');
      const category = escapeHtml(item.category || 'General');
      const location = escapeHtml(item.last_known_location || 'PUP Biñan Campus');
      const dateLost = escapeHtml(item.date_lost || 'N/A');
      const description = escapeHtml(item.description || 'No additional description provided.');

      return `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 12px 0; background-color: #fafafa; border: 1px solid #e5e5e5; border-left: 4px solid #800000; border-radius: 6px;">
          <tr>
            <td style="padding: 12px 14px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size: 14px; font-weight: 700; color: #171717; line-height: 1.35;">
                    ${idx + 1}. ${name}
                  </td>
                  <td align="right" style="vertical-align: top; white-space: nowrap; padding-left: 8px;">
                    <span style="display: inline-block; font-size: 11px; font-weight: 600; color: #800000; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 9999px; padding: 2px 8px;">
                      ${category}
                    </span>
                  </td>
                </tr>
              </table>
              <div style="margin: 6px 0 6px 0; font-size: 12px; color: #525252; line-height: 1.5;">
                <strong>Last Seen:</strong> ${location} &nbsp;&bull;&nbsp; <strong>Date Lost:</strong> ${dateLost}
              </div>
              <div style="margin: 0; font-size: 12.5px; color: #404040; line-height: 1.5;">
                ${description}
              </div>
            </td>
          </tr>
        </table>
      `;
    })
    .join('');

  return `
    <p style="margin: 0 0 12px 0; font-size: 13.5px; line-height: 1.6; color: #404040;">
      The following <strong>${count}</strong> reported missing item${count === 1 ? '' : 's'} remain unrecovered on
      <strong>PUP Bi&ntilde;an Campus</strong> for <strong>${safeMonth}</strong>. If you have seen or found any of these belongings,
      please post a <strong>Found Item</strong> listing on SEENta so we can reunite them with their owners.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 14px 0; background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 6px;">
      <tr>
        <td style="padding: 10px 14px; font-size: 12.5px; color: #92400e;">
          <strong>Monthly Digest Summary (${safeMonth}):</strong> ${count} active unrecovered item${count === 1 ? '' : 's'} listed below.
        </td>
      </tr>
    </table>
    ${itemCardsHtml}
  `;
}

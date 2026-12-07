function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const WELCOME_EMAIL_SUBJECT =
  'Welcome to YatraNest – Your Indian Adventure Begins! 🇮🇳';

export function buildWelcomeEmailHtml({ fullName, appUrl }) {
  const safeName = escapeHtml(fullName || 'Traveller');
  const cleanBaseUrl = String(appUrl || 'https://yatranest-7e0c5.web.app').replace(/\/$/, '');
  const exploreUrl = `${cleanBaseUrl}/destinations`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${WELCOME_EMAIL_SUBJECT}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FFF9EF;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;color:#252B29;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFF9EF;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DCCD;">
            <!-- Travel-themed Brand Header Banner -->
            <tr>
              <td style="background:linear-gradient(135deg,#10372B 0%,#174C3C 70%,#256450 100%);padding:34px 32px;text-align:left;">
                <p style="margin:0 0 8px 0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#E98B32;font-weight:700;">
                  YatraNest · Every Journey Finds Its Way
                </p>
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;color:#FFF9EF;font-weight:700;">
                  Your Indian Adventure Begins
                </h1>
              </td>
            </tr>

            <!-- Saffron Accent Strip -->
            <tr>
              <td style="height:5px;background-color:#E98B32;font-size:0;line-height:0;">&nbsp;</td>
            </tr>

            <!-- Main Body -->
            <tr>
              <td style="padding:32px 32px 24px 32px;font-size:15px;line-height:1.65;color:#252B29;">
                <p style="margin:0 0 16px 0;font-size:17px;font-weight:700;color:#174C3C;">
                  Hello ${safeName}!
                </p>

                <p style="margin:0 0 14px 0;">
                  Welcome to YatraNest!
                </p>

                <p style="margin:0 0 16px 0;">
                  We're delighted to have you join our travel community.
                </p>

                <p style="margin:0 0 20px 0;">
                  From the misty mountains of Kodagu to the beautiful beaches of Goa, from Rajasthan's royal heritage to Kerala's peaceful backwaters, India has countless experiences waiting for you.
                </p>

                <div style="background-color:#FFF9EF;border:1px solid #E7DEC9;border-radius:12px;padding:20px 22px;margin:0 0 24px 0;">
                  <p style="margin:0 0 12px 0;font-size:14px;font-weight:700;color:#174C3C;">
                    With YatraNest, you can:
                  </p>
                  <ul style="margin:0;padding:0 0 0 18px;color:#252B29;font-size:14px;line-height:1.7;">
                    <li>Discover amazing destinations across India.</li>
                    <li>Choose from Standard, Premium and Luxury travel packages.</li>
                    <li>Select shared or private transportation.</li>
                    <li>Customise your trip duration and travel experience.</li>
                    <li>Submit booking requests and manage your journeys.</li>
                  </ul>
                </div>

                <p style="margin:0 0 14px 0;">
                  Your next adventure is just around the corner!
                </p>

                <p style="margin:0 0 24px 0;">
                  Start exploring India with YatraNest.
                </p>

                <!-- Prominent Explore Destinations CTA -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 28px 0;">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#E98B32;">
                      <a href="${exploreUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:700;color:#252B29;text-decoration:none;border-radius:10px;">
                        Explore Destinations
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#C96F48;">
                  Every Journey Finds Its Way.
                </p>

                <p style="margin:18px 0 0 0;font-size:14px;color:#525B58;">
                  Warm regards,<br />
                  <strong style="color:#174C3C;">Team YatraNest</strong>
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#F7EFE2;padding:18px 32px;border-top:1px solid #E5DCCD;font-size:12px;line-height:1.5;color:#525B58;text-align:center;">
                You received this email because you verified your YatraNest account.<br />
                <a href="${cleanBaseUrl}" style="color:#174C3C;text-decoration:underline;">${cleanBaseUrl}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildWelcomeEmailText({ fullName, appUrl }) {
  const safeName = fullName || 'Traveller';
  const cleanBaseUrl = String(appUrl || 'https://yatranest-7e0c5.web.app').replace(/\/$/, '');

  return `Hello ${safeName}!

Welcome to YatraNest!

We're delighted to have you join our travel community.

From the misty mountains of Kodagu to the beautiful beaches of Goa, from Rajasthan's royal heritage to Kerala's peaceful backwaters, India has countless experiences waiting for you.

With YatraNest, you can:
- Discover amazing destinations across India.
- Choose from Standard, Premium and Luxury travel packages.
- Select shared or private transportation.
- Customise your trip duration and travel experience.
- Submit booking requests and manage your journeys.

Your next adventure is just around the corner!

Start exploring India with YatraNest: ${cleanBaseUrl}/destinations

Every Journey Finds Its Way.

Warm regards,
Team YatraNest`;
}

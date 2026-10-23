import { env } from "@/lib/env";

const FUCHSIA = "#E5007D";
const PEACH = "#FFC49A";
const PEACH_LIGHT = "#FFF0E5";
const WARM = "#FFFCF9";
const CARD = "#FFFFFF";
const INK = "#38232E";

export function brandedEmail({ title, body }: { title: string; body: string }) {
  const logo = `${env.siteUrl}/brand/logo.png`;
  return `<!doctype html>
<html>
  <head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800&family=Montserrat:wght@400;500;600&display=swap" rel="stylesheet" />
  </head>
  <body style="margin:0;padding:0;background:${PEACH_LIGHT};color:${INK};font-family:'Montserrat',Arial,Helvetica,sans-serif;font-weight:400;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${PEACH_LIGHT};padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:${CARD};border-radius:24px;overflow:hidden;border:1px solid ${PEACH};">
            <tr>
              <td style="background:${WARM};padding:20px 28px;text-align:center;">
                <img src="${logo}" alt="Tamraght Retreats" width="220" style="width:220px;height:auto;display:inline-block;" />
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 16px;font-family:'Nunito','Montserrat',Arial,sans-serif;font-size:26px;font-weight:800;letter-spacing:-0.02em;line-height:1.2;color:${FUCHSIA};">${escapeHtml(title)}</h1>
                <div style="font-size:16px;line-height:1.6;color:${INK};">${body}</div>
              </td>
            </tr>
            <tr>
              <td style="background:${FUCHSIA};padding:16px 28px;font-size:12px;font-family:'Montserrat',Arial,Helvetica,sans-serif;color:#ffffff;">
                Tamraght Retreats · marketplace booking records · paid split when a compatible provider is live
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

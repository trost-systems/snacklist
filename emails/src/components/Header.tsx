import { Img } from '@react-email/components';
import type { ReactElement } from 'react';
import { text, ui } from '../theme.ts';

export const LOGO_URL = 'https://snacklist.app/email/snacklist-apple-96.png';
const LOGO = ui.space[7];

/**
 * The Market apple and the "Snacklist" wordmark as live text. The apple's alt is empty because the
 * wordmark next to it already says the name; with images blocked the slot keeps its size and
 * the apple's colour, so the header still reads as logo plus name.
 */
export function Header(): ReactElement {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} border={0} data-skip-in-text="true" style={{ margin: `0 0 ${ui.space[4]}px 0` }}>
      <tbody>
        <tr>
          <td width={LOGO} height={LOGO} bgcolor={ui.light.brand} style={{ width: LOGO, height: LOGO, backgroundColor: ui.light.brand, borderRadius: ui.radius.md }}>
            <Img src={LOGO_URL} width={LOGO} height={LOGO} alt="" style={{ display: 'block', width: LOGO, height: LOGO, border: 0, borderRadius: ui.radius.md }} />
          </td>
          <td className="hl-text" style={{ ...text.wordmark, paddingLeft: ui.space[3] }}>Snacklist</td>
        </tr>
      </tbody>
    </table>
  );
}

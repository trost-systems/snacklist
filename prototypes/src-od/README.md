# OD · Onboarding Direct

Run npm ci, node build.mjs and node verify.mjs here. Chromium defaults to /usr/bin/chromium. Set VERIFY_CHROME for another installation. Serve prototypes/ as the root. Vercel serves committed files as-is.

The preview defaults to OD2. For example, /onboarding/od/?o=5&lang=de&theme=dark&text=150 opens OD5. Step jumps hold setup for inspection. Normal navigation advances automatically. Use Restart to replay a completed path.

## Measurement

Count each screen from first question to guest list inclusive, including automatic setup and OD0’s reminder picker. OD3 expands in place. Count navigation and choice taps, excluding typing, scrolling, optional changes and prototype controls. Use the first preset on OD4 and the default time elsewhere. OD0 chooses Just me and Decide later. Rows use a 15-item fixture. Vertical overflow counts scrollable screens, including the list, at 150%. Buttons must be completely reachable inside their scroll area.

The verifier compares against metrics.json. To deliberately refresh after a design change, run node verify.mjs --record, inspect the changes and run node verify.mjs again. Screenshots cover the guest path and large German dark paywalls. No app, real analytics, notifications or billing are involved.

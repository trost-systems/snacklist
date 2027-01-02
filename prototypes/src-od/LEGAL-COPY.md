# OD copy record

Prototype for review only. No account, payment, notification or analytics service runs.

- OD0 models the signed-out OB-R2 path in app/lib/shell/r2_screen.dart at 5b3b8ce8. Its demo is static, its picker is inline and its account prompt is simulated.
- build.mjs reads both app/l10n ARBs. HA2 uses heardAboutTitle and the eleven answer keys in a stable order for comparison. Other stays last. Premium actions use premiumBuyYearly, premiumBuyMonthly and premiumBuyLifetime.
- Illustrative US prices follow the OB LEGAL-COPY.md record ($24.99 yearly, $3.99 monthly and $149.99 once). The same numeric amounts in euros come from app/ios/Snacklist.storekit. Purchases stop at an account prompt.
- The concise renewal, household and consent text in phone.js is draft copy. Consent covers discovery source and paste use only. List text, exact times and household answers are excluded. Both choices lead to the list. Neither sends data.
- Browser storage is per option for mock items, checked state and reminder settings. Restart begins a fresh draft. Reaching the guest list again replaces the previous sample for that option.

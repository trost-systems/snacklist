# Release checklist

## Keep one campaign and three channel records

Use a private campaign page for the decision, version, review player, original file, exact title, copyable caption, rights, disclosure choices, account and requested action. Link one Content record per channel. Reuse an existing record when the key matches. Keep the reference creator’s original date and count separate from this release.

Store one original per version in restricted storage. Put the **same stable file link, byte count and SHA-256** on the campaign and each channel record. Embedded review videos are often compressed. The publisher downloads the original on its own computer and compares the bytes and hash. A matching local sync or a playable preview cannot establish that the right file arrived.

## Check the packet offline

Work in a private folder outside the repository. Use a fresh packet per cut, with paths relative to its directory. For a handoff over Notion and Drive, fill the following shape with the actual private values. The identifiers and handles here are placeholders.

```json
{
  "version": "cut-01",
  "language": "en",
  "brand_version": "approved-pack-version",
  "evidence": "Describe the repeated mechanism or matched comparison.",
  "sources": ["https://example.org/original-one", "https://example.org/original-two"],
  "provenance": "rights.md",
  "campaign": "https://app.notion.com/p/<campaign-id>",
  "master": {
    "file": "master.mp4",
    "bytes": 0,
    "sha256": "<master-digest>",
    "drive": "https://drive.google.com/file/d/<file-id>/view"
  },
  "caption": {"file": "caption.txt", "sha256": "<caption-digest>"},
  "prepared_youtube_title": "The 5-4-3-2-1 grocery method",
  "disclosure_notes": "List the audience, synthetic media and applicable brand labels.",
  "destinations": {
    "YouTube Shorts": {"key": "cut01_youtube", "account": "@channel", "page": "https://app.notion.com/p/<video-id>"},
    "Instagram": {"key": "cut01_instagram", "account": "@reels", "page": "https://app.notion.com/p/<reel-id>"},
    "TikTok": {"key": "cut01_tiktok", "account": "@shorts", "page": "https://app.notion.com/p/<post-id>"}
  }
}
```

Use 32 lowercase hex digits for each Notion page ID. Hash the exact file bytes including caption line endings. Use Python 3.9+ with time zone data and ffprobe. From the skill directory, with `PACKET` pointing to the private JSON file, run the relevant command.

```sh
python3 -B scripts/check_release.py "$PACKET"
python3 -B scripts/check_release.py "$PACKET" --caption-only
python3 -B scripts/check_release.py "$PACKET" --rows "$CONTENT_JSON" --ledger "$LEDGER"
```

The first command checks local files and prints a review summary. The second returns the caption alone. The third compares two private exports.

- **Content** is a JSON object with a `results` array. Each row has `Key`, `Channel`, `Campaign` (a one-page URL array or its JSON string), `url` (Content page), `Stage`, `Live URL` and `date:Published:start`. The last two stay blank until confirmed.
- **Ledger** is an object keyed by Content key. A live entry contains `status` equal to `live`, `channel` equal to `youtube`, `instagram` or `tiktok`, `account`, `language`, `url` and `live_at`. Use offset-aware ISO timestamps. Omit a pending post from the live ledger.

The checker never posts or fetches URLs. Its account reference is the packet, so verify the intended brand handles independently against the owner’s approval. It cannot verify licences, real source quality, all sales copy, platform settings or actual publication. A mismatch means reconcile the evidence. A successful check grants no authority.

## Handoff and approval

1. Confirm the current avatar, helpful bio and website on each public brand profile. If TikTok lacks a website field, confirm the approved plain-text domain in the bio. Check a fresh mobile view after an ambiguous save. Let the owner handle any login challenge. Never substitute a personal profile.
2. Ask the owner to confirm the exact version, digest, title, caption, named accounts, visibility, labels, timing with offset and action. One decision can cover the named batch. Stay within that scope. A changed master needs a new version and decision.
3. The designated publisher checks the native account, live feed, processing uploads, drafts and queue before acting. Verify preview, cover, crop, sound and copy. Check YouTube’s audience setting, applicable synthetic content labels, TikTok’s own-brand setting and unintended cross-posts. No unapproved boost, schedule or extra destination.
4. Save the actual title if verified separately. A publisher’s chat label may differ. Never infer the public time from a planned slot or another channel.

**Private handoff template**

> Review only. Open [campaign] and match [version, original file ID, byte count and SHA-256] after download. Check [brand accounts], profiles, settings and existing copies. Return each channel’s status and any blocker. No upload or publication.

## Reconcile status

| Evidence | Content stage | Next action |
| --- | --- | --- |
| Draft or review file | Draft or Review | Check the file and copy. |
| Direct approval and all conditions met | Approved | Perform only the authorized action. |
| Scheduled, processing or uncertain | Submitted | Check that account with the publisher. No retry or measurement clock. |
| Verified public link on the intended account and actual time | Live | Move the campaign to Running on its first live post. Record that key once. Keep sibling stages separate. |
| Results and decision captured | Reviewed | Record the next check or close the campaign. |

Read back the current records before and after updating them. A lagging board is a reason to check with the existing uploader. Never start a competing upload.

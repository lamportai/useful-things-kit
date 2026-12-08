# Email capture (launch standard c)

Status 2026-12-07: **off.** No Kit account exists, so no tool page and no site page shows an email form. `config.json` `emailCapture.enabled` is `false`; while it is false the kit renders no block, the page CSP keeps `form-action 'none'`, and the check fails any page that carries the block. There is never a "coming soon" form that takes an address and drops it.

Provider: Kit (kit.com) Free plan. Nobody is emailed except people who confirmed. No buying or importing lists.

## What the block is

One email field and one button ("Send me the next tool"), no pre-checked boxes, placed after the sources on every tool page and on `/tools/`. Its small print says the truth the rest of the page cannot: this form is the one part of the page that sends what you type, the address goes to Kit, a confirmation email comes first, unsubscribe is one click, sender Lamport Labs, LLC, with a link to the privacy page. The markup is in `bin/kit.mjs` `emailBlock()`.

## Turning it on (in this order; each step is a gate in the build)

1. **Account.** Whoever makes it uses the brand inbox (hello@lamportai.com), the Free plan, no card, and stops at any identity check. Making it is a sign-up, so the owner approves it first. Set `accountCreated` to that day's date.
2. **Sender details in Kit.** Sender name "LamportAI", sender address on the brand, and the physical address below. Kit prints its own address and unsubscribe footer; check it matches `footer.txt`.
3. **Double opt-in.** In the Kit form settings, turn on the confirmation email (Kit calls it "send incentive email" or "confirm subscription"; FIELD VERIFY that it is on the Free plan). Set `doubleOptInConfirmed` to the date you saw it on.
4. **Test sign-up.** Sign up a test address on the Kit form. It must get the confirmation email and only show as a subscriber after the click. Set `testSignupConfirmed` to that date. Then remove the test subscriber.
5. **Privacy page.** The live lamportai.com `/privacy/` must say that addresses typed in the email form go to Kit, are used only for these emails, and how to unsubscribe. That is a site release with its own review. Then set `privacyNamesKit` to `true`.
6. **Form URL.** Set `formAction` to the Kit form's https URL. Its origin must be in `allowedFormOrigins` (`https://app.kit.com` now; FIELD VERIFY on the real form, and the reviewer adds a different origin only after seeing it). The field name in the block is `email_address`; check it against the Kit form's own embed code.
7. Change each tool's `privacy` line to "Nothing you type into the tool leaves your browser" (no mention of email there), then a separate reviewer rereads every privacy statement on the page (answer, steps, FAQs, description), makes each name the email form as the one exception, and sets tool.json `emailCopyReviewed` to "<reviewer> YYYY-MM-DD". The build refuses otherwise.
8. Set `enabled` to `true`, rerun `node kit/bin/kit.mjs all <slug>` for each tool and `index tools`. Every page's CSP `form-action` opens to that one origin. A separate reviewer and `/visual-gate` look at the block before any deploy.

If any field is missing while `enabled` is true, the build stops with the list of what is missing.

## Every email (CAN-SPAM)

- Footer: `footer.txt`, word for word: sender Lamport Labs, LLC; the public mailing address 33175 Temecula Pkwy Suite A8011, Temecula, CA 92592; why they get it; one-click unsubscribe, honored right away by Kit. `{{ unsubscribe_url }}` is the Kit merge tag as we understand it: FIELD VERIFY in the Kit editor. Kit also adds its own unsubscribe and address footer.
- Honest subject line that says what is inside. "From" names the brand.
- No home address, no phone beyond the business line, no person's surname.
- Broadcasts are outside messages: the owner approves each one before it sends.

## Site plan

The same block goes on lamportai.com `/tools/` (already wired in `template/tools-index.html`) and, in a later site release, in the main site footer. That site release is separate from the kit and waits for the account and the privacy page; nothing here touches the live site.

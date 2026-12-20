# Door and invitations: device check

Use a disposable Postgres database called `bawwab_fixture` on loopback. Do not use a copied production database, real guest data, or live events. Keep external providers off. On a machine with a local Postgres instance, export `DATABASE_URL`, `APP_URL` and a throwaway `AUTH_SECRET`. Use `pnpm db:migrate`, then `pnpm exec tsx scripts/seed-door-fixture.ts`. The script prints fixture links and sign-ins. Drop the fixture database when done. For physical phones, serve this local fixture through an HTTPS origin the test phones trust; camera permission requires a secure context. Use a second screen or print the test QR. Do not reuse a real admin account or share test sign-ins or door links publicly.

| Device and OS | Browser and version | Locale | Result and notes |
| --- | --- | --- | --- |
| iPhone | Safari | EN / AR | Pending |
| Android | Chrome | EN / AR | Pending |

- Preview a template, publish, open generic and personal links, submit an RSVP, and verify the owner sees it. Edit and republish without creating a new link. Confirm an unpublished link does not show invitation or guest data.
- Allow camera access, scan a fixture QR, confirm attendance, then repeat the scan. The count must not increase on the repeat. Try low light. Deny or revoke camera permission and verify manual entry still works.
- With the door page open, save the list, go offline, scan and check in a different fixture guest, reconnect, and confirm the pending count and the owner report. Repeat on two phones with one shared fixture guest and sync in reverse order. Verify that one check-in remains.
- Save the door list offline, revoke a different fixture guest from the owner session on a connected device, and verify the door staff see a review message on reconnect.
- At mobile width, switch both the invitation and the door controls to Arabic and repeat the main steps. Verify focus, mixed Arabic and Latin text, no clipped controls, and legible status messages.

Later milestones: use a disposable admin account to test authenticator setup, login and recovery, then check that canceling admin confirmation leaves records unchanged. Test the calendar shortcut with iPhone Calendar and Google Calendar. Record only the device, OS, browser, locale, pass/fail and fixture-only screenshots. Do not include fixture credentials, invitation tokens or personal data in release notes.

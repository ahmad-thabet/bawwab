# Candidate CSP preview plan

This release does not change the existing enforcement policy in `next.config.ts`
and does not enable a reporting endpoint. This checklist is for a future
operator-approved experiment for [issue #164](https://github.com/ahmad-thabet/bawwab/issues/164).

1. Use a disposable deployment with synthetic guests. Keep the existing enforced
   header and frame exception. Add a separate report-only candidate on that
   deployment, never on the operator's live domain without approval.
2. Start with script policy. Follow the [Next.js 15 CSP guide](https://nextjs.org/docs/15/app/guides/content-security-policy)
   for request-scoped nonces. Test before changing style rules: templates use
   inline styles for event accents. Review which routes would move from static
   to dynamic rendering, along with cache, response time, and hosting impact.
3. Use local browser events to collect effective directive and disposition only.
   Do not send full reports, request paths, source locations, or invitation and
   door credentials to an outside analytics endpoint. Compare ordinary fixtures
   in English and Arabic on mobile and desktop: sign-in, the editor preview
   frame, public invitations and RSVP, offline QR behavior, and audit pages.
4. Keep enforcement as a separate change that can be reverted. If scripts,
   styling, frames or performance regress, remove the candidate from the test
   deployment and keep the existing policy. Do not flip enforcement before
   reviewing the test results and getting the operator's go-ahead.
'''

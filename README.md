# TraceFold
A local-first defensive log timeline demo. Open index.html in a browser and try the built-in synthetic dataset. Nothing is uploaded; there are no server calls or third-party runtime dependencies. Input is JSON Lines only. Run the parser checks with `node test.js`.

The viewer normalises timezone-qualified ISO timestamps to UTC, preserves file order when timestamps tie, flags timestamps that go backwards relative to the immediately preceding timed input, and separates records with missing timestamps from malformed rows. The same timestamp or a source clock error can make real event ordering ambiguous. This is a triage aid, not forensic proof. The demo supports up to 1 MB and 5,000 lines.

## GenHacks checklist
- Track: AI, Agentic Systems, Cybersecurity, and Dev Tools (defensive security / developer tools; the prototype uses no AI at runtime).
- Join the hackathon on Devpost. Review the source, try another synthetic sample, and add your own improvements before presenting the work.
- After you approve public sharing, put the reviewed code in a public repository. Never include employer logs, credentials, or personal data.
- Record a video of up to three minutes and enable embedding on YouTube or Vimeo. Demo the input order, the UTC-sorted view, the missing-clock bucket, and the error filter. Explain why the UI refuses to put undated events on the timeline.
- Disclose tools used: this starter code and documentation were generated with ChatGPT assistance. Describe your actual contribution, distinguishing original changes from assistance. Any later tools or libraries must also be listed.
- Submit the project page, code link, demo URL and track before Dec 27 2026 at 03:30 IST. Target Dec 26 evening.

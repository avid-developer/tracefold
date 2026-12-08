# TraceFold / Incident Workbench

Three services logged the same failed checkout. The gateway knows about a 502; the inventory worker knows about a database pool timeout. Its clock also disagrees with the order service. TraceFold lets you follow the request without trusting that clock comparison as proof of what caused what.

## Run it

Open `index.html` next to its JS and CSS files, or use the standalone `tracefold.html` if downloaded from the release package. No build, accounts, API keys, server, runtime dependencies or model required. Use the built-in incident first:
1. Open **ord-7f2** and compare the two explicit parent→child links with the clock warning.
2. Click **Inspect error** to jump to the inventory log at its original filename and line number.
3. Switch to **ord-810** to see a neighboring request travel through the same services without a logged error.
4. Open **Input report** to see why the malformed line and the unrelated health-probe event are not on either request.

## Import

One JSON object per line, up to 5 MB and 20,000 lines combined. Supported inputs include common aliases for service/source, message/body, trace ID, span ID, parent span ID, severity, HTTP status and error code. See `sample.js` for three variants. This is not a full OTLP decoder. A log without a trace ID is never guessed into a request. Import stays in memory; there are no runtime network calls or storage writes. Files are never sent to a server by the app.

## Evidence and limits

- Exact IDs join records; conflict, cycles and missing parents prevent the questionable links from being trusted.
- Source timestamps are displayed in UTC; time is not used to infer a parent/child link. A child apparently starting before its parent's earliest observed event is reported as a clock conflict, not proof of skew.
- An explicit downstream error is a candidate when structurally connected to upstream symptoms. Competing signals remain ambiguous. A 5xx alone has no diagnosed source. This is evidence for investigation, not a root-cause guarantee.
- The example, organization and logs are entirely synthetic. No employer data or code was used.

Run `node --test test.js` for parser, linkage and diagnosis tests. Browser checks use imported fixture files and the example workflow.

## GenHacks and AI disclosure

Track: AI, Agentic Systems, Cybersecurity, and Dev Tools (developer tooling). ChatGPT generated the implementation, test and demonstration materials. TraceFold does not use AI at runtime.

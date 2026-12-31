# Changelog

Notable changes to FHIR MCP Server on Synthetic Records. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-31

The first version: a proof of concept on made-up data.

### Added

- A server for the Model Context Protocol, specification 2026-07-28, with four read-only tools: `find_patients`, `get_patient_summary`, `list_results` and `get_prior_auth_case`. Clients of the 2025 specification get the same four.
- Two ways to connect: standard input and output, and HTTP on this computer only.
- One resource with where the records come from, and one prompt that asks for a record behind each sentence.
- Six made-up patients as FHIR R4 records, and five made-up requests for a prior authorization.
- A record number behind each fact, and “not found”, “not final” and “records disagree” as parts of the answer.
- Notes and documents as `quoted_text`, with two planted orders to try it on.
- A log line for each call, also for a refused one.
- `npm run ask`, for a first answer without an assistant.
- A demo page that replays a recorded session: the question, the answer and the log line of nine steps.

### Known limits

- A mark on a quote is a hint. An assistant can still follow what the quote says, and that wasn’t tested.
- No sign-in, so it’s for one computer and not for a network.
- Tried with the official client package only. No assistant and no inspector has been connected yet.
- No FHIR validator has checked the records, and nobody from the field has read or tried this.

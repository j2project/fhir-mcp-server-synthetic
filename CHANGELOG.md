# Changelog

Notable changes to FHIR MCP Server on Synthetic Records. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.1] - 2027-01-01

### Changed

- The summary rules are a newer copy from Visit Prep. They read the status of an allergy only from the standard list of codes. This server already refused any other, so no answer about the six made-up patients changes.
- The README says how to connect an assistant more safely.
- The shared parts of the page are version 1.3.0 of the library. The skip link keeps its color when you point at it, and with large text on a phone the name no longer runs behind the header buttons. Git also ignores `.env` files.

## [0.1.0] - 2026-12-31

The first version: a prototype on made-up data.

### Added

- A server for the Model Context Protocol, specification 2026-07-28, with four read-only tools: `find_patients`, `get_patient_summary`, `list_results` and `get_prior_auth_case`. Clients of the 2025 specification get the same four.
- Two ways to connect: standard input and output, and HTTP on this computer only.
- One resource with where the records come from, and one prompt that asks for a record behind each sentence.
- Six made-up patients as FHIR R4 records, and five made-up requests for a prior authorization.
- A record number behind each fact, and “not found”, “not final” and “records disagree” as parts of the answer.
- Notes, documents and the policy’s own words as `quoted_text`, with two planted orders to try it on.
- Lists of 20 rows at most, with a hint how to get the next ones.
- A log line for each call of a tool, also for a refused one.
- `npm run ask`, for a first answer without an assistant, with its warnings and gaps.
- A demo page that replays a recorded session: the question, the answer and the log line of nine steps.

### Fixed before the first release

- What an independent AI review found, fifteen points in all. Three were serious: an order hidden in several short reactions stood in the server’s own sentence, blood pressure got “mmHg” whatever the record said, and “not found” counted the records wrong. All of it is in [Defects](docs/defects.md).

### Known limits

- A mark on a quote is a hint. An assistant can still follow what the quote says, and that wasn’t tested.
- No sign-in, so it’s for one computer and not for a network.
- Tried with the official client package only. No assistant and no inspector has been connected yet.
- An AI reviewer has checked this version. No person from the field has read or tried it, and no FHIR validator has checked the records.

/** The four tools. A fifth needs a decision record of its own: docs/adr/0001-four-questions-and-no-search.md */
import { findPatients } from './find-patients.ts';
import { listResults } from './list-results.ts';
import { patientSummary } from './patient-summary.ts';
import { priorAuthCase } from './prior-auth-case.ts';
import type { Tool } from './tool.ts';

export const TOOLS: readonly Tool[] = [findPatients, patientSummary, listResults, priorAuthCase];

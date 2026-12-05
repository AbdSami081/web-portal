# Final Audit Report — SAP Business One Web Portal

**Date:** 2026-12-03
**Scope:** Full backend (`SAP_BUSINESS_ONE_WEB_API`, 29 controllers) and frontend (`web-portal`) audit, plus design and build of the Audit & Activity Logs module.
**Full detail:** `audit/AUDIT_LOG.md` (36 numbered entries, append-only, chronological). This document is the summary; the log is the record of truth.

## Executive Summary

This engagement started from one real incident — a user's authorization silently disappeared with no way to investigate why — and grew into a full audit after that investigation surfaced a concrete, reproducible mechanism (an unauthenticated endpoint plus a destructive save pattern) and exposed that the portal had no audit trail at all to answer "why did X happen" for anything.

The audit found **10 unauthenticated or improperly-authorized endpoints**, several of them Critical (arbitrary SQL execution by any logged-in user, the ability for any authenticated user to approve or reject any document, an unauthenticated arbitrary file-read), alongside a number of injection and data-integrity bugs. **14 bugs were fixed directly** in this pass — all were isolated, correctness-restoring changes with no legitimate behavior to break. **9 findings remain open, flagged for your explicit sign-off**, because fixing them changes who can do what, and that is not a call to make unilaterally. The Audit & Activity Logs module itself was built in full — data model, backend hooks, and all 7 frontend pages — and compiles cleanly, but has not been exercised against a live SAP connection.

## Fixed in this pass (14)

| ID | Area | Fix |
|---|---|---|
| AL-010 | Frontend | Authorization page Save button race condition (stale/empty permission submits) |
| AL-012 | Frontend | Added correctly filter-scoped "Select All" to Copy Authorization dialog (new feature) |
| AL-013 | Backend+Frontend | WP_ login restriction + scoped field-access user visibility (approved, high-impact) |
| AL-017 | Backend | Unescaped OData filter injection in `GetDataByServiceLayerAsync` |
| AL-019 | Backend | Path traversal bypass (rooted/UNC paths) in `AttachmentsController.DisplayAttachment` |
| AL-020 | Backend | Client-controlled `CompanyDB` enabling cross-tenant access + HANA SQL injection in `ReportingAPIController` |
| AL-026 (partial) | Backend | FMS SQL denylist hardened against `SELECT...INTO`/`MERGE` bypass |
| AL-028 | Backend | `ResubmitWpDraft` missing ownership check (IDOR), brought in line with its 3 sibling endpoints |
| AL-031 | Backend | OData injection fixes: `MasterController.GetAllDocumentUDFs`, `InventoryController` search filters, `DraftController.FindDraftByNumber` |
| AL-032 | Frontend | Document-header fetch race condition, independently present in all 4 document modules (Sales/Purchase/Inventory/Production) |
| AL-033 | Frontend | `InvDocumentLayout` Submit button not covering the approval-check async window |
| AL-034 | Frontend | Report-access admin page had the same race-condition bug as AL-010, with no mitigation at all |
| AL-035 | Frontend | `DocumentSpecialRightsModal` missing remount key (defensive) |
| AL-011 | Backend | Multi-tenant connection bug across 5 call sites — **you fixed this yourself**, independently, mid-session; verified correct |

Every fix is a pure correctness restoration with no removed capability — nothing that worked legitimately before will behave differently now, except AL-013, which is a deliberate, approved, portal-wide login restriction you confirmed explicitly during planning.

## Flagged for your sign-off — not fixed (9)

These all share one property: fixing them **restricts who can currently do something**, and only you can say whether anything legitimate depends on that. Ranked by severity:

| ID | Severity | Finding | Why it's not fixed |
|---|---|---|---|
| AL-027 | **Critical** | Any authenticated user can approve/reject/reopen **any** native SAP approval request by id — no check they're an actual approver | The real fix needs `ApprovalRequestBinder.ResolveStageApproverIdsAsync` wired in; getting it subtly wrong risks blocking every legitimate approver. Recommend fixing first, with careful manual testing. |
| AL-026 | **Critical** | Any authenticated user can execute arbitrary `SELECT` SQL via FMS, and author/delete FMS query-library + approval-routing rows | No admin-role concept exists to safely gate this against (only `isSuperAdmin`); need your decision on intended RBAC before restricting it |
| AL-029 | **Critical** | `WpApprovalController`'s entire approval-engine config surface (templates/stages/approvers) has no admin gate — a user could add themselves as an approver for their own documents | Same RBAC decision needed as AL-026 |
| AL-024 | **Critical** | `DocumentsController` is fully unauthenticated, with an unvalidated `resourceName` allowing arbitrary Service Layer entity reads | Needs both `[Authorize]` and a resource allow-list; flagged as the single most urgent item here |
| AL-016 | Critical | `ItemMasterController` fully unauthenticated | Adding auth could break an existing anonymous integration — needs your confirmation none exists |
| AL-018 | Critical | `FinancialController` fully unauthenticated — unauthenticated GL journal read/write | Same reasoning as AL-016 |
| AL-019 (auth part) | Critical | `AttachmentsController` fully unauthenticated (the path-traversal bug itself is fixed; the missing `[Authorize]` is not) | Same reasoning as AL-016 |
| AL-001 | Critical | `AuthorizationController` mostly unauthenticated — the original mechanism behind this engagement's starting incident | Same reasoning; this is the one most directly tied to why this audit happened |
| AL-025 | High | No document-type rights check on any create/update action across Sales/Purchase/Production/Inventory — only Close is checked | Core-flow change affecting every document controller; needs sign-off before touching |
| AL-030 | High | `WpApprovalController` writes are unguarded full-replace with no transaction | Bundled with AL-002's pattern-level fix, deferred as a single future pass |
| AL-002 | High | `SaveUserAccessAsync`/`SaveDocumentRightsAsync`/`SaveReportAccessAsync` delete-then-insert with no guard | Same reasoning |
| AL-021 | High | `ReportingAPIController.SaveReportAccess` has no ownership/role check | Needs a decision on the intended rule (admin-only vs. self-service) |

**Recommendation:** fix AL-027 and AL-024 first — they're the most severe and least likely to have a legitimate dependent. AL-026/AL-029 need an RBAC decision before anything can move. AL-016/AL-018/AL-019/AL-001 are a single pattern (just add `[Authorize]`) once you confirm nothing anonymous currently depends on them.

## Lower-severity findings, documented but not actioned (AL-004, AL-005, AL-006, AL-015, AL-022, AL-023)

Secrets in `appsettings.json` (needs environment confirmation before touching), module-access enforcement being frontend-only, CORS allowing any origin with credentials, swallowed exceptions in `NotificationsController`, and internal exception messages leaking to clients across several controllers. None of these block anything else — see their individual `AUDIT_LOG.md` entries for detail.

## The Audit & Activity Logs module (built)

Two new UDTs (`@WP_AUDIT_LOG`, `@WP_AUDIT_CLICK`), a mass-authorization-removal classifier (the feature that would have answered this engagement's original question had it existed), hooks at login/logout, authorization changes, document create, and approval decisions, and all 7 frontend pages including session replay and a reporting dashboard. Full detail in `AUDIT_LOG.md` entry AL-036.

**This has not been run against a live SAP connection.** Both projects compile cleanly, but the UDTs don't exist on any real company DB yet, and no browser/SAP-credential access was available in this environment to click through it. AL-036's Phase E note lists the exact 8-step verification to run before trusting it in production.

## What to do next

1. Decide on AL-027 and AL-024 (the two most severe, least-ambiguous fixes) and tell me to proceed.
2. Decide on an RBAC model (or confirm `isSuperAdmin`-only is acceptable) so AL-026/AL-029 can be resolved.
3. Confirm whether any anonymous integration depends on AL-016/AL-018/AL-019/AL-001 before `[Authorize]` is added back.
4. Provision `web-portal-audit-udts-config.json` against a test company DB and run the AL-036 verification checklist.
5. Commit the changes in both repos — none of this was committed, per your instruction; everything is sitting in the working tree.

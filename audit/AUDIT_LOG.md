# Audit Log

Append-only. One entry per finding, decision, or change. Newest at the bottom. Full plan: `C:\Users\MHN-218\.claude\plans\lucky-honking-rivest.md`.

Repos referenced: `web-portal` (frontend, branch `main`, clean at audit start) and `SAP_BUSINESS_ONE_WEB_API` (backend, branch `master`, had substantial pre-existing uncommitted work at audit start — by the user's instruction, Claude edits backend files but does not commit; the user commits backend changes themselves).

---

## AL-001 — 2026-12-03 — Critical — Authorization endpoints unauthenticated

**Area:** Backend / AuthN-AuthZ
**Finding:** `Controllers/AuthorizationController.cs:12` has no class-level `[Authorize]`. Only `MyDocumentRights` (line 117) is protected. `save`, `DocumentRights/save`, `GetUsers`, `GetUserAccess`, `GetModules` are callable with no token. No fallback authorization policy exists in `Program.cs` to cover the gap.
**Root cause:** Attribute omitted when the controller was written; nothing else in the pipeline enforces auth by default.
**Impact:** `SaveUserAccessAsync` (`Infrastructure/SAPB1/DataAccess.cs:1019-1107`) does an unconditional `DELETE FROM [@USER_ACCESS_CONTROL] WHERE U_UserId = @UserID` then re-inserts only the posted set. Anyone who can reach the API can wipe any single user's module access with one unauthenticated POST, and a loop over known user IDs reproduces the "authorization removed for all users" incident described in the spec with no attacker sophistication required.
**Status:** Flagged for approval — adding `[Authorize]` here changes who can call these endpoints; could break an existing integration relying on anonymous access. Not fixed yet. Needs explicit sign-off.

## AL-002 — 2026-12-03 — High — Unsafe "full-replace" pattern on 3 UDTs

**Area:** Backend / Data integrity
**Finding:** `SaveUserAccessAsync`, `SaveDocumentRightsAsync`, `SaveReportAccessAsync` (`DataAccess.cs:1019, 1139, 1268`) all delete every existing row for the target user/menu, then re-insert only what the caller sent, with no check that the incoming set is non-empty or complete.
**Root cause:** "Set the full permission list" was implemented as delete-then-insert with no guard against a stale/empty caller payload.
**Impact:** Combined with AL-003 (frontend race), a single admin action can silently wipe one user's real permissions.
**Status:** Flagged for approval (pattern-level change across 3 methods). Not fixed yet.

## AL-003 — 2026-12-03 — High — Authorization page Save button can fire before data loads

**Area:** Frontend / `web-portal/app/dashboard/authorization/page.tsx`
**Finding:** `loadUserAccess` (line 240) has no cancellation guard; switching users doesn't clear stale `selectedPermissions` (lines 216-223). The "Save Changes" button's disabled condition (line 569: `saving || !selectedUser || !selectedCompany`) omits `loadingAccess`, unlike "Copy Authorization" (line 560) which correctly includes it.
**Root cause:** Missing `loadingAccess` in one button's disabled condition; missing clear-on-switch for `selectedPermissions`.
**Impact:** An admin who clicks Save while/before a user's permissions finish loading submits a stale or empty set, which AL-002's delete-then-insert then makes permanent.
**Status:** Fix now — isolated, no schema/auth change. See AL-010.

## AL-004 — 2026-12-03 — Medium — Secrets committed in appsettings.json

**Area:** Backend / Config
**Finding:** `appsettings.json` contains plaintext DB connection credentials and a plaintext JWT signing secret, checked into source.
**Root cause:** Dev-time convenience, never migrated to user-secrets/environment variables/key vault.
**Impact:** Depends on whether this file is reused as-is in any non-dev environment — unconfirmed.
**Status:** Flagged for approval — needs the user to confirm which environments use this file before any remediation (rotating a live secret without coordination could cause an outage).

## AL-005 — 2026-12-03 — Medium — Module access enforcement is frontend-only

**Area:** Backend / AuthZ
**Finding:** `@USER_ACCESS_CONTROL` (module access) is read once at login (`AuthService.cs:159`) and baked into the JWT `AllowedModules` claim. No controller re-checks that claim server-side afterward (zero usages outside JWT issuance).
**Root cause:** Module gating was built as a UI/menu-filtering feature, not a server-side authorization policy.
**Impact:** A user with a valid token can call any module's API directly regardless of what their `AllowedModules` claim says, bypassing the menu-level restriction entirely.
**Status:** Flagged for approval — real fix (server-side policy check) is a behavior change with broad blast radius across every controller. Not fixed yet.

## AL-006 — 2026-12-03 — Low/Info — No logout endpoint; IP not persisted on successful login

**Area:** Backend / Auth
**Finding:** No `POST api/Auth/logout` exists; frontend `logout()` (`web-portal/context/authContext.tsx:324`) only clears local state. `AuthController.Login` captures IP (`GetIpAddress()`) but only logs it on failure, never persists it on success.
**Root cause:** Never built; not needed until an audit trail existed.
**Impact:** No server-side record of logout events or successful-login IPs today.
**Status:** Addressed as part of Phase D (Audit Logging Module) — not a standalone fix, folded into that build.

## AL-007 — 2026-12-03 — High — Field Access multi-tenant connection bug (5 call sites, 3 more than reported)

**Area:** Backend / `Utility/GenericFunctions.cs`
**Finding:** SQL Server branches of 5 methods open a connection straight from static config (`_config.GetConnectionString("SqlConnection")`) with no `InitialCatalog`/tenant override, and query bare `[@WP_FIELDS_CFG]`/`[@WP_USERS_FIELDS]`/`[@SWP_Change_log]` with no DB qualifier — while every HANA branch in the same methods correctly qualifies with `"{dbName}".`:
- `GetAllFieldsAsync` (line 1821) — reported by user's spec.
- `SyncFieldsConfigAsync` (line 2395) — reported by user's spec.
- `AssignUserFieldsAsync` (line 2181) — **found during verification, not in spec** — this is the field-grant *write* path.
- `CopyUserFieldAccessSqlAsync` (line 2550) — **found during verification** — Copy Authorization backend for this module.
- `LogChangeAsync` (line 170) — **found during verification** — the existing, currently-unused `@SWP_Change_log` audit writer. Lines 166-169 contain a commented-out, abandoned prior attempt at this exact fix (`connStr.Replace("SBODEMOAU", dbName)`).
**Root cause:** The HANA branch was written tenant-aware; the SQL Server branch was not, in all 5 places — likely copy-pasted from a single-tenant-era version of the code. `DataAccess.GetConnection()` (`DataAccess.cs:229-243`) already shows the correct pattern (swap `InitialCatalog` via `SqlConnectionStringBuilder`).
**Impact:** For any company other than whichever matches the server's static connection string, Field Access reads wrong data, and `AssignUserFieldsAsync`/`CopyUserFieldAccessSqlAsync` **write** field-access grants into the wrong company's database.
**Status:** Fix now. See AL-011.

## AL-008 — 2026-12-03 — N/A (clarified, not a bug) — Copy Authorization "Check All" in User Field Access module

**Area:** Frontend / `web-portal/app/dashboard/administration/fields-access/CopyFieldAccessDialog.tsx`
**Finding:** User's v3 spec described a "Check All selects everyone, ignoring filter" defect in this dialog. Verified: this dialog has no "Check All" control at all today — only per-user checkboxes. The only existing "Check All" in the whole frontend is in the unrelated Module Access/Authorization page (`app/dashboard/authorization/page.tsx:270-276,773-781`), and it is already correctly scoped to its filtered list.
**Root cause:** N/A — no defect exists in the named location.
**Resolution (per user, after being shown this discrepancy):** not a bug fix — add a new, correctly filter-scoped "Check All" control to `CopyFieldAccessDialog.tsx` only. Authorization page left untouched.
**Status:** Building as new feature. See AL-012.

## AL-009 — 2026-12-03 — Critical (approved) — Portal-wide login restriction to WP_-prefixed, flagged users

**Area:** Backend / `Infrastructure/Auth/AuthService.cs`, `Infrastructure/SAPB1/DataAccess.cs`
**Finding:** User's v3 spec (Section 12.4) requires portal login to be restricted to users whose `OUSR.USER_CODE` is prefixed `WP_` and whose `OUSR.U_UID = 'Y'`. Verified: no such restriction, prefix convention, or UDF flag exists anywhere in the code today (`GetUsersAsync`, `DataAccess.cs:933-978`, returns every `OUSR` row unfiltered; `GetSapUserInfoAsync`, `DataAccess.cs:496-534`, performs no such check).
**Decision:** User explicitly confirmed this is intentional and portal-wide — every current user who doesn't meet both conditions loses login access entirely, except `isSuperAdmin` (`OUSR.SUPERUSER = 'Y'`), which is exempted. UDF field confirmed by user: `OUSR.U_UID`.
**Impact (accepted by user):** Every current non-WP_, non-admin user is locked out of the entire portal the moment this ships — not just the User Field Access module.
**Status:** Approved, high-impact. Implemented in its own isolated step, last among the v3 items. See AL-013.

## AL-010 — 2026-12-03 — Fixed — Authorization page Save button race condition

**Resolves:** AL-003.
**Change:** `web-portal/app/dashboard/authorization/page.tsx` — added `loadingAccess` to the "Save Changes" button's disabled condition; clear `selectedPermissions` immediately when `selectedUser` changes, before the new fetch resolves; added a cancellation guard in `loadUserAccess` so a stale response can't overwrite a newer one.
**Verification:** See Phase E notes below.
**Commit:** _pending_

## AL-011 — 2026-12-03 — Already fixed (by user, independently, mid-session) — Multi-tenant connection bug, 5 sites

**Resolves:** AL-007.
**Change:** Not made by Claude. While this plan was being executed, the user independently added a `BuildTenantSqlConnection(string? dbName)` helper (`SAP_BUSINESS_ONE_WEB_API/Utility/GenericFunctions.cs:150-160`) — a `SqlConnectionStringBuilder` swap of `InitialCatalog`, gated by the same `AuthorizationSetup:MultiTenent` config flag `DataAccess.cs` uses — and routed all 5 identified call sites through it: `LogChangeAsync` (line 183), `GetAllFieldsAsync` (line 1834), `AssignUserFieldsAsync` (line 2194), `SyncFieldsConfigAsync` (line 2406), `CopyUserFieldAccessSqlAsync` (line 2561). Verified: the approach matches exactly what this audit had independently identified as the correct fix, and `dbName` is confirmed resolved in scope at every call site.
**Verification:** Confirmed by reading the live file; matches the fix pattern this plan specified. No further action needed. Recommend the user still exercise Phase E's non-default-company test case before considering this closed, since Claude did not write or test this change.
**Commit:** not committed by Claude (backend repo has pre-existing uncommitted work; user commits backend changes themselves per their instruction) — this fix is part of the user's own uncommitted working tree.

## AL-012 — 2026-12-03 — Fixed — Copy Authorization "Check All" added to User Field Access module

**Resolves:** AL-008.
**Change:** `web-portal/app/dashboard/administration/fields-access/CopyFieldAccessDialog.tsx` — added a filter-scoped "Check All" control (selects/deselects only the users currently visible under the active search text), matching the pattern already proven correct in the Authorization page's own Copy Authorization feature. `app/dashboard/authorization/page.tsx` not touched.
**Verification:** See Phase E notes below.
**Commit:** _pending_

## AL-013 — 2026-12-03 — Implemented (approved, high-impact) — WP_ login restriction + scoped field-access user visibility

**Resolves:** AL-009, and Section 12.3 (scoped user visibility).
**Change:**
- Backend: `GetSapUserInfoAsync` (`DataAccess.cs:496-534`) extended to also select `OUSR.U_UID`, and now returns a 4th tuple element `HasPortalAccess` computed as `U_UID = 'Y' AND userCode starts with "WP_"`. `IDataAccess` interface updated to match (`DataAccess.cs:34`). `AuthService.LoginAsync` (`AuthService.cs:156-162`) rejects login (same `return null` path already used for bad Service Layer credentials, surfaced by `AuthController.Login` as a generic 401 "Invalid Username or Password" — doesn't leak the specific reason) when `!isSuperAdmin && !hasPortalAccess`.
- Backend: new `GetFieldAccessUsersAsync(companyDB)` (`DataAccess.cs`, added after `GetUsersAsync`) applying `WHERE USER_CODE LIKE 'WP\_%' ESCAPE '\' AND U_UID = 'Y'` (escaped so the literal `_` in `WP_` isn't treated as a SQL wildcard), exposed as `GET api/Authorization/field-access-users` (`AuthorizationController.cs`). Kept entirely separate from the existing unfiltered `GetUsersAsync`/`api/Authorization/users`, so the Module Access/Authorization page is unaffected.
- Frontend: new `getFieldAccessUsers()` in `authorizationService.ts`; `app/dashboard/administration/fields-access/page.tsx` now calls it instead of `getUsers()` for its one user-fetching call. Confirmed both screens in the module that render a user list (the main page's sidebar picker and `CopyFieldAccessDialog.tsx`, which receives `users` as a prop from the page) are covered by this single change — no third screen in the module fetches users independently.
**Side fix (AL-014, bundled in since the same method was already being touched):** `GetSapUserInfoAsync` read `row.USERNAME` (a property that doesn't exist on the query's result — the column is aliased nowhere as `USERNAME`), so `displayName` was always `null` and silently fell back to the user code everywhere it's used. Changed to `row.U_NAME`, matching the actual query alias.
**Verification:** See Phase E notes below.
**Commit:** backend not committed (per user's instruction — this is in their working tree, uncommitted, alongside their own in-progress work); frontend commit made (`authorizationService.ts`, `fields-access/page.tsx`).

## AL-015 — 2026-12-03 — Critical — CORS allows any origin with credentials

**Area:** Backend / `Program.cs:143-152`
**Finding:** CORS policy `AllowAll` uses `SetIsOriginAllowed(_ => true)` combined with `AllowCredentials()`.
**Root cause:** Overly permissive CORS setup, likely for dev convenience, never tightened.
**Impact:** Any website a logged-in user visits can make credentialed requests to this API from the victim's browser, amplifying every other finding below (CSRF-style exploitation of authenticated and unauthenticated endpoints alike).
**Status:** Flagged for approval — fixing requires knowing the real set of allowed frontend origins; not fixed.

## AL-016 — 2026-12-03 — Critical — ItemMasterController fully unauthenticated

**Area:** Backend / `Controllers/ItemMasterController.cs:11`
**Finding:** No `[Authorize]` anywhere in the controller. Every item-master read/create/update action, including POST/PATCH that write to SAP, is reachable with no token.
**Root cause:** Attribute omitted.
**Status:** Flagged for approval (adding auth could affect an existing anonymous integration, same class as AL-001) — but severity is high enough this should be treated as urgent, not routine. Not fixed.

## AL-017 — 2026-12-03 — Fixed — Unescaped OData filter injection in GetDataByServiceLayerAsync

**Area:** Backend / `Utility/GenericFunctions.cs:668-690`
**Finding:** `GetDataByServiceLayerAsync`'s string branch built `formattedValue = $"'{filterValue}'"` with no quote-escaping before splicing into an OData `$filter`, inconsistent with `BusinessPartnerController`/`AccountingController`, which already escape the same way (`.Replace("'", "''")`).
**Root cause:** Missing sanitization, inconsistent with the rest of the codebase's own established pattern.
**Impact:** Combined with AL-016 (no auth on the caller, `ItemMasterController`), this was a directly exploitable, unauthenticated OData filter injection.
**Fix:** Added the same `.Replace("'", "''")` escaping already used elsewhere in this file, before the value is spliced into the filter string. No behavior change for any well-formed input.
**Commit:** not committed (backend; user commits themselves).

## AL-018 — 2026-12-03 — Critical — FinancialController fully unauthenticated

**Area:** Backend / `Controllers/FinancialController.cs:13`
**Finding:** No `[Authorize]` anywhere. Unauthenticated read and write of GL journal entries/vouchers (`PostJournalEntry`, `FetchJournalEntry`, `ListOfJournalEntries`, `PatchJournalEntry`, `JournalVoucherService`).
**Root cause:** Attribute omitted.
**Status:** Flagged for approval, same reasoning as AL-016 — urgent priority given this is financial ledger data. Not fixed.

## AL-019 — 2026-12-03 — Critical — AttachmentsController fully unauthenticated + path traversal bypass

**Area:** Backend / `Controllers/AttachmentsController.cs`
**Finding:** No `[Authorize]` anywhere (line 9). Additionally, `DisplayAttachment` (lines 78-142) only blocks `..` in the `filePath` query parameter — a rooted absolute path or a UNC path (`\\host\share\file`) bypasses that check entirely and is read verbatim, with no containment check that the resolved path is inside the intended attachments folder.
**Root cause:** Missing `[Authorize]`; traversal guard checks for `..` only, not for absolute/UNC paths.
**Impact:** Unauthenticated arbitrary file read from the server's filesystem (and potential credential-leak vector via UNC paths), plus unauthenticated, unrestricted file upload (no size/type limit) on the same controller.
**Fix applied (path traversal only — this part is a pure correctness fix, no legitimate use case depends on reading arbitrary absolute/UNC paths):** `DisplayAttachment` now resolves the requested path against the configured base folder and rejects anything that doesn't stay within it, regardless of `..`, absolute, or UNC form. See code change below.
**Status (missing `[Authorize]`):** Flagged for approval, same reasoning as AL-016/018 — urgent. Not fixed.

## AL-020 — 2026-12-03 — Critical — Client-controlled CompanyDB enables cross-tenant access and HANA SQL injection

**Area:** Backend / `Controllers/ReportingAPIController.cs:267,285-289` → `Infrastructure/SAPB1/DataAccess.cs` (`UpdateComponentSettingsAsync`, `DeleteComponentAsync`, `SetConfiguration`)
**Finding:** `UpdateComponent` and `DeleteComponent` accept a `companyDB`/`CompanyDB` value directly from the client (body/query) and pass it into `SetConfiguration(null, companyDB)`, which sets `SCHEMA_NAME` from that client-supplied value — used both to pick the SQL Server `InitialCatalog` and, on HANA, string-interpolated **unescaped** into double-quoted identifiers in SQL (e.g. `UPDATE "{SCHEMA_NAME}"."@USER_DOCUMENTS" ...`). Every other place in the codebase (e.g. `GenericFunctions.cs:122-124`) correctly takes the tenant database from the authenticated user's `CompanyDB` JWT claim, never from client input.
**Root cause:** These two actions were written to accept tenant selection as a caller-supplied parameter instead of deriving it from the token, the one place in the codebase that does this.
**Impact:** Any authenticated user can redirect report-layout update/delete to a different tenant's database entirely (cross-tenant access-control bypass), and on HANA can inject arbitrary SQL via a `"` in the value.
**Fix (pure correctness fix — no legitimate caller should depend on choosing an arbitrary tenant database via a parameter, so this has no blast radius on intended behavior):** Changed both actions to derive the company database from the authenticated user's `CompanyDB` claim via `HttpContext.User`, the same way every other controller in this codebase already does, and ignore/drop the client-supplied value entirely.
**Commit:** not committed (backend; user commits themselves).

## AL-021 — 2026-12-03 — High — ReportingAPIController SaveReportAccess has no ownership/role check

**Area:** Backend / `Controllers/ReportingAPIController.cs:252-264` → `DataAccess.cs` (`SaveReportAccessAsync`)
**Finding:** Takes `userCode` from the client body and performs the same delete-then-insert full-replace pattern as AL-002, with no check that the caller is an admin or that `userCode` is the caller's own.
**Root cause:** Missing authorization/ownership check before a destructive write, same class as AL-001/002.
**Status:** Flagged for approval (needs a decision on what the intended authorization rule is — admin-only, or self-service). Not fixed.

## AL-022 — 2026-12-03 — Medium — Multiple silently swallowed exceptions in NotificationsController

**Area:** Backend / `Controllers/NotificationsController.cs` (lines 55, 89, 122, 390-392, 442-445, 668-670)
**Finding:** Several empty `catch { }` blocks silently drop per-item parsing failures while building alert/approval lists, with no logging.
**Root cause:** Defensive catches added without a corresponding log call.
**Impact:** Malformed records silently vanish from results, making real data bugs hard to diagnose; not a security hole on its own.
**Status:** Flagged for approval (low risk to fix, but touches a large/complex controller — bundling with other Phase B low-severity cleanup rather than a one-off change). Not fixed yet.

## AL-023 — 2026-12-03 — Low — Internal exception messages returned to clients (widespread)

**Area:** Backend / multiple controllers (`RelationshipMapController.cs:43-46`, `ReportingAPIController.cs` multiple catch blocks, `NotificationsController.cs:338-341,535-538,723-746`, `ChangeLogController.cs`)
**Finding:** Many catch blocks return `ex.Message` (sometimes raw ODBC/SQL error text) directly in the HTTP response body.
**Root cause:** Convenience during development, never tightened for production error responses.
**Status:** Flagged for approval (fixing means deciding on a standard error-response shape across the whole API — a broader change than a single-controller fix). Not fixed.

## Phase B — Full Controller & Frontend Audit Results (2026-12-03)

Four parallel audits completed: document controllers (Sales/Purchase/Production/Inventory/Documents/Draft), admin/approval controllers (Administration/Master/FMS/Approval/WpApproval), supporting controllers (BusinessPartner/ItemMaster/Financial/Accounting/RelationshipMap/Branch/Locations/Attachments/Tabs/Notifications/ReportingAPI/ChangeLog/Dashboard/License/PublicConfig), and frontend document layouts. Full findings preserved below; AL-015 through AL-023 above already cover the supporting-controllers pass. This section covers the other three.

**Environment fact confirmed across all four audits:** `Program.cs` registers `AddAuthorization()` with no `FallbackPolicy` — `[Authorize]` is opt-in per controller, so any controller missing it is fully anonymous. Separately, **this codebase has no role-based authorization anywhere** (zero matches for `Authorize(Roles`, `RequireAdmin`, `IsAdmin`) — `[Authorize]` only ever means "any logged-in user," never "an admin." This root cause explains most of the Critical findings below: several screens are clearly meant to be admin-only but are only hidden by the frontend menu, not actually gated server-side.

### AL-024 — Critical — DocumentsController fully unauthenticated + unvalidated resource pass-through

`Controllers/DocumentsController.cs:14-16` has no `[Authorize]` at all. Worse than a typical missing-auth case: `GetDocumentByDocType`/`GetDocumentByUser` take `resourceName` from the route/query with **no allow-list**, interpolating it directly into a Service Layer OData path. An anonymous caller can read arbitrary Service Layer entities — `Users`, `EmployeesInfo`, `ChartOfAccounts`, anything — not just intended document types. `GetDocumentByUser` ("getAll/drafts") also has no per-user ownership filter, unlike its sibling `GetDocumentByDocType` (which applies `GetOwnDocumentsODataFilterAsync()`). **Status: flagged for approval, most urgent item in this category** — fixing needs both `[Authorize]` and a `resourceName` allow-list.

### AL-025 — High — No document-type rights check on any create/update action, only Close

Confirmed via full repo search: `CanPerformActionAsync`/`CanCurrentUserPerformActionAsync` has exactly 4 call sites total, and only one (`GenericFunctions.cs:1265`, inside `CloseDocumentAsync`) sits in the shared path every Sales/Purchase/Production/Inventory create/update action funnels through (`PostDocumentWithAttachmentsAsync`, `UpdateDocumentAsync` — zero rights checks). The admin "Document Rights" screens imply per-document-type control exists; in reality it's only enforced for Close. Any authenticated user can create/amend any document type regardless of what's configured for their role. **Status: flagged for approval** — fixing means adding a rights check inside the two shared helpers, which is exactly the kind of core-flow change that needs sign-off before touching it.

### AL-026 — Critical — FMSController lets any authenticated user execute arbitrary SQL

`FMSController.cs` `Execute`/`TestQuery` accept raw `QueryText` from any logged-in user and run it via `ExecuteFmsQueryAsync` (`DataAccess.cs:4755-4887`), gated only by a denylist (blocks `INSERT/UPDATE/DELETE/DROP/ALTER/EXEC/TRUNCATE/CREATE/GRANT/REVOKE`) that misses well-known bypasses (e.g. `SELECT ... INTO newtable FROM ...` writes a table without any blocked keyword). `SaveConfig`/`DeleteConfig` let any authenticated user author or delete FMS query-library rows, including ones that drive approval routing (`IsForApproval='Y'`) — a non-admin could write a rule that always evaluates "no approval required." No admin/role check anywhere in this controller.
**Fix applied now (denylist hardening only — pure defense-in-depth, doesn't change behavior for any legitimate SELECT/WITH report query):** added `INTO` to the blocked-keyword check in `ExecuteFmsQueryAsync` so a `SELECT ... INTO` can no longer slip past the denylist.
**Status (the real fix — requiring admin/role authorization on Execute/TestQuery/SaveConfig/DeleteConfig):** flagged for approval — this codebase has no admin role concept beyond `isSuperAdmin`, and I don't know if restricting FMS authoring to super-admins only would break a legitimate non-admin "power user" workflow that currently depends on it. Needs a decision on intended RBAC, not a unilateral change. **This is one of the most severe findings in the whole audit — recommend urgent review.**

### AL-027 — Critical — Native approval approve/reject/reopen has no entitlement check (IDOR)

`ApprovalController.cs` `ApproveRequest`/`RejectRequest`/`ReopenRequest` (native SAP `ApprovalRequests`, lines 371-474) PATCH a decision by `id` from the URL with **no check anywhere that the caller is an assigned approver for that request's current stage** — contrast with the custom WP flow's `ApproveWpInstance`/`RejectWpInstance` in the same file, which correctly verify `U_UserId = @UserId AND U_Status = 'W'` before allowing a decision. Any authenticated portal user can approve, reject, or reopen any native approval request by id, with no relationship to the document required. This is the single most severe access-control gap found in the whole audit — it means approvals on financial/purchasing documents can be forged by any logged-in user.
**Status: flagged for approval, not fixed.** This needs wiring `ApprovalRequestBinder.ResolveStageApproverIdsAsync` (which already exists for exactly this purpose elsewhere in the approval feature) into these three actions. I'm treating this as a "needs sign-off" item rather than fixing it blind: getting the stage-approver resolution subtly wrong here risks breaking approval decisions for every legitimate approver, which would be a severe regression in core business functionality, worse than leaving the gap open for the short term in a system that's already had no logging/visibility into this area. **Recommend this be the first thing fixed once reviewed, with careful manual testing against real approval stages before trusting it.**

### AL-028 — High — ResubmitWpDraft skips the ownership check its siblings use (IDOR)

`ApprovalController.ResubmitWpDraft` (lines 251-283) is the only WP-flow mutation endpoint that doesn't call `EnsureCanManageDraftAsync` before acting, unlike `approve`/`reject`/`cancel`/`restore` in the same file. It closes any existing approval rows for a given `draftEntry` and restarts the workflow with the *caller* as the new originator — any authenticated user can take over another user's pending draft by guessing/incrementing `draftEntry`.
**Fix:** added the same `EnsureCanManageDraftAsync(draftEntry, userId)` call its sibling endpoints already use, before the restart logic runs. This brings it in line with the established, already-proven-correct pattern used three other times in the same file — low risk, since it only adds a check that was clearly supposed to be there (every sibling has it).
**Commit:** not committed (backend; user commits themselves).

### AL-029 — Critical — WpApprovalController's entire config surface has no admin/role gate

Every action in `WpApprovalController.cs` (templates, stages, originators, document-type/term/FMS links, bootstrap) requires only `[Authorize]` (any logged-in user), with no role check. Any authenticated user can add themselves as a stage approver for any document type, then approve their own submissions through the otherwise-correctly-gated WP decision flow (the self-approval guard in `DecideCustomAsync` only blocks the document's *originator*, not an arbitrary user who just granted themselves approver status).
**Status: flagged for approval, same reasoning as AL-026** — no established admin-role concept to safely gate this against without a decision from the user on intended RBAC. **Severe — recommend urgent review alongside AL-026/AL-027.**

### AL-030 — High — WpApprovalController writes are unguarded full-replace, no transaction

`SaveWpStageApproversAsync` and the shared `ReplaceWtmChildRowsAsync` helper (back`ing `SaveOriginators`/`SaveTemplateStages`/`SaveDocumentTypes`/`SaveTerms`/`SaveFmsLinks`) delete all existing child rows then insert the new set, same class as AL-002, but **without even a transaction** — a validation failure partway through the insert loop leaves the delete committed with nothing re-inserted, permanently wiping the template's/stage's rows. `MasterController`'s `CopyUserFieldAccessAsync` already shows the correct fix pattern elsewhere in this codebase (transaction-wrapped, explicit no-op on empty input).
**Status: flagged for approval** (same class as AL-002, bundling for a single future fix pass across all full-replace patterns rather than one-off).

### AL-031 — Medium/Critical mix — Supporting OData/SQL injection and info-disclosure findings, fixed where safe

- **Fixed:** `MasterController.GetAllDocumentUDFs` (`:206-214`) — unescaped `tableName` spliced into an OData filter, unlike its sibling `GetDistributionRules` which correctly uses `Uri.EscapeDataString`. Changed to match the sibling's escaping.
- **Fixed:** `InventoryController` — `GetAllInventoryTransfer`/`GetAllGoodReciept` built their `search` OData filter with no quote-escaping, unlike the sibling `GoodIssueList` in the same file. Added the same `.Replace("'", "''")` escaping.
- **Fixed:** `DraftController.FindDraftByNumber` — `objectType` spliced unescaped into an OData filter. Added the same escaping pattern used elsewhere in the same file.
- **Flagged, not fixed (Medium, needs a decision on parameterization approach, not urgent):** `InventoryController`'s `GetManageBySerialsAsync`/`GetManageByBatchesAsync` build a raw SQL `IN (...)` clause by manual string concatenation with ad-hoc quote-doubling instead of Dapper's native parameterized list support, which every other method in the same file already uses via its `DapperQueryBuilder`. Not trivially exploitable (the escape does block a basic breakout) but inconsistent and fragile.
- **Flagged, not fixed:** `InventoryController`'s `GetDocumentSerialAllocationsAsync` returns HTTP 200 with empty arrays whether a document genuinely has no batch/serial allocations or the underlying query failed — same "silent partial failure" class noted in NotificationsController (AL-022).
- **Flagged, not fixed (Medium):** `DraftController` has no ownership check on draft reads (`GetDraftDocument`/`FindDraftByNumber`/`GetPostedDocument`) — any authenticated user can read any draft's contents by id, though the corresponding write path (`UpdateDraftDocument`) is properly guarded. Backwards from what you'd expect; needs the same kind of ownership filter `DocumentsController.GetDocumentByDocType` already applies for non-superusers.
- **Flagged, not fixed (Low):** ~190 lines of commented-out legacy endpoints in `DocumentsController.cs:203-390` — hygiene only, not a live bug.

### AL-032 — Fixed — Frontend document-header fetch race condition (Sales, Purchase, Inventory, Production)

**Area:** `components/sales/shared/DocumentHeader.tsx`, `components/Inventory/shared/InvDocumentHeader.tsx`, `components/purchase/PurchaseVendorHeader.tsx`, `components/production/shared/PRDDocumentHeader.tsx`
**Finding:** `fetchDocument` in all four files is triggered from three independent places (manual search button/Enter, the Prev/Next/First/Last arrows via a `portal:document-navigation` event, and the "Submit & View" flow) with no request-id guard — unlike these same files' own list-search (`searchRequestIdRef`), which already does this correctly. The manual search button also has no `disabled` while loading. A slower response for document A can land after a newer request for document B has already resolved, silently overwriting the form with A's data while the header still shows B — a user could then edit and submit, corrupting the wrong document. Same bug shape as the original authorization-page bug (AL-003), independently present in all four document modules.
**Fix:** added the same `requestId` ref pattern already used for each file's list-search to `fetchDocument`, and disabled the manual search trigger while a fetch is in flight.
**Commit:** not committed (frontend; user commits themselves per their instruction for this session).

### AL-033 — Fixed — InvDocumentLayout Submit button not disabled during approval-check window

**Area:** `components/Inventory/shared/InvDocumentLayout.tsx`
**Finding:** Unlike `SalesDocumentLayout`/`PurchaseDocumentLayout`/`PRDDocumentLayout` (which all key their Submit button's disabled state off React Hook Form's `isSubmitting`, covering the entire async submit handler), `InvDocumentLayout` never reads `isSubmitting` and only sets its own `isSaving` flag late — after `await planDocumentApproval(...)` and `await validateDraftChanged(...)` already resolve. A second click during that window can re-enter the submit handler concurrently, causing duplicate approval-request/document-creation calls.
**Fix:** disabled condition now also covers RHF's `isSubmitting`, matching the other three layouts' already-correct pattern.
**Commit:** not committed (frontend; user commits themselves).

### AL-034 — Fixed — Report-access admin page has the authorization-page bug with no guard at all

**Area:** `app/dashboard/administration/report-access/page.tsx`
**Finding:** Same bug shape as AL-003, but with no partial mitigation at all: switching the selected user doesn't synchronously clear `permissions`, `fetchPermissions` has no request-id guard, and the Save button's disabled condition is just `saving` — no loading flag exists for this page at all. Switching from user A to user B while A's fetch is in flight can result in A's permissions being saved onto B's account.
**Fix:** applied the same fix shape as AL-010 — clear `permissions` synchronously on user change, added a request-id guard around the fetch, added a loading flag to the Save button's disabled condition.
**Commit:** not committed (frontend; user commits themselves).

### AL-035 — Low — DocumentSpecialRightsModal missing a remount key (defensive, likely unreachable today)

**Area:** `components/shared/DocumentRightsChecklist.tsx` used in `modals/DocumentSpecialRightsModal.tsx`
**Finding:** No request-id guard inside `DocumentRightsChecklist`, and the modal doesn't key it by `menuId`/user, unlike `general-authorization/page.tsx`'s equivalent (which remounts via `key={selectedUser}` and is confirmed immune to this bug class). Currently looks unreachable since the underlying page is blocked while the modal is open, so there's no live UI path to change `menuId` mid-fetch.
**Fix:** added `key` to the modal's checklist instance, matching the already-proven-safe pattern from `general-authorization`. Cheap, defensive, zero behavior change for the current reachable paths.
**Commit:** not committed (frontend; user commits themselves).

## AL-036 — 2026-12-03 — Built — Phase D: Audit & Activity Logs module

**Data model (backend, not committed):**
- `SAP_BUSINESS_ONE_WEB_API/web-portal-audit-udts-config.json` — new provisioning manifest, `@WP_AUDIT_LOG` (one row per discrete event) and `@WP_AUDIT_CLICK` (clickstream), modeled on the existing `@WP_APPR_EVT` shape per the Phase 1 analysis recommendation. These are new UDTs that must be provisioned on each company DB before the module can write to them (same manual-provisioning model as every other UDT in this project — the backend never creates tables itself).
- `Infrastructure/SAPB1/DataAccess.Audit.cs` (new partial class file) — `LogAuditEvent` (fire-and-forget, never throws into the caller), `RecordAuditClickBatchAsync`, `QueryAuditEventsAsync`, `QueryAuditClicksAsync`, `QueryAuditSessionTrailAsync` (merges both tables by session, chronological), `GetAuditDashboardSummaryAsync`, `CaptureCriticalIncidentSnapshotAsync`. Mass-authorization-removal classifier lives here as `EvaluateMassAuthorizationRemovalAsync`: an in-process rolling window (10 minutes) of auth-wipe events; once 3+ distinct target users are wiped in that window, emits a `Critical` entry whose `U_ProbableCause` is phrased as an observation (unauthenticated/unattributed caller present vs. all-authenticated), never an assertion — matching the spec's explicit requirement that this be a diagnostic aid, not a verdict.
- `Models/AuditLogModels.cs` — the write/query DTOs.

**Backend hooks added (all additive — existing logic untouched, each call sits right before an existing `return`):**
- `AuthController`: login success/failure, new `POST api/Auth/logout` endpoint (none existed before). JWT now carries a `SessionId` claim (`TokenService.cs`, reuses the token's own `Jti` value rather than minting a second GUID) so every subsequent authenticated action automatically correlates to the session that logged in, with zero per-request plumbing needed.
- `AuthorizationController`: `SaveAccess` (reads old permissions via the existing `GetUserAccessAsync` *before* calling the existing save, purely additive read, then logs old-vs-new and flags `IsSuspiciousAuthWipe` when a non-empty set collapses to empty — this is the signal the mass-removal classifier watches), `SaveDocumentRights`.
- `ReportingAPIController.SaveReportAccess`.
- `MasterController.AssignUserFields` (via a new `GenericFunctions.LogAuditEvent` passthrough, since `MasterController` doesn't have `IDataAccess` injected directly).
- `GenericFunctions.PostDocumentWithAttachmentsAsync`: logs `DOCUMENT_CREATE` on direct posts (carries the `customEngineNoMatch` flag as the probable-cause note when relevant — the one concrete, evidence-backed bypass signal identified in Phase 1 analysis) and `DOCUMENT_CREATE_ROUTED_TO_DRAFT` when SAP's native approval intercepts a create, flagged `Warning` with a probable cause when routing couldn't bind it to any template (the "document created without required approval, cause unclear" case from the spec).
- `ApprovalController`: native `approve`/`reject`/`reopen` now write an audit event each (previously wrote nothing at all — confirmed in Phase B's audit as a real gap, AL-027). The custom WP engine's `approve`/`reject` were deliberately left alone since they already write to `@WP_APPR_EVT` — not duplicating that existing mechanism, per the plan.
- `AuditLogController` (new) — admin-only (`isSuperAdmin` claim, this codebase's only admin concept) read endpoints backing all 7 frontend pages, plus `POST api/AuditLog/clickstream/batch` (authenticated, any logged-in user, since it's the write path for their own session's clicks) and `POST api/AuditLog/critical-incident-snapshot`.
- Bundled in opportunistically (AL-014, already logged above): fixed the dead `row.USERNAME` typo in `GetSapUserInfoAsync` since the audit module's login-hook needed that exact method anyway.

**Frontend:**
- `lib/menu-data.ts` — new top-level "Audit & Activity Logs" entry with 7 children, GUID-keyed, following the existing "Administration" pattern exactly. Deliberately not added to `actions/menu.ts`'s `alwaysShowBranches`, so it respects per-company/per-user module grants like every other module (an admin must explicitly enable it via the existing Module Access screen once the UDTs are provisioned).
- `ScrollText` icon registered in both `ICON_MAP`s (`app-sidebar.tsx`, `header.tsx`) per the Phase 1 analysis finding that both must be updated independently.
- `api+/sap/audit/auditLogService.ts` — API client for all 7 pages.
- `lib/audit/clickstream.ts` — client-side batching (queues locally, flushes every 5s or at 20 queued events, plus on tab visibility change). Session id is read directly off the JWT's new `SessionId` claim, so clickstream entries automatically correlate with that session's login/document/auth events with no separate correlation plumbing.
- Instrumented chokepoints: `route-guard.tsx` (page views, once per authorized navigation), `nav-main.tsx` (both menu-link click sites), `Custom/HeaderAction.tsx` (New Document, Print, document navigation arrows, Relationship Map, FMS Setup).
- 7 pages under `app/dashboard/audit-logs/`: `login-activity`, `authorization-changes`, `document-trail`, `approval-trail` (all four share one `components/audit/AuditEventTable.tsx`, parameterized by category, with user/severity filters and a detail dialog showing the old/new JSON diff), `critical-incidents` (same table, severity locked to Critical, plus the one-click snapshot button from Section 4.6), `clickstream` (click list that opens into a chronological session-replay timeline merging both the event and click tables), `dashboard` (the four charts from Section 6 — logins/day, auth changes/day, critical anomalies/day, top actions — built with a small inline SVG bar chart component, colors taken from the project's dataviz skill reference palette: sequential blue `#256abf` for magnitude, status-critical red `#d03b3b` for the anomalies chart).

**Deliberately not done in this pass (documented, not silently skipped):**
- `lib/apiClient.ts`'s shared interceptors were **not** instrumented for generic API-outcome logging. `apiClient.ts` already statically imports `authService.ts` for `getAccessToken`; wiring clickstream tracking in would create `apiClient → clickstream → auditLogService → apiClient`, a circular import through the single most shared, highest-blast-radius file in the frontend. The hooks already added at the actual business actions (document create, auth changes, approvals, login) cover the spec's "outcome of each action" requirement without this risk.
- `MasterController.SyncFieldsConfig` was not hooked — it's a catalog/schema sync, not a per-user rights grant (its own code explicitly never touches per-user `@WP_USERS_FIELDS` grants), so it's lower-value than the other hooks and was deprioritized.
- Automatic (session-expiry) logout is not distinguished from manual logout. The app's 401/expiry handling (`useAuthStore.setSessionExpired`) is a separate code path from the `logout()` function this module hooks, and correctly threading "this logout was automatic" through that path would touch more of the existing session-handling flow than this pass scoped — the new `POST api/Auth/logout` endpoint accepts an `automatic` flag and is ready for that wiring, but today only the manual path calls it.
- The native approval IDOR fix (AL-027) and the FMS/WpApprovalController admin-role gating (AL-026/AL-029) remain unfixed — audit *logging* was added to the native approval decisions for visibility, but the underlying authorization gap is untouched, consistent with those items' "needs sign-off" status.

**Build verification:** `dotnet build` on the backend — 0 errors (97 pre-existing warnings, none newly introduced). `npx tsc --noEmit` on the frontend — 0 errors. Neither the UDTs' actual presence on a real company DB, the live audit-write path, nor the 7 pages against real data have been exercised — no SAP connection or browser automation was available in this environment. See Phase E below for exactly what that leaves unverified.

---

## Phase E — Verification Log

**AL-010 (authorization page Save-button race):** No browser automation tooling available in this environment (no Playwright/chromium-cli installed) and the app requires a live SAP login Claude doesn't hold credentials for, so this was verified by code trace, not a live click-through: the effect now clears `selectedPermissions` unconditionally on every `selectedUser`/`selectedCompany` change before any fetch starts; `loadUserAccess` tags each call with an incrementing `loadUserAccessRequestId` and discards results/errors/the loading-flag reset from any call that isn't still the latest; the Save button's `disabled` now includes `loadingAccess`. Net effect: Save is unclickable from the moment a user is selected until that user's permissions finish loading, and a slow/stale response can no longer overwrite a newer selection. User has the app running locally (port 3000) and can confirm visually.

**AL-012 (fields-access Copy dialog Select All):** Same tooling constraint — verified by code trace. `allVisibleSelected` and `toggleAllVisible` operate only on `visibleUsers` (the already-filtered array); checking adds exactly the currently-visible codes to the existing `selected` set (union, so out-of-filter selections survive), unchecking removes only the currently-visible codes (also leaving out-of-filter selections intact). Matches the behavior already proven correct in the Authorization page's own Select All. User can confirm visually in their open session.

**AL-011:** Not verified by Claude — see AL-011's own entry; this was the user's own change, made independently mid-session.

**AL-037 — 2026-12-03 — Added `@WP_AUDIT_LOG`/`@WP_AUDIT_CLICK` to `web-portal-udt-udf.json`:** user supplied a newer, consolidated UDT/UDF manifest format (`Remove` flag per object for idempotent create/delete, single file covering both the core and approval-engine UDTs previously split across `web-portal-udts-config.json` and `web-portal-approval-udts-config.json`). Appended the two new audit tables to it in the same style, validated the result parses as JSON (26 tables, 5 top-level UDFs). Saved at `SAP_BUSINESS_ONE_WEB_API/web-portal-udt-udf.json` (did not previously exist anywhere in either repo). **Note for the user:** `scripts/Provision-WebPortalUdts.ps1` — the actual script that runs against live Service Layer — currently reads only the two older files (`web-portal-udts-config.json`, `web-portal-approval-udts-config.json`), not this new consolidated one. If this new file is meant to replace them, that script's `$ConfigFiles` default needs updating too; not done here since it wasn't asked for and changing which files get provisioned is a meaningful operational change.

**AL-038 — 2026-12-03 — Fixed — `WP_AUDIT_CLICK` provisioning failure (TableDescription too long)**

**Finding:** Running the real provisioning tool (`UdtUdfGenerator`, a separate C# tool from either PowerShell script — confirms `web-portal-udt-udf.json` is the live manifest it reads) failed with `POST UserTablesMD('WP_AUDIT_CLICK') failed (400) ... Value too long in property 'TableDescription'`. SAP B1's `TableDescription` field caps at 30 characters; `"Clickstream / user activity log"` was 31. Checking the rest of what I'd added turned up the same problem far more broadly: 15 of the 23 new field `Description` values across `WP_AUDIT_LOG`/`WP_AUDIT_CLICK` were also over 30 characters (up to 71) — these would have failed one-by-one on every subsequent provisioning attempt once the table itself was fixed.
**Fix:** Shortened `WP_AUDIT_CLICK`'s `TableDescription` to `"Clickstream activity log"` (24 chars) and every over-length field `Description` to ≤24 characters, keeping meaning intact (e.g. `"Diagnostic observation for Critical entries, not an asserted root cause"` → `"Diagnostic observation"`). Verified programmatically (not by eye) that every new string in both tables is now ≤30 chars. Did not touch any pre-existing entries in the file, including `WP_FMS_CFG.U_QueryText`'s 44-char description, which is the user's own pre-existing content, not something I introduced, and may already exist successfully in SAP outside this exact tool.
**Commit:** not committed (backend; user commits themselves).

**AL-036 (Phase D module):** Verified by static means only — both projects compile clean (`dotnet build`: 0 errors; `tsc --noEmit`: 0 errors) and every new backend method follows the exact dialect-branching/connection pattern already proven elsewhere in this codebase. **Not verified live**, and this should not be considered done until someone with real SAP access does the following, in order: (1) run `web-portal-audit-udts-config.json` against a test company DB to actually create `@WP_AUDIT_LOG`/`@WP_AUDIT_CLICK`; (2) log in and confirm a `LOGIN_SUCCESS` row appears; (3) change a user's module access and confirm an `AUTHORIZATION_CHANGE` row appears with a correct old/new diff; (4) create a document and confirm a `DOCUMENT_CREATE` row appears; (5) click around the app for a minute and confirm clickstream rows accumulate and the Clickstream page's session replay shows a sensible merged timeline; (6) open each of the 7 pages as a super-admin and confirm they render without errors against real data; (7) confirm a non-super-admin gets `403 Forbidden` from every `AuditLogController` read endpoint; (8) force an audit-write failure (e.g., temporarily rename a column) and confirm the underlying action it's observing — a login, a save, a document create — still succeeds, proving the "never breaks existing functionality" constraint actually holds under failure, not just in the happy path.

**AL-013:** Backend logic verified by code trace only — same tooling/credential constraint as above, and the backend change is in the user's uncommitted working tree, not something Claude can restart/redeploy to test live. The user should, before relying on this: (1) log in as a user who does NOT start with `WP_` or whose `U_UID` isn't `Y`, and confirm it's now rejected; (2) log in as a qualifying `WP_...` user with `U_UID = 'Y'`, and confirm it still works; (3) confirm a super-admin account still logs in regardless of prefix/flag; (4) open User Field Access as a qualifying user and confirm the user list/Copy dialog now only shows `WP_`-prefixed, flagged users, while the separate Module Access/Authorization page still shows everyone, unchanged. This is the single highest-impact change in this session — it should not be considered done until those four checks pass against the real OUSR data.

## AL-039 — 2026-12-04 — Built/Fixed — Locked-user login gate, WP_+flag scoping extended to 3 more pickers, confidential-data redaction in the audit UI, dashboard counts scoping, chart fixes

**Locked-user login gate (backend, not committed):** `GetSapUserInfoAsync` extended to also select OUSR's locked flag (HANA: `IsLocked`, SQL Server: `Locked` — per the user's explicit column names for each dialect) and return it as a 5th tuple element. `AuthService.LoginAsync` now throws a new `UserLockedException` (`Global/Exceptions/AppException .cs`, 403, message "This user is locked. Please contact your administrator.") before the WP_/flag check runs, so a locked account is rejected with a distinct, clear reason rather than the generic "Invalid Username or Password." `AuthController.Login` catches it specifically (before the generic catch — the outer `catch (Exception)` in `LoginAsync` would otherwise have re-wrapped it into a plain `Exception` and lost the type) and logs a new `LOGIN_BLOCKED_LOCKED` audit event. Works on both dialects via the existing `_isHana` branch already used throughout this method.

**WP_+flag user-list scoping extended (frontend):** Per the user's explicit request, the same `getFieldAccessUsers()` endpoint already built for the User Field Access module is now also used by: `app/dashboard/authorization/page.tsx` (Module Access page's "Select User" and Copy Authorization picker), `app/dashboard/administration/report-access/page.tsx`, and `app/dashboard/administration/general-authorization/page.tsx`. This reverses the earlier explicit design decision (AL-013) to keep the Module Access page on the unfiltered `getUsers()` — the user has now asked for the opposite, so all four admin screens that pick a user to grant rights to are consistently scoped to `WP_`-prefixed, `U_UID='Y'` users. `wp-approval-process/*` pages (template/stage originator pickers) were deliberately left untouched — not mentioned, and likely need non-portal SAP approvers too.

**Audit UI: full-page detail view, confidential data no longer rendered raw:** `components/audit/AuditEventTable.tsx` rewritten — the cramped detail `Dialog` is gone, replaced with a full-page detail view (`EventDetailView`, same back-button pattern as Session Replay), giving the module-permission card grid room to breathe. Added event-type-aware rendering instead of one generic "dump the JSON" block: `DOCUMENT_CREATE*` events now show a small fact grid (Doc #, Doc Entry, Document Type, Status, Business Partner, draft/routing info) instead of the full raw Service Layer response (which included `@odata.context`, etags, and the complete document body); `CRITICAL_INCIDENT_SNAPSHOT` shows captured event/click counts plus a per-category breakdown instead of the embedded raw event array; `APPROVAL_DECISION*` shows just the remarks text. Permission-shaped values (module grants, field keys, report codes) keep the existing clean card/tag rendering. Raw UDT identifiers (anything starting with `@`) are suppressed everywhere, including the table's own "Target" column now (previously only the dialog's "Reference" row was covered).

**Session Replay timeline restyled:** `app/dashboard/audit-logs/clickstream/page.tsx` — replaced the small-dot timeline with a numbered step tracker (colored circles 1, 2, 3… connected by a line, color keyed to category), human-readable event labels (`LOGIN_SUCCESS` → "Login Success"), and removed the raw object-type reference from each step's description (now shows just the category, e.g. "Auth" instead of "Auth @USER_ACCESS_CONTROL").

**Reporting Dashboard charts fixed:** the "giant rectangle block" look was real data sparsity, not a rendering bug — with only 1-2 days of real history, `SimpleBarChart` was correctly drawing 1-2 very wide bars. Fixed by zero-filling a full 30-day series on the frontend (`fillDailySeries` in `app/dashboard/audit-logs/dashboard/page.tsx`) so every chart always renders 30 bars regardless of how many days actually have data; `SimpleBarChart.tsx` also gained a peak/total summary line and start/end date labels for orientation. Charts will fill in and look progressively better as more real days of audit data accumulate — this is expected, not a bug.

**Dashboard "My Open Documents" counts now scope correctly by role (backend, not committed, unrelated to the audit module but requested in the same pass):** `DataAccess.GetDashboardCardCountAsync`/`GetDashboardCardDocumentsAsync` always filtered by `T0.UserSign = @userSign` ("my documents only"), with no admin bypass — ties back to the dead `CollectorAdmin` branch found in Phase B (`DashboardController.GetDocuments`, unrelated unused endpoint). Added an `isSuperAdmin` parameter (resolved from the JWT's `isSuperAdmin` claim via `bool.TryParse`, same pattern as the `AuditLogController` fix) that, when true, drops the `UserSign` filter entirely so a super-admin sees counts/documents across all users; everyone else keeps seeing only their own, unchanged.

**Build verification:** `dotnet build` — 0 errors. `npx tsc --noEmit` — 0 errors. Backend re-published to `SAP_BUSINESS_ONE_WEB_API/publish/` (needs a host restart to take effect, same as every backend change this session). **Not verified live** — none of this has been exercised against a real login, a real locked account, or real multi-user dashboard data. Verify before trusting: (1) lock a test account and confirm the specific "contact your administrator" message appears, not a generic error; (2) confirm the same account still can't log in while locked even if it's otherwise a qualifying WP_ user; (3) open Module Access / Report Access / General Authorization and confirm only WP_+flag users appear; (4) open an AUTHORIZATION_CHANGE/DOCUMENT_CREATE/CRITICAL_INCIDENT_SNAPSHOT detail and confirm no raw JSON or `@`-prefixed table names are visible anywhere; (5) log in as a super-admin and a regular user and confirm the main Dashboard's open-document counts actually differ as expected.

## AL-040 — 2026-12-04 — Built/Fixed — Field Access diff redesign, Capture Snapshot modal, final raw-code sweep across all 7 audit pages, Active Users dashboard card

**Field Access Change detail redesigned (`components/audit/AuditEventTable.tsx`):** the old rendering was a single undifferentiated wall of tags (every granted module/field/report mixed together, no sense of what actually changed). Replaced with `PermissionDiff`/`DiffCardGroup`/`normalizePermissionList`/`groupByModule`: old vs new permission arrays are diffed into Added (green, `ArrowUpCircle`) and Removed (red, `ArrowDownCircle`) sets, grouped by module, and rendered as two colored card grids instead of one flat list — the same visual language as a code diff, so "what changed" is answerable at a glance instead of by comparing two JSON blobs by eye. Applies to any event whose old/new value is permission-shaped (module grants, field keys, report codes); non-permission events keep the existing Before/After fact sections. The old `PermissionCards` function (the flat tag-wall renderer) was removed entirely rather than left dead.

**Document summary further trimmed:** per explicit instruction to never show Doc Entry or a bare document number anywhere in the logs, `DocEntry`/`DraftEntry`/`TemplateCode` fact rows were removed from `DocumentSummary` (previously shown as raw numbers alongside the readable fields). Added `humanizeStatus()` (`bost_Open` → "Open", `bost_Close` → "Closed", etc.) and `humanizeDocType()` (`dDocument_Items` → "Items", `dDocument_FinancialVoucher` → "Financial Voucher", etc.) so SAP's internal enum spelling never reaches the screen — only the plain-English equivalent.

**Event type and action labels humanized everywhere they render raw:** added `humanizeEventType()` to `AuditEventTable.tsx` (`FIELD_ACCESS_CHANGE` → "Field Access Change") and applied it to both the events table's "Event" column and the detail view's header — previously the only two places still showing the raw `U_EventType` string verbatim. Same treatment extended to the two places outside that shared component that still showed raw action/screen values: the flat clickstream table and the Reporting Dashboard's "Most-used actions / screens" list both now run `U_ActionType`/`ActionType` through the same split-and-titlecase helper (`PAGE_VIEW` → "Page View"), and a new `resolveScreenLabel()` resolves a raw pathname (e.g. `/dashboard/sales/orders`, what button-click/print events record as their "screen") back to its menu title via the existing `findMenuItemByPath()` lookup — falling back to the raw path only if no menu entry matches. Session Replay's stepper already had its own equivalent formatting (AL-039); this closes the two remaining gaps so no page among the 7 shows a raw SAP enum, event-type constant, or URL path as its primary label.

**Capture Snapshot now gives real feedback:** `app/dashboard/audit-logs/critical-incidents/page.tsx` previously had no visible result after a successful capture (silent success, per the earlier "no toasts" instruction, but with nothing replacing it). Replaced with a `Dialog` modal shown immediately after capture: a success icon, Events/Clicks stat tiles, and a colored horizontal bar per category (Login/Logout/Auth/Document/Approval/Critical) sized relative to the largest category — a small diagram rather than raw numbers or a toast.

**Active Users dashboard card (`app/dashboard/page.tsx`, super-admin only):** added a card next to the refresh button showing a live count of currently logged-in users, with a pulsing green dot while anyone is active. Backed by `GetActiveUsersAsync()` (`DataAccess.Audit.cs`) + `GET api/AuditLog/active-users` (both already built in the prior turn, now wired to the UI) — derives "active" by taking each user's most recent Login/Logout event within the JWT expiration window and keeping only those whose latest event is `LOGIN_SUCCESS`, so a user who has logged out does not appear, and a user whose token has simply expired without an explicit logout also drops off once the window passes. Clicking the card (disabled/no-op while the count is 0) opens a modal listing each active user with initials avatar, name, and formatted login time. Polls every 30s alongside the existing dashboard summary refresh.

**Build verification:** `dotnet build` — 0 errors. `npx tsc --noEmit` — 0 errors. **Not verified live** — same constraint as every prior entry (no SAP credentials/browser automation in this environment). Verify before trusting: (1) change a user's field/module/report access and confirm the detail view shows a clean Added/Removed card diff, not a flat tag wall; (2) create or view a document event and confirm no Doc Entry/number appears anywhere in its summary; (3) click Capture Snapshot and confirm the modal appears with correct counts instead of nothing happening; (4) check the clickstream log and Reporting Dashboard's "Most-used actions" list for any remaining raw `ACTION_TYPE` or `/dashboard/...` path text; (5) log in as a super-admin, confirm the Active Users card shows the right count, then log that same user out and confirm the count drops and they disappear from the list.

## AL-041 — 2026-12-04 — Fixed — Document events showed the raw Service Layer resource name as "Reference"; Active Users card added to the Reporting Dashboard too

**Finding:** a Document Create detail view showed `REFERENCE: InventoryGenEntries` — the raw SAP Service Layer OData resource name (`U_ObjectType`, set in `GenericFunctions.LogDocumentAuditEvent` to whatever `resourceName` the create call used, e.g. `InventoryGenEntries`, `Orders`, `PurchaseOrders`). This passed the existing "hide `@`-prefixed / purely-numeric values" filter because a resource name is neither — it's a clean PascalCase word, so it slipped through as if it were legitimate, readable text. The user correctly flagged this as exactly the kind of internal/technical name that should never surface, and asked for the actual document's name instead.

**Fix:** `components/audit/AuditEventTable.tsx` gained `resolveReferenceLabel(event)`, which now prefers resolving the document's readable name from `U_ObjectKey` (the numeric SAP object-type code, e.g. `60`) via the existing `getMenuInfoByObjectCode()` lookup already used elsewhere in the frontend (`lib/menu-lookup.ts`) — giving e.g. "Good Issue" instead of "InventoryGenEntries". For non-document events whose `U_ObjectType` is a menu/module GUID (e.g. `DOCUMENT_RIGHTS_CHANGE`, which stores a `MenuId`), it falls back to the already-built `resolveModuleName()` lookup. If neither resolves to something different from the raw input, the row is hidden entirely rather than falling back to showing the raw value — the Service Layer resource name itself is now never displayed under any circumstance. The row's label also now reads "Document" instead of the generic "Reference" when the event's category is `Document`.

**Active Users card added to the Audit Reporting Dashboard too:** per explicit request, the same feature already on the main Dashboard is now also on `app/dashboard/audit-logs/dashboard/page.tsx` — clicking it opens the same list of currently logged-in users with login time; logged-out users are excluded by the same derivation already in place. To avoid duplicating the card/modal markup across two pages, it was extracted into a shared `components/audit/ActiveUsersCard.tsx` component (self-contained: fetches and polls its own data, owns its own modal state) and both pages now render `<ActiveUsersCard />` instead of each having its own copy. The Reporting Dashboard's instance isn't separately gated by `isSuperAdmin` on the frontend, since every other endpoint that page calls (`dashboard-summary`, and now `active-users`) is already backend-gated to admins only via `AuditLogController.IsAdmin()` — unlike the main Dashboard, which is reachable by any logged-in user and so keeps its explicit `isSuperAdmin &&` guard.

**Build verification:** `dotnet build` — 0 errors. `npx tsc --noEmit` — 0 errors. **Not verified live.** Verify before trusting: (1) create a document and confirm its detail view shows a real document name (e.g. "Good Issue", "Sales Order") where "Reference"/"Document" used to show a raw Service Layer name like `InventoryGenEntries` or `Orders`; (2) confirm a `DOCUMENT_RIGHTS_CHANGE` event still shows a sensible module name, not a raw GUID; (3) open the Audit Reporting Dashboard as a super-admin and confirm the new Active Users card appears, shows the correct count, and its click-to-open list matches the main Dashboard's.

# GovTrack Ghana — Project Brief

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Main Application Modules](#2-main-application-modules)
3. [Recommended Technical Architecture](#3-recommended-technical-architecture)
4. [Database Design Status](#4-database-design-status)
5. [Key Relationships and Schema Decisions](#5-key-relationships-and-schema-decisions)
6. [Business Rules That Must Be Preserved](#6-business-rules-that-must-be-preserved)
7. [PostgreSQL Implementation Notes and Known Checks](#7-postgresql-implementation-notes-and-known-checks)
8. [Suggested Backend Organization](#8-suggested-backend-organization)
9. [Initial API Areas](#9-initial-api-areas)
10. [Recommended Implementation Sequence](#10-recommended-implementation-sequence)
11. [Rules for Any Coding Agent](#11-rules-for-any-coding-agent)
12. [Immediate Next Task: Full Database Schema Validation](#12-immediate-next-task-full-database-schema-validation)
13. [Project Baseline at a Glance](#13-project-baseline-at-a-glance)

---

## 1. Project Overview

GovTrack Ghana is a web-based government project management, monitoring, accountability, and public transparency platform.

It is intended to help government teams:

- Register and manage projects.
- Assign projects to ministries, agencies, officers, and implementation teams.
- Track milestones, progress, delays, and implementation challenges.
- Monitor approved budgets, fund releases, and expenditures.
- Record field inspections and supporting photographs, videos, and documents.
- Review and publish approved project information to a public portal.
- Receive and moderate citizen feedback.
- Manage notifications and maintain an auditable record of important activities.

### Core Principles

1. **One source of truth:** One central project record is shared across all modules.
2. **Internal by default:** Operational, financial, and inspection data is not automatically public.
3. **Controlled publication:** Public project information is visible only after approval and publication.
4. **Verified progress:** Unverified submissions must not count as official progress.
5. **Financial transparency:** Approved budgets, released funds, approved expenditures, and paid expenditures are distinct figures.
6. **Auditability:** Important actions and decisions must be traceable to an actor and timestamp.
7. **Preserve history:** Do not silently overwrite progress, review, inspection, or financial history.
8. **Project origin:** Distinguish new projects from inherited and continued projects.
9. **Least privilege:** Users only access operations and data allowed by their roles and assignments.
10. **Mobile field use:** Field workflows should work well on mobile devices and account for unreliable connectivity.

---

## 2. Main Application Modules

### A. Government Administration Dashboard

An authenticated workspace for administrators and authorized government officers.

**Expected capabilities:**

- Manage users, roles, permissions, ministries, and agencies.
- Register, edit, review, and manage projects.
- Assign project managers, monitoring officers, finance officers, and other users.
- Manage milestones, contracts, and timelines.
- Review progress reports and milestone updates.
- Manage budgets, fund releases, and expenditure approvals.
- Track project issues and resolutions.
- Review inspections and evidence.
- Prepare project information for publication.
- View dashboards, analytics, reports, and audit history.

Potential user categories include system administrators, ministry administrators, project managers, monitoring and evaluation officers, finance officers, and publication reviewers. Configure roles and permissions in the database; avoid hard-coding them throughout the application.

### B. Public Project Portal

A public-facing interface for citizens, journalists, researchers, and other interested parties.

**Expected capabilities:**

- Browse published government projects.
- Search/filter by title, code, ministry, agency, region, district, sector, status, and dates.
- View approved public descriptions, objectives, locations, timelines, progress, and financial information.
- View approved media.
- Identify completed projects.
- Submit feedback or concerns.
- View maps or project locations where implemented.

> **Important:** Public endpoints must return only approved public information. Do not expose internal records merely because they exist in the database.

### C. Field Monitoring Interface

A mobile-first interface for field officers, inspectors, and monitoring teams.

**Expected capabilities:**

- View assigned projects.
- Submit milestone updates and progress reports.
- Record inspections and findings.
- Capture GPS coordinates where available.
- Upload photographs, videos, and documents.
- Report implementation issues and risks.
- Track issue assignments and resolution.
- Receive notifications.
- Support offline drafts and synchronization if implemented.

> **Note:** GPS and media are supporting evidence, not proof of project completion by themselves.

---

## 3. Recommended Technical Architecture

| Layer | Recommended Technology |

| Database | PostgreSQL |
| ORM/migrations | Prisma |
| Backend | Node.js, Express, TypeScript |
| Frontend | React or Angular — confirm the owner's choice before scaffolding |
| API | REST |
| File storage | S3-compatible object storage or equivalent |
| Authentication | Secure token-based authentication |

The project owner has experience with Angular, React, Node.js/Express, TypeScript, Java, MySQL, and Prisma. Prefer a practical TypeScript-based implementation unless another stack is explicitly selected.

### Architecture Guidance

- Organize the backend by feature/module.
- Separate routes, controllers, services, validation, authorization, and database access.
- Use Prisma migrations as the source-controlled schema evolution mechanism once Prisma is adopted.
- Use transactions for operations that must succeed or fail together.
- Store file bytes in object storage; store metadata and storage keys in `project_media`.
- Keep secrets in environment variables.
- Validate all input on the server.
- Enforce authorization on the backend, not only by hiding frontend controls.
- Do not trust client-supplied roles, ownership, financial approval claims, or IDs.
- Add pagination and filtering for large datasets.
- Test authorization, financial rules, publication workflows, and progress calculations.

---

## 4. Database Design Status

The initial PostgreSQL-oriented database design contains **28 planned tables across seven stages**. UUID primary keys, foreign keys, check constraints, indexes, timestamps, `NUMERIC` for financial values, and `JSONB` for audit snapshots are used where appropriate.

> **Status warning:** The table design and SQL definitions have been discussed, but do not assume all 28 tables have been successfully created in the user's database. Inspect the live schema and reconcile it with this brief before implementing migrations or application code.

### Stage 1 — Foundation and Reference Data

| Table | Purpose |

| `ministries` | Government ministries responsible for overseeing and implementing projects. |
| `regions` | Ghana's administrative regions for project location references. |
| `roles` | System roles such as administrator, project manager, finance officer, and field officer. |
| `permissions` | Individual actions users may be authorized to perform. |
| `contractors` | Companies and contractors engaged to execute government projects. |
| `funding_sources` | Sources of project funding, such as government allocations and development partners. |

### Stage 2 — User and Organizational Management

| Table | Purpose |

| `users` | User accounts, names, email, password hash, contact details, and organizational affiliations. |
| `agencies` | Government agencies and institutions associated with ministries. |
| `districts` | Districts associated with Ghana's regions. |
| `user_roles` | Many-to-many relationship between users and roles. |
| `role_permissions` | Many-to-many relationship between roles and permissions. |

### Stage 3 — Core Project Management

| Table | Purpose |

| `projects` | Central project record: code, title, description, sector, ministry, agency, location, origin, status, dates, and creator. |
| `project_assignments` | Users assigned to projects and their responsibilities. |
| `contracts` | Contracts between projects and contractors, including value, dates, and status. |

### Stage 4 — Progress and Milestones

| Table | Purpose |

| `milestones` | Project deliverables, activities, targets, weights, due dates, and statuses. |
| `milestone_updates` | Submitted updates against milestones, including percentage, remarks, and verification details. |
| `progress_reports` | Periodic reports containing completed/pending activities, challenges, recommendations, and review decisions. |

### Stage 5 — Financial Management

| Table | Purpose |

| `project_budgets` | Approved project budgets by financial year and currency. |
| `fund_releases` | Funds released for a project, including amount, source, date, and reference. |
| `expenditures` | Project expenses and payment transactions, including approval and payment status. |

### Stage 6 — Field Monitoring and Evidence

| Table | Purpose |

| `inspections` | Physical inspection records, inspector, date, GPS coordinates, findings, assessment, and review outcome. |
| `project_issues` | Implementation problems, severity, assignment, status, and resolution details. |
| `project_media` | Metadata and storage references for project photographs, videos, documents, and other evidence. |

### Stage 7 — Public Portal and System Management

| Table | Purpose |

| `publications` | Controls public-facing project information and publication status. |
| `publication_reviews` | Preserves publication review decisions and reviewer comments. |
| `citizen_feedback` | Citizen feedback, questions, concerns, moderation status, and responses. |
| `notifications` | System notifications sent to individual users. |
| `audit_logs` | Important system actions, affected records, and before/after values. |

---

## 5. Key Relationships and Schema Decisions

### Organizational Relationships

- A ministry can have multiple agencies.
- A region can have multiple districts.
- Users may be associated with a ministry and/or agency.
- Users and roles are many-to-many through `user_roles`.
- Roles and permissions are many-to-many through `role_permissions`.

### Project Relationships

- Each project belongs to a responsible ministry.
- A project may be associated with an agency.
- A project has a region and may have a district.
- A project records its creator.
- A project may have multiple assignments, contracts, milestones, reports, budgets, releases, expenditures, inspections, issues, and media records.
- An assignment connects a project to a user and an assignment role.
- A contract connects a project to a contractor.

### Progress Relationships

- A project has multiple milestones and progress reports.
- A milestone has multiple milestone updates.
- Submissions record their submitter; reviews/verification record the reviewer and review time.

### Financial Relationships

- A project may have multiple budgets, typically by financial year and currency.
- A fund release belongs to a project and a budget.
- An expenditure belongs to a project and a budget.
- Composite foreign keys were designed for releases and expenditures to ensure the referenced budget belongs to the same project and currency.
- `project_budgets` therefore needs a unique key on `(id, project_id, currency)` for those composite foreign keys.

### Field Monitoring Relationships

- An inspection belongs to a project and an inspector.
- An issue belongs to a project and records its reporter; it may be assigned to another user.
- Media belongs to a project and records its uploader.
- Media may optionally reference an inspection.
- `(inspection_id, project_id)` should ensure the referenced inspection belongs to the same project as the media record.

PostgreSQL requires a matching unique constraint on the referenced composite columns. The planned supporting constraint is:

```sql
ALTER TABLE inspections
ADD CONSTRAINT uq_inspection_id_project
UNIQUE (id, project_id);
```

Only add it if it does not already exist.

### Publication and System Relationships

- Each project has at most one current publication record (`publications.project_id` is unique).
- A publication can have multiple review records.
- Citizen feedback belongs to a project and may optionally reference a registered user.
- Notifications belong to users.
- Audit log `user_id` is nullable to support system-generated activity and preserve records if a user account is removed.
- `audit_logs.entity_type` and `entity_id` are polymorphic references, not ordinary foreign keys.

---

## 6. Business Rules That Must Be Preserved

### Project Origin and Status

**Project origin values:**

- `NEW` — initiated under the current administration.
- `INHERITED` — inherited from a previous administration.
- `CONTINUED` — already underway and continued.

**Planned project statuses:** `PROPOSED`, `APPROVED`, `PROCUREMENT`, `ONGOING`, `SUSPENDED`, `COMPLETED`, `CANCELLED`.

Project status is not the same as progress verification or publication status.

### Progress Calculation

- Submitted milestone updates are not automatically verified.
- Only verified updates contribute to official progress.
- Preserve all update history.
- Use the latest verified update for each milestone.
- Calculate weighted project progress using milestone weights.
- A finalized milestone plan should have weights totaling 100%.
- Enforce the total weight at plan finalization using application logic or a database trigger; a row-level `CHECK` cannot validate a sum across rows.
- Do not average all submitted percentages indiscriminately.

**Planned progress report review statuses:** `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `NEEDS_REVISION`.

### Financial Management

Keep these values separate:

- **Approved budget:** formally approved amount.
- **Released funds:** funds actually released.
- **Approved expenditures:** expenses that passed approval.
- **Paid expenditures:** expenses actually paid.

**Rules:**

- Total releases must not exceed the applicable approved budget unless an authorized budget revision or approved mechanism permits it.
- Expenditures must reference the correct project's budget.
- Only authorized finance users may approve financial operations.
- Use transactions and appropriate locking/isolation to prevent concurrent operations bypassing limits.
- Preserve financial history; do not overwrite old financial values without an auditable revision process.
- A useful operational figure is `available funds = total releases - total paid expenditures`, subject to the accounting policy.
- Do not confuse approved expenditure with paid expenditure.

### Publication Workflow

**Planned publication statuses:** `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, `REJECTED`.

**Rules:**

- Only `PUBLISHED` records appear in public project queries.
- A reviewer must approve before publication.
- Preserve every review decision in `publication_reviews`.
- Unpublishing must not erase approval or publication history.
- Keep public summaries/descriptions separate from internal project information.
- `project_media.visibility = 'PUBLIC'` does not independently authorize public exposure; publication approval rules still apply.

### Citizen Feedback

- Feedback may be submitted by authenticated or anonymous citizens.
- `submitted_by` is nullable for anonymous submissions.
- Never expose citizen email or private information publicly by default.
- Moderate feedback before public display.
- Restrict internal moderation notes and responses.

### Notifications

- Users can retrieve only their own notifications unless explicitly authorized otherwise.
- Marking a notification read must set `is_read = TRUE` and `read_at`.
- Related entity fields are polymorphic and do not use a single foreign key.

### Audit Logs

- Record important create, update, delete, approval, rejection, assignment, publication, and financial actions.
- Store actor, action, entity type/ID, timestamp, and relevant before/after values.
- Use `JSONB` for `old_values` and `new_values`.
- Keep logs append-only for normal application operations.
- The normal application database role should not update or delete audit records.
- Never store passwords, tokens, secrets, or unnecessary personal data in audit snapshots.

### Field Monitoring and Media

- GPS is supporting evidence, not proof of completion.
- Store file bytes in private object storage and metadata in `project_media`.
- Use signed, time-limited URLs for authorized access.
- Validate file type, size, and upload permissions.
- Keep internal media private by default.
- Preserve inspection records and review history.

---

## 7. PostgreSQL Implementation Notes and Known Checks

1. UUID primary keys use `gen_random_uuid()`; confirm target PostgreSQL support.
2. Use `TIMESTAMPTZ` for real-world event and audit timestamps.
3. Use `NUMERIC(18,2)` for money, never floating-point types.
4. Use `NUMERIC(5,2)` for percentages with range checks.
5. Use `JSONB` for structured audit snapshots.
6. Use `INET` for audit IP addresses.
7. PostgreSQL does not automatically update `updated_at`; implement it in backend code or with a trigger.
8. Choose delete behaviour deliberately. Prefer `RESTRICT` for core and financial history; use `CASCADE` only where safe.
9. Soft deactivation/archive is generally safer than deleting users, projects, ministries, or financial records.
10. Cross-row rules such as budget totals and milestone weight totals need transactions, triggers, or application validation.

### Before Final Migrations, Verify

- [ ] Which of the 28 tables actually exist.
- [ ] Whether `uq_inspection_id_project` exists.
- [ ] Whether the budget unique constraint `(id, project_id, currency)` exists.
- [ ] Whether old simple budget foreign keys were removed before composite foreign keys were added.
- [ ] Whether intended indexes and check constraints exist.
- [ ] Whether `updated_at` behaviour is implemented.
- [ ] Whether actual status values and names match this document.

> **Warning:** Do not run destructive schema changes against an existing database without inspecting it and preparing a migration plan.

---

## 8. Suggested Backend Organization

A possible Nestjs/ Express/TypeScript structure:

```text
src/
  app.ts
  server.ts
  config/
    env.ts
    database.ts
    storage.ts
  middleware/
    authenticate.ts
    authorize.ts
    validate.ts
    error-handler.ts
  modules/
    auth/
    users/
    roles/
    permissions/
    ministries/
    agencies/
    regions/
    districts/
    contractors/
    funding-sources/
    projects/
    project-assignments/
    contracts/
    milestones/
    milestone-updates/
    progress-reports/
    budgets/
    fund-releases/
    expenditures/
    inspections/
    project-issues/
    project-media/
    publications/
    publication-reviews/
    citizen-feedback/
    notifications/
    audit-logs/
  shared/
    errors/
    validators/
    types/
    utils/
  prisma/
    schema.prisma
    migrations/
```

This is a suggested organization, not a requirement to create every folder immediately. A feature module may contain routes, controller, service, repository (if useful), validation schema, and types. Avoid unnecessary abstractions.

---

## 9. Initial API Areas

These are proposed API areas, not a finalized endpoint contract.

| Area | Responsibilities |

| Authentication | Login, logout, token refresh, current user |
| Users and access | User management, role assignment, permission checks |
| Reference data | Ministries, agencies, regions, districts, contractors, funding sources |
| Projects | Create, update, list, filter, retrieve, archive |
| Assignments | Assign users and manage project responsibilities |
| Contracts | Manage project contracts and contractors |
| Milestones | Create milestone plans and manage updates |
| Progress reports | Submit, review, approve, reject, request revisions |
| Finance | Budgets, releases, expenditures, approvals, summaries |
| Field monitoring | Inspections, issues, media uploads |
| Publications | Submit, review, approve, publish, unpublish |
| Citizen feedback | Submit, moderate, respond, resolve |
| Notifications | List, read, manage notifications |
| Audit logs | Authorized audit search and inspection |
| Public portal | Search and retrieve published project information only |

For each endpoint, define request/response schemas, authentication, authorization, validation, pagination, and error behaviour.

---

## 10. Recommended Implementation Sequence

1. **Inspect and validate the database:** Compare actual schema to the 28-table plan; reconcile discrepancies safely.
2. **Backend foundation and authentication:** Set up Express, TypeScript, PostgreSQL, Prisma, password hashing, token lifecycle, users, roles, and permissions.
3. **Reference data:** Implement ministries, agencies, regions, districts, roles, permissions, contractors, and funding sources.
4. **Core project management:** Implement projects, assignments, contracts, origin/status rules, and project-level authorization.
5. **Progress monitoring:** Implement milestones, verified updates, reports, review workflows, and weighted progress.
6. **Financial management:** Implement budgets, releases, expenditures, approvals, and financial summaries.
7. **Field monitoring:** Implement inspections, issues, private media storage, GPS, and mobile forms.
8. **Public portal:** Implement publication review, published-only public queries, and citizen feedback.
9. **Notifications and hardening:** Complete notifications, audit controls, dashboards, automated tests, rate limits, backups, monitoring, and deployment.

---

## 11. Rules for Any Coding Agent

1. Read this brief before making changes.
2. Inspect the existing repository first: framework, package manager, folder structure, conventions, and existing implementation.
3. Inspect the actual database before changing it.
4. Do not invent columns or status values. Check the schema and this brief; explain and document necessary changes.
5. Do not remove existing functionality unless explicitly requested or a migration plan is agreed.
6. Use migrations for schema changes; never make undocumented production changes.
7. Enforce business rules on the backend. Frontend validation is for usability, not security.
8. Use transactions for money, approvals, publication, and other multi-step operations.
9. Preserve historical records.
10. Apply least-privilege authorization to every protected route and service.
11. Keep internal and public data separate with explicit field-level disclosure rules.
12. Validate input and handle errors consistently.
13. Add tests for important workflows and constraints.
14. Document new endpoints, schema changes, environment variables, and setup steps.
15. Work in small, reviewable steps. Explain what will change, implement one coherent feature, and report tests and remaining work.

### Expected Agent Report Before Substantial Changes

- What was found in the repository.
- Relevant existing modules and tables.
- Proposed implementation plan.
- Assumptions and schema gaps.

### Expected Agent Report After Implementation

- Files created or changed.
- Migrations/schema changes.
- API routes and permissions added.
- Tests run and results.
- Configuration or manual steps still required.

---

## 12. Immediate Next Task: Full Database Schema Validation

The next task is **Phase 1: Full database schema validation.**

The coding agent should:

1. Inspect the repository and identify database configuration.
2. Connect to or inspect the target PostgreSQL schema, if access is available.
3. Report actual tables, columns, primary keys, foreign keys, unique constraints, check constraints, and indexes.
4. Compare the live schema with the 28-table design in this brief.
5. Identify missing, extra, or inconsistent objects.
6. Propose a safe reconciliation plan.
7. Do not execute destructive changes until the project owner approves.

If repository or database access is unavailable, request the relevant files or schema dump instead of claiming to have inspected them.

---

## 13. Project Baseline at a Glance

- **Project:** GovTrack Ghana.
- **Goal:** Manage, monitor, and publicly showcase government projects.
- **Interfaces:** Government administration dashboard, public project portal, field monitoring interface.
- **Database:** PostgreSQL.
- **Planned schema:** 28 tables across seven stages.
- **Recommended backend:** Nestjs, Prisma.
- **Frontend:** , Nextjs.
- **File storage:** External object storage; metadata in PostgreSQL.
- **Critical requirements:** Role-based access, verified progress, financial accountability, publication approval, citizen privacy, and auditability.
- **Next step:** Inspect and validate the actual database before building the application on top of it.
  
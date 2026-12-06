# Phase 0: Payload-First Security TDD Specification — Servisoft GSM

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are unconditionally denied (`allow read, write: if false;`).
2. **Verified Authentication**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Catalog Integrity (`/catalog_items/{itemId}`)**:
   - Only verified Administrators (`isAdmin()`) can create, update, or delete catalog items.
   - Public `get` and `list` operations are permitted only when `resource.data.isPublic == true` (or when `isAdmin()`).
   - `authorId` must equal `request.auth.uid` on creation and is immutable on update.
   - `createdAt` must equal `request.time` on creation and is immutable on update; `updatedAt` must equal `request.time`.
4. **PII Isolation & Ownership (`/service_requests/{requestId}`)**:
   - Contains PII (`senderName`, `senderEmail`). Blanket reads are forbidden.
   - `get` and `list` are strictly restricted to `resource.data.ownerId == request.auth.uid || isAdmin()`.
   - `create` requires a verified user where `incoming().ownerId == request.auth.uid`, `incoming().status == 'pending'`, and `incoming().createdAt == request.time`.
   - `update` follows Action-Based Update and Terminal State Locking (`existing().status != 'completed' || isAdmin()`).
5. **Site Configuration (`/site_configs/{configId}`)**:
   - Only `isAdmin()` can create or update site configuration documents.
   - `get` and `list` require `resource.data.isPublic == true || isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Payload 1 (Identity Spoofing on ServiceRequest)**: Authenticated user `user_A` creates a `service_requests` document with `ownerId: "user_B"`. -> `PERMISSION_DENIED`.
2. **Payload 2 (Unverified Email Write)**: Authenticated user with `email_verified: false` attempts to create a `service_requests` document. -> `PERMISSION_DENIED`.
3. **Payload 3 (Shadow Field Injection on CatalogItem)**: Admin sends `isValidCatalogItem` payload plus extra ghost key `isFeatured: true`. -> `PERMISSION_DENIED` via `hasOnly()`.
4. **Payload 4 (Privilege Escalation on CatalogItem)**: Non-admin user attempts to create or update `/catalog_items/tool_1`. -> `PERMISSION_DENIED`.
5. **Payload 5 (ID Poisoning Attack)**: User attempts to create `/service_requests/invalid$id!with spaces` or a 200-char ID. -> `PERMISSION_DENIED` via `isValidId()`.
6. **Payload 6 (Denial-of-Wallet Oversized String)**: User submits a `ServiceRequest` with `message` length 5,000 chars (exceeding `maxLength: 1200`). -> `PERMISSION_DENIED`.
7. **Payload 7 (PII Blanket Read Leak)**: Authenticated `user_B` attempts `get` or `list` on `service_requests` owned by `user_A`. -> `PERMISSION_DENIED`.
8. **Payload 8 (State Shortcutting on Create)**: User creates a `ServiceRequest` with initial `status: "completed"` instead of `"pending"`. -> `PERMISSION_DENIED`.
9. **Payload 9 (Terminal State Mutation)**: User attempts to update a `ServiceRequest` whose existing `status` is `"completed"`. -> `PERMISSION_DENIED`.
10. **Payload 10 (Immutable Field Tampering)**: User updates a `ServiceRequest` and modifies `createdAt` or `ownerId`. -> `PERMISSION_DENIED`.
11. **Payload 11 (Timestamp Forgery)**: User creates a `ServiceRequest` with a forged past or future `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
12. **Payload 12 (Value Poisoning on Update)**: Admin updates `availability` on `CatalogItem` to `"invalid_state"` or integer `123`. -> `PERMISSION_DENIED` via `isValidCatalogItem(incoming())`.

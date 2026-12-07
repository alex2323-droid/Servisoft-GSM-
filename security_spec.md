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
5. **PII Isolation & Order Integrity (`/service_orders/{orderId}`)**:
   - Contains PII (`customerWhatsApp`, `customerEmail`, `deviceOrSerial`). Blanket reads are forbidden.
   - `get` and `list` are strictly restricted to `resource.data.ownerId == request.auth.uid || isAdmin()`.
   - `create` requires a verified user where `incoming().ownerId == request.auth.uid`, `incoming().status == 'pending'`, `incoming().ownershipConfirmed == true`, and `incoming().createdAt == request.time`.
   - `update` follows Action-Based Update and Terminal State Locking (`(existing().status != 'delivered' && existing().status != 'cancelled') || isAdmin()`).
   - `ownerId`, `reference`, `itemId`, and `createdAt` are immutable after creation.
6. **Site Configuration (`/site_configs/{configId}`)**:
   - Only `isAdmin()` can create or update site configuration documents.
   - `get` and `list` require `resource.data.isPublic == true || isAdmin()`.
7. **Site Media (`/site_media/{mediaId}`)**:
   - Stores Admin-replaceable showcase images (`hero`, `diag`, `license`) synced globally across Web, PC, and Android APK.
   - `mediaId` must match `'hero' | 'diag' | 'license'` and equal `slot`.
   - `imageData` is strictly bounded (`10 <= imageData.size() <= 350000`) to prevent 1MB Denial-of-Wallet storage abuse.
   - Only verified `isAdmin()` can create, update, or delete media documents; public `get` and `list` require `resource.data.isPublic == true || isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Payload 1 (Identity Spoofing on ServiceRequest / ServiceOrder)**: Authenticated user `user_A` creates a `service_requests` or `service_orders` document with `ownerId: "user_B"`. -> `PERMISSION_DENIED`.
2. **Payload 2 (Unverified Email Write)**: Authenticated user with `email_verified: false` attempts to create a `service_requests` or `service_orders` document. -> `PERMISSION_DENIED`.
3. **Payload 3 (Shadow Field Injection on CatalogItem / ServiceOrder)**: Admin or user sends valid payload plus extra ghost key (`isFeatured: true` or `discountOverride: 100`). -> `PERMISSION_DENIED` via `hasOnly()`.
4. **Payload 4 (Privilege Escalation on CatalogItem / ServiceOrder)**: Non-admin user attempts to create/update `/catalog_items/tool_1` or set `status: "delivered"` on their own `ServiceOrder`. -> `PERMISSION_DENIED`.
5. **Payload 5 (ID Poisoning Attack)**: User attempts to create `/service_requests/invalid$id!with spaces` or `/service_orders/bad$id` or a 200-char ID. -> `PERMISSION_DENIED` via `isValidId()`.
6. **Payload 6 (Denial-of-Wallet Oversized String)**: User submits a `ServiceRequest` or `ServiceOrder` with oversized `message`/`notes`. -> `PERMISSION_DENIED`.
7. **Payload 7 (PII Blanket Read Leak)**: Authenticated `user_B` attempts `get` or `list` on `service_requests` or `service_orders` owned by `user_A`. -> `PERMISSION_DENIED`.
8. **Payload 8 (State Shortcutting on Create)**: User creates a `ServiceRequest` with `status: "completed"` or a `ServiceOrder` with `status: "delivered"` instead of `"pending"`. -> `PERMISSION_DENIED`.
9. **Payload 9 (Terminal State Mutation)**: User attempts to update a `ServiceRequest` whose `status` is `"completed"` or a `ServiceOrder` whose `status` is `"delivered"` or `"cancelled"`. -> `PERMISSION_DENIED`.
10. **Payload 10 (Immutable Field Tampering)**: User updates a `ServiceRequest` or `ServiceOrder` and modifies `createdAt`, `ownerId`, `reference`, or `itemId`. -> `PERMISSION_DENIED`.
11. **Payload 11 (Timestamp Forgery)**: User creates a `ServiceRequest` or `ServiceOrder` with a forged past or future `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
12. **Payload 12 (Value Poisoning on Update)**: Admin updates `availability` on `CatalogItem` or `status` on `ServiceOrder` to `"invalid_state"` or integer `123`. -> `PERMISSION_DENIED` via validation helpers.

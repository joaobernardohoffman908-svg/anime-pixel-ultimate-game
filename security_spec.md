# Security Specification (`playerAccounts`)

## 1. Data Invariants
- Every document under `/playerAccounts/{userId}` must belong exclusively to `request.auth.uid == userId`.
- `ownerUid` must equal `request.auth.uid` on create and remain immutable forever.
- `createdAt` must equal `request.time` on create and remain immutable forever; `updatedAt` must equal `request.time` on every create/update.
- All document IDs, strings, maps, and arrays have strict type and size bounds (`heroes <= 300`, `squad` between `4` and `6`, `gearInventory <= 400`, `crestInventory <= 400`, `pets <= 300`, `discoveredHeroIds <= 150`, `discoveredPetIds <= 100`, `unlockedHeroMutations <= 20`, `purchasedSkillIds <= 50`).
- No `allow list` or `allow delete` is permitted on `playerAccounts`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/playerAccounts/user123`.
2. Verified user A reading or writing `/playerAccounts/userB`.
3. Unverified email (`email_verified: false`) creating or updating `/playerAccounts/{uid}`.
4. Creating a doc with `ownerUid` spoofed to another UID.
5. Shadow-field injection (`{ ..., isAdmin: true }`) on create or update.
6. Updating `ownerUid` or `createdAt` to mutate ownership/creation time.
7. Client-forged `createdAt` / `updatedAt` timestamp not equal to `request.time`.
8. Invalid path ID containing `/` or exceeding 128 chars.
9. Oversight/Denial-of-Wallet array injection (`heroes` with 201+ items or `squad` size != 4).
10. Oversized `displayName` (> 80 chars) or `equippedPetId` (> 80 chars).
11. Wrong data types (`serverVersion: "4"`, `soundEnabled: "true"`, `heroes: "[]"`).
12. Querying `list` across `/playerAccounts` to scrape other players' accounts.

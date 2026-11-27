# PrivacyShield — PII Detection & Redaction Engine

Companion to `ARCHITECTURE.md` and `TESTING.md`. Implements FR-04…FR-10, FR-16.

> This is a rules specification, not implementation. Patterns are described precisely so they can be implemented and tested deterministically. All patterns must be **linear-time** (no nested quantifiers, no unbounded alternation overlap).

---

## 1. Engine Contract

- **Input:** a `Document` (list of segments) + `Options`.
- **Output:** `ScanResult` (resolved entities, counts, rejections) and later a `RedactResult`.
- **Pure and deterministic:** same input + options → same output.
- **Scope:** per-segment (one text line or one CSV cell). No cross-segment matching.
- **Entity types:** `EMAIL`, `PHONE`, `IP_ADDRESS`, `PAN`, `AADHAAR`, `CREDIT_CARD`.

### Pipeline per segment
1. Quick pre-filter per detector (cheap character checks).
2. Candidate extraction.
3. Normalisation (strip separators, case-fold where relevant).
4. Validation (checksum / structure).
5. Boundary checks.
6. Emit candidate or increment `rejected` counter.

Candidates from all detectors then go through the **resolver** (§10).

---

## 2. Boundary Rules (shared)

- Digit-based entities (phone, Aadhaar, card, IPv4) must **not** be directly preceded or followed by a digit.
- A letter or digit directly adjacent to a PAN candidate invalidates it (PAN must be a standalone token).
- Candidates immediately preceded by `+` are **never** Aadhaar or card (treated as phone only).
- Surrounding punctuation (`.,;:)]}"'` etc.) is allowed and excluded from the span.
- Segment length cap: segments over **100,000 characters** are scanned in windows of 10,000 characters with a 100-character overlap, and a warning is raised (guards pathological lines such as minified data).

---

## 3. EMAIL

**Format rules (practical subset of RFC 5322):**
- Local part: 1–64 chars from letters, digits and `. _ % + -`; no leading, trailing or consecutive dots.
- `@` separator, exactly one.
- Domain: 1+ labels separated by dots; each label 1–63 chars, letters/digits/hyphen, not starting or ending with a hyphen.
- TLD: alphabetic, 2–24 chars.
- Case-insensitive.

**Rejections:**
- TLD in a small denylist of common file extensions (`png`, `jpg`, `jpeg`, `gif`, `svg`, `webp`, `css`, `js`) — avoids matches like `icon@2x.png`.
- Total length > 254 chars.

**Canonical key:** lower-cased full address (trimmed). `Alice@Example.com` ≡ `alice@example.com`.
**Confidence:** `MEDIUM` (structural); `HIGH` is not used — there is no checksum.

---

## 4. PHONE

Three recognised families. Total digit count (excluding `+`) must be **10–15**.

| Family | Rules |
|---|---|
| **Indian** | Optional prefix `+91`, `91` or `0`; then 10 digits whose first digit is **6–9**. Allowed separators: single space or hyphen, in common groupings (`5-5`, `3-3-4`, `4-3-3`) |
| **North American** | Optional `+1`/`1`; area code (optionally in parentheses) and exchange code each start with **2–9**; groupings `NXX-NXX-XXXX`, `(NXX) NXX-XXXX`, `NXX.NXX.XXXX` |
| **International (E.164-like)** | Must start with `+`, country code 1–3 digits, then up to 12 more digits; optional single spaces/hyphens between groups |

**Rejections:**
- All digits identical (e.g. `0000000000`, `9999999999`).
- Fewer than 10 or more than 15 digits.
- Bare digit runs without prefix or separators that do not satisfy the Indian family (first digit 6–9, exactly 10 digits) are **not** phone numbers.
- Digit runs directly adjacent to other digits (boundary rule).

**Confidence:**
- `MEDIUM`: has `+` prefix or recognised separators/parentheses.
- `LOW`: bare 10-digit Indian-mobile-shaped run.
- A nearby context keyword (`phone`, `mobile`, `tel`, `call`, `contact`, `whatsapp`, `ph`) within 20 characters upgrades `LOW` → `MEDIUM` (informational only).

**Strict phone mode (Could, FR-23):** `LOW` candidates are dropped unless a context keyword is present.

**Canonical key:** digits only; leading `+91`/`91`/`0` stripped for Indian numbers so `+91 98765 43210`, `098765 43210` and `9876543210` share a key; other numbers keep the full digit string with country code.

---

## 5. IP_ADDRESS

### IPv4
- Four decimal octets `0–255` separated by dots.
- **Leading zeros rejected** (e.g. `192.168.01.1`) to avoid ambiguous octal forms.
- Boundary: not preceded by a digit or by `digit.`, not followed by a digit or `.digit`. This stops matches inside version strings with five or more parts (`1.2.3.4.5`).
- Confidence `MEDIUM`.

> Known limitation: a four-part version string such as `1.2.3.4` is indistinguishable from an IP and **will** be detected. This is documented in the sample as an intentional trade-off.

### IPv6
- Candidate: run of hex digits and colons (optionally ending in a dotted IPv4 tail).
- Structural parse: at most 8 groups of 1–4 hex digits; at most one `::`; with `::` the total explicit groups ≤ 7; without `::` exactly 8 groups; an IPv4 tail counts as two groups.
- Must contain at least one hex group (bare `::` is rejected).
- Rejected if adjacent to alphanumerics (avoids `std::vector`) and if it resembles a MAC (6 groups of 2 hex digits separated by `:` or `-`) or a time (`hh:mm:ss`).
- Confidence `MEDIUM`.

**Canonical key:** IPv4 as written (no zeros to normalise); IPv6 lower-cased and expanded to the compressed canonical form.

---

## 6. PAN (India)

**Format:** `AAAAA9999A` — 5 letters, 4 digits, 1 letter.
- 4th character (holder type) must be one of `P C H F A T B L J G`.
- 5th character is the holder's surname/entity initial (any letter).
- Standalone token (letters/digits on either side invalidate it).
- Matching is case-insensitive; canonical key is upper-case.

**Confidence:** `MEDIUM` when all-uppercase, `LOW` when lower/mixed case.
**Rejection counter:** structure match failing only the holder-type check increments `rejected`.

---

## 7. AADHAAR (India)

**Format:** 12 digits, either contiguous or grouped `4-4-4` with a single space or hyphen between groups (separators must be consistent within one number).

**Validation (all must pass):**
1. First digit **2–9**.
2. Not all digits identical; not a sequence of a single repeating 4-digit group.
3. **Verhoeff checksum** over all 12 digits is valid.
4. Not preceded by `+`; no adjacent digits.

**Confidence:** `HIGH` (checksum-validated).
**Canonical key:** the 12 digits.

> Out of scope: the 16-digit Aadhaar Virtual ID (VID).

---

## 8. CREDIT_CARD

### Candidate extraction
- A run of 13–19 digits, optionally split by **single** spaces or hyphens (separators must be consistent; commonly `4-4-4-4`, `4-6-5` for Amex, `4-4-4-4-3`).
- Boundary and `+` prefix rules apply.

### Validation (all must pass)
1. Length 13–19 after stripping separators.
2. **Luhn (mod 10) checksum valid** (mandatory — FR-05).
3. **Issuer prefix recognised** (optional setting, default `requireIssuerPrefix = false`; Luhn validation remains strictly mandatory):

| Brand | Prefix | Length(s) |
|---|---|---|
| Visa | 4 | 13, 16, 19 |
| Mastercard | 51–55, 2221–2720 | 16 |
| American Express | 34, 37 | 15 |
| Discover | 6011, 644–649, 65 | 16–19 |
| Diners Club | 300–305, 36, 38, 39 | 14–16 |
| JCB | 3528–3589 | 16–19 |
| RuPay | 60, 65, 81, 82, 508 | 16 |

4. Not all identical digits.

If Luhn fails → `rejected` +1 (this prevents false positives on random 16-digit strings). If Luhn passes but the issuer is unknown and `requireIssuerPrefix` is true → also `rejected` +1.

**Confidence:** `HIGH`. **Canonical key:** digits only.

### Luhn reference procedure
From the rightmost digit moving left, double every second digit; if the doubled value exceeds 9 subtract 9; sum all digits; valid when the sum is divisible by 10.

---

## 9. Verhoeff Reference

Uses the standard dihedral-group multiplication table (d), permutation table (p) and inverse table. Validation: process digits right-to-left starting with position 0, `c = d[c][p[position mod 8][digit]]`; the number is valid when the final `c` equals 0. (Tables are the standard published ones and live in `validators/verhoeff.ts` with a unit test against known vectors from `TESTING.md`.)

---

## 10. Overlap Resolution (`resolver`)

Candidates from different detectors may overlap (e.g. a 16-digit card containing a 10-digit phone-shaped substring, an email whose local part contains digits).

**Rules, applied in order:**
1. **Containment:** if one candidate fully contains another, the container wins.
2. **Priority** (for partial overlap): `CREDIT_CARD` > `AADHAAR` > `PAN` > `EMAIL` > `IP_ADDRESS` > `PHONE`.
3. **Length:** longer span wins.
4. **Position:** earlier start wins.

Losing candidates are discarded silently (not counted as rejected). The final list is sorted by position, non-overlapping.

**Known ambiguity:** a contiguous 12-digit string starting `91` that passes Verhoeff is classified `AADHAAR` (priority), even if it could be a phone number with country code.

---

## 11. Redaction Modes

Redaction operates on the resolved entity list and only for **enabled** types. Replacements never contain newlines.

### 11.1 Full Mask (`FULL`)
- Replace the entire entity with `[REDACTED]`.
- Option `labelledFullMask = true` → `[REDACTED:EMAIL]`, `[REDACTED:PHONE]`, `[REDACTED:IP]`, `[REDACTED:PAN]`, `[REDACTED:AADHAAR]`, `[REDACTED:CARD]`.

### 11.2 Partial Mask (`PARTIAL`)
General rule: masked characters become `X`; **separators and structure are preserved**.

| Type | Rule | Example |
|---|---|---|
| `CREDIT_CARD` | Keep last 4 digits | `4111 1111 1111 1111` → `XXXX XXXX XXXX 1111`; `4111-1111-1111-1111` → `XXXX-XXXX-XXXX-1111` |
| `AADHAAR` | Keep last 4 digits | `2345 6789 0124` → `XXXX XXXX 0124` |
| `PAN` | Keep last 4 characters | `ABCPE1234F` → `XXXXXX234F` |
| `PHONE` | Keep last 4 digits; keep `+` and separators | `+91 98765 43210` → `+XX XXXXX X3210` |
| `EMAIL` | Keep first character of local part and the full domain | `jane.doe@example.com` → `j***@example.com` |
| `IP_ADDRESS` | IPv4: keep first two octets. IPv6: keep first group | `192.168.1.10` → `192.168.X.X`; `2001:db8::1` → `2001:XXXX::X` |

(`X` replaces each masked character one-for-one for digits/letters; the email local part uses a fixed `***`.)

### 11.3 Consistent Pseudonymization (`PSEUDONYM`)

| Type | Placeholder |
|---|---|
| `EMAIL` | `EMAIL_nn` |
| `PHONE` | `PHONE_nn` |
| `IP_ADDRESS` | `IP_nn` |
| `PAN` | `PAN_nn` |
| `AADHAAR` | `AADHAAR_nn` |
| `CREDIT_CARD` | `CARD_nn` |

Rules:
- One counter **per type**, starting at 01, zero-padded to two digits (`EMAIL_09`, `EMAIL_10`, … `EMAIL_100`).
- Numbers assigned in **order of first appearance** (document order; row-major for CSV).
- Mapping key = `(type, canonicalKey)` — variations of the same value (case, separators, `+91` prefix) map to the same placeholder.
- Different values never share a placeholder.
- Mapping is built per redaction run from the entities of **enabled** types only, so output is deterministic and re-computable; toggling a type off and on yields identical numbering.
- Mapping exists only in volatile worker memory and the UI panel for the current session. Original values are masked by default. Reversible mappings and plaintext originals are strictly excluded from exported audit logs and reports.
- Placeholders must not be re-detected as PII if the output is re-scanned (guaranteed by their format; covered by a test).

---

## 12. CSV Handling

- Parse with Papa Parse (delimiter auto-detection among `,` `;` `\t` `|`), `header: false`, `skipEmptyLines: false`.
- Every cell is an independent segment, so a column like `email` or `contact` is covered without any column configuration.
- Serialise with the detected delimiter and newline. Quoting is normalised by Papa Parse (fields are quoted only when needed) — documented as a known minor round-trip difference.
- Ragged rows are preserved as-is.
- Formula-like cells (`=`, `+`, `-`, `@` prefix) are **not** modified; this is noted as a limitation in `SECURITY.md`.

---

## 13. Statistics Reported

| Metric | Meaning |
|---|---|
| `counts[type]` | Final resolved entities of that type |
| `counts.total` | Sum of all types |
| `rejected[type]` | Candidates that matched a pattern but failed validation |
| `rejected.total` | Sum of rejections |
| `stats.replaced[type]` | Entities actually replaced (enabled types) |
| `stats.kept[type]` | Entities left in place (type disabled) |
| `durationMs` | Scan or redaction time |

---

## 14. Test Vector Reference (summary)

| Case | Input | Expected |
|---|---|---|
| Card (Visa, Luhn ✓) | `4111 1111 1111 1111` | `CREDIT_CARD` |
| Card (Mastercard) | `5555 5555 5555 4444` | `CREDIT_CARD` |
| Card (Amex 4-6-5) | `3782 822463 10005` | `CREDIT_CARD` |
| Card (Discover) | `6011 1111 1111 1117` | `CREDIT_CARD` |
| Card (Luhn ✗) | `4111 1111 1111 1112` | not flagged, `rejected.CREDIT_CARD` +1 |
| Aadhaar (Verhoeff ✓) | `2345 6789 0124` | `AADHAAR` |
| Aadhaar (Verhoeff ✓) | `4987 6543 2102` | `AADHAAR` |
| Aadhaar (Verhoeff ✓) | `3123 4567 8909` | `AADHAAR` |
| Aadhaar (Verhoeff ✗) | `2345 6789 0125` | not flagged, `rejected.AADHAAR` +1 |
| Aadhaar (first digit 1) | `1234 5678 9012` | not flagged |
| PAN | `ABCPE1234F` | `PAN` |
| PAN (bad holder letter) | `ABCXE1234F` | not flagged |
| Email | `jane.doe@example.com` | `EMAIL` |
| Email decoy | `icon@2x.png` | not flagged |
| IPv4 | `192.168.1.10` | `IP_ADDRESS` |
| IPv4 invalid | `999.1.1.1`, `192.168.01.1` | not flagged |
| IPv6 | `2001:db8::1` | `IP_ADDRESS` |
| Phone (Indian) | `+91 98765 43210`, `9876543210` | `PHONE` |
| Phone (US) | `(415) 555-0132` | `PHONE` |

The complete matrix is in `TESTING.md`.

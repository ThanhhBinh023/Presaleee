# Báo cáo Kiểm thử Toàn diện Dự án Presaleee

- **Dự án:** Presaleee Monorepo (Backend TypeScript/Express/PostgreSQL + Frontend React/Vite + AI Service)
- **Nhánh Git (Branch):** `feature/setting`
- **Ngày kiểm thử:** 2026-12-15
- **Môi trường kiểm thử:**
  - Runtime: Node.js `v24.11.0`, Windows
  - Backend: `http://127.0.0.1:5000` (`tsx src/index.ts`)
  - Frontend: `http://localhost:5173` (`vite`)
  - Database: Local PostgreSQL 16 + `pgvector` (`pgvector/pgvector:pg16`, đã áp dụng đầy đủ 14 migration từ `001_initial_schema.sql` → `014_settings_and_remove_architect.sql` với 21 bảng)
  - *Lưu ý hạ tầng:* Kết nối Supabase mặc định trong `backend/.env` (`postgres.cpjwrkvetndfijrqxgqx`) hiện báo lỗi `(ENOTFOUND) tenant/user postgres.cpjwrkvetndfijrqxgqx not found` (project Supabase đang bị pause/xóa), nên toàn bộ kiểm thử động đã được thực thi trên PostgreSQL + `pgvector` cục bộ qua Docker để đảm bảo không ảnh hưởng dữ liệu cloud.

---

## 1. Tổng quan Kết quả Kiểm thử (Executive Summary)

| Hạng mục Kiểm thử | Phạm vi | Tổng số | Pass | Fail | Skip | Trạng thái |
|---|---|---:|---:|---:|---:|---|
| **Build, Lint & Spec** | Backend `tsc`, Frontend `vite build`, `oxlint`, OpenAPI validator | 4 | 2 | 2 | 0 | ⚠️ Cảnh báo |
| **Unit Testing** | 8 test suites (Backend services + Frontend utils) | 19 | 19 | 0 | 0 | ✅ PASS (100%) |
| **API Testing (Toàn dự án G1–G15)** | 15 nhóm API (Health, Auth, Users, Clients, Rate Cards, Leads, Meetings, Proposals, Portal, Knowledge, RAG, Dashboard, Audit, Settings) | 79 | 79 | 0 | 0 | ✅ PASS (100% — đã sửa 2 lỗi 500) |
| **API Testing (Bộ E2E cũ G1–G14)** | 7 file `backend/api_test/g*.e2e.mjs` chạy nguyên bản | 188 | 39 | 140 | 9 | ❌ Lệch contract RBAC |
| **Performance Testing** | 12 kịch bản tải (tổng 3,850 requests, C=10..50) | 12 | 12 | 0 | 0 | ✅ PASS (0% lỗi) |
| **Web Testing (E2E UI)** | 5 luồng chính trên trình duyệt sống `localhost:5173` | 5 | 5 | 0 | 0 | ✅ PASS (có 5 góp ý UI) |

---

## 2. Build, Lint & Static Checks

| Kiểm tra | Lệnh thực thi | Kết quả | Ghi chú chi tiết |
|---|---|---|---|
| Frontend Build | `npm run build:frontend` (`tsc -b && vite build`) | ✅ **PASS** | 1,991 modules biên dịch thành công trong 26.36s. Cảnh báo bundle chính `dist/assets/index-*.js` nặng **953.18 kB** (gzip 220.06 kB) > 500 kB, nên xem xét code-splitting (`React.lazy`). |
| Frontend Lint | `npm run lint:frontend` (`oxlint`) | ✅ **PASS** | 0 lỗi lint. |
| Backend TypeScript Build | `npm run build:backend` (`tsc`) | ❌ **FAIL** | **23 lỗi biên dịch TypeScript** tập trung ở 6 file meeting use-case cũ không đồng bộ với `IMeetingRepository` / `Meeting` entity: `MeetingDTOs.ts`, `CreateMeetingUseCase.ts`, `GetMeetingByIdUseCase.ts`, `InspectMeetingUseCase.ts`, `ListMeetingsByLeadUseCase.ts`, `UpdateMeetingLifecycleUseCase.ts`. Runtime `tsx` bỏ qua type-check nên server vẫn chạy được. |
| OpenAPI Spec Validation | `npm run docs:openapi --workspace=backend` | ❌ **FAIL** | Tài liệu OpenAPI mới mô tả **78/135** handler đang đăng ký. Toàn bộ 30 route mới của `settingsRoutes.ts` và các route bổ sung trong `meetingRoutes.ts`, `proposalRoutes.ts` chưa được cập nhật vào spec. |

---

## 3. Unit Testing (Kiểm thử Đơn vị)

Thực thi bằng `node:test` + `tsx` trên các module nghiệp vụ cốt lõi của Backend và tiện ích của Frontend: **19/19 PASS (100%)** trong **775 ms**.

| Suite | Module kiểm thử | Số test | Pass | Fail | Nội dung xác minh |
|---|---|---:|---:|---:|---|
| 1 | `AuthCredentialsService.ts` | 3 | 3 | 0 | Hash `scrypt` với salt ngẫu nhiên, verify mật khẩu đúng/sai, từ chối hash sai định dạng/`EMPTY_PASSWORD_HASH`, kiểm tra độ dài mật khẩu (12–128 ký tự). |
| 2 | `AuthTokenService.ts` | 4 | 4 | 0 | Ký & xác thực JWT HS256, từ chối token bị chỉnh sửa/sai chữ ký, `toPublicUser` loại bỏ `passwordHash`, sinh opaque token & hash SHA-256. |
| 3 | `TotpService.ts` (2FA) | 2 | 2 | 0 | Sinh Base32 secret, sinh mã TOTP 6 chữ số theo RFC 6238, verify mã hợp lệ (có khoảng trắng) & từ chối mã sai, dựng chuẩn `otpauth://totp/...` URI. |
| 4 | `TextSplitterService.ts` | 3 | 3 | 0 | Chuỗi rỗng/khoảng trắng trả `[]`, văn bản ngắn trả 1 chunk, văn bản dài cắt sliding window đúng kích thước và overlap. |
| 5 | `ExportFilename.ts` | 1 | 1 | 0 | Slugify tiêu đề ASCII, giữ nguyên dấu tiếng Việt Unicode (NFC), fallback về `'Proposal'` khi rỗng. |
| 6 | `RequestValidation.ts` | 2 | 2 | 0 | Kiểm tra toàn bộ validators: `requiredText`, `nullableText`, `requiredUuid`/`optionalUuid`, `normalizeEmail`, `nonNegativeAmount`, `requiredBoolean`, `parseEnum`, `currencyCode`, `isoTimestamp`, `pagination`, `booleanQuery`, `jsonObject`, `assignIfPresent`. |
| 7 | `ClientPortalProjection.ts` | 1 | 1 | 0 | Ẩn toàn bộ trường chi phí nội bộ (`monthlyRate`, `hourlyRate`, `totalTeamCost`, `marginPct`, `internalNotes`) và redact đơn giá trong văn bản mô tả trước khi gửi ra Client Portal. |
| 8 | `frontend/src/utils/format.ts` | 3 | 3 | 0 | `initialsOf`, `formatDateTime` (ISO hợp lệ, null, invalid), `formatMoney` (USD, NaN/null, mã tiền tệ không hợp lệ). |

---

## 4. API Testing (Kiểm thử Tất cả API của Dự án)

### 4.1. Kiểm thử Toàn diện 15 Nhóm API (G1–G15) với đầy đủ vai trò RBAC/PBAC

Thực thi với đúng phân quyền hiện hành (`ADMIN` hệ thống `admin@presaleee.io`, `PRESALE_LEAD` trưởng dự án, `VIEWER` chỉ đọc, và Client Portal Bearer Token): ban đầu đạt **77/79 PASS (97.5%)**, phát hiện **2 lỗi HTTP 500 thực tế**; sau khi khắc phục và chạy lại toàn bộ 15 nhóm API đã đạt **79/79 PASS (100%)**.

| Nhóm API | Số test | Pass | Fail | Các endpoint chính đã kiểm thử |
|---|---:|---:|---:|---|
| **G1. Health & Docs** | 2 | 2 | 0 | `GET /health`, `GET /docs/openapi.json` |
| **G2. Auth & Session** | 7 | 7 | 0 | `POST /auth/login`, `GET /auth/me`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/logout`, 401 sai mật khẩu |
| **G3. Users & Directory** | 7 | 7 | 0 | `GET /users/me/organizations`, `POST/GET/PATCH /users`, `GET /users/:id`, `PATCH /users/me`, RBAC VIEWER 403 |
| **G4. Clients** | 4 | 4 | 0 | `POST/GET /clients`, `GET/PATCH /clients/:id` |
| **G5. Rate Cards** | 3 | 3 | 0 | `POST/GET /rate-cards`, `PATCH /rate-cards/:id` |
| **G6. Leads & PBAC** | 8 | 8 | 0 | `POST/GET /leads`, `GET/PATCH /leads/:id`, `PATCH /leads/:id/status` (state machine + BANT 409 guard), `POST/GET/PATCH /leads/:id/members`, `POST /leads/intake/analyze` guard, ADMIN 403 isolation |
| **G7. Discovery Meetings** | 5 | 5 | 0 | `POST/GET /leads/:leadId/meetings`, `GET /meetings/:id`, `POST /meetings/:id/transcript`, `PATCH /meetings/:id/status` |
| **G8. Proposals & Exports** | 7 | 7 | 0 | `POST/GET /proposals`, `GET /proposals/:id`, `PUT /proposals/:id/sheets/:name`, `PATCH /proposals/:id/lifecycle` (`IN_REVIEW` → `APPROVED`), `GET /export-excel` (`.xlsx` hợp lệ), `GET /export-pdf` (`%PDF` hợp lệ), RBAC VIEWER 403 |
| **G9–G10. Client Portal** | 6 | 6 | 0 | `POST /portal/sessions`, `POST/GET /proposals/:id/portal-materials`, `GET /portal/proposals/:id` (redacted), `POST/GET /portal/proposals/:id/comments`, `GET /portal/proposals/:id/export-pdf`, `DELETE /portal/sessions/:id` (thu hồi → 401) |
| **G11–G12. Knowledge & RAG** | 4 | 4 | 0 | `GET /knowledge/documents`, `POST /knowledge/ask` (guard 400), `POST /rag/search` (guard 400), `POST /rag/generate-proposal` (guard 400) |
| **G13. Dashboard** | 3 | 3 | 0 | `GET /dashboard/overview`, `GET /dashboard/leads`, `GET /dashboard/activity` |
| **G14. Audit Logs** | 2 | 2 | 0 | `GET /audit-logs` (ADMIN 200, VIEWER 403) |
| **G15. Settings — Account** | 6 | 6 | 0 | `GET /settings/account`, `PATCH /profile`, `POST /2fa/setup → enable → disable`, `PATCH /notifications`, `POST /notifications/read`, `PATCH /integrations`, `DELETE /sessions/others` |
| **G15. Settings — Project** | 8 | 8 | 0 | `GET /settings/projects/:id`, `PATCH /qualification`, `/ai-instructions`, `/commercial`, `/portal`, `/general`, `POST/resend/DELETE /invitations`, `G15-13b` invalid UUID → **400** (đã sửa từ 500) ✅ |
| **G15. Settings — System** | 6 | 6 | 0 | `GET /settings/system` (ADMIN 200, VIEWER 403), `PATCH /security-policy`, `PATCH /ai-config`, `GET /system/users`, `GET /system/audit-logs`, `G15-19` `PATCH /system/users/:userId/status` + `emergency-reset` → **200** (đã sửa lỗi SQL `42P08`) ✅ |
| **Cleanup / Delete APIs** | 1 | 1 | 0 | `DELETE` portal-material, proposal, lead, rate-card, client |

#### Chi tiết 2 lỗi HTTP 500 đã phát hiện và khắc phục (Đã verify PASS 79/79):
1. **[FIXED - HIGH] `PATCH /api/v1/settings/system/users/:userId/status` trả HTTP 500 (`42P08`)**
   - **Vị trí:** `backend/src/infrastructure/database/repositories/PostgresSettingsRepository.ts:936` (`setUserGlobalStatus`)
   - **Khắc phục:** Ép kiểu tường minh `$1::varchar` và `$1::text` trong câu SQL `UPDATE users` để loại bỏ xung đột suy diễn kiểu tham số PostgreSQL.
2. **[FIXED - MEDIUM] `GET /api/v1/settings/projects/:id` & `PATCH /api/v1/leads/:id` trả HTTP 500 khi `:id` không phải UUID**
   - **Vị trí:** `SettingsController.ts` và `LeadIntakeController.ts`
   - **Khắc phục:** Bổ sung `requiredUuid(...)` cho các tham số định danh (`id`, `userId`, `sessionId`, `invitationId`, `targetUserId`) trước khi truy vấn DB, đảm bảo trả đúng `400 Bad Request`.

### 4.2. Kết quả chạy bộ E2E cũ (`backend/api_test/g1..g14`)

| File test | Pass | Fail | Skip | Nguyên nhân chính |
|---|---:|---:|---:|---|
| `g1_g2_auth.e2e.mjs` | 25 | 4 | 0 | `POST /auth/register` nay trả role `VIEWER` (thay vì `ADMIN` như thiết kế cũ) và cookie `presaleee_access` đổi path scope. |
| `g3_g4_directory.e2e.mjs` | 4 | 26 | 0 | Bị chặn dây chuyền (403) do bootstrap user đăng ký mới mang role `VIEWER`. |
| `g5_g6_pricing_and_leads.e2e.mjs` | 3 | 28 | 0 | Tương tự (bootstrap user là `VIEWER`). |
| `g7_g8_meetings_and_proposals.e2e.mjs` | 0 | 17 | 9 | Tương tự (bootstrap user là `VIEWER`). |
| `g9_g10_portal.e2e.mjs` | 0 | 20 | 0 | Tương tự (bootstrap user là `VIEWER`). |
| `g11_g12_knowledge_rag.e2e.mjs` | 5 | 23 | 0 | Tương tự (bootstrap user là `VIEWER`). |
| `g13_g14_dashboard_audit.e2e.mjs` | 2 | 22 | 0 | Tương tự (bootstrap user là `VIEWER`). |
| **Tổng cộng** | **39** | **140** | **9** | **Khuyến nghị:** Cập nhật bootstrap của bộ `api_test/` dùng tài khoản `admin@presaleee.io` hoặc tạo `PRESALE_LEAD` trước khi chạy. |

---

## 5. Performance Testing (Kiểm thử Hiệu năng & Chịu tải)

Chạy 12 kịch bản chịu tải đồng thời (tổng **3,850 requests**) trực tiếp vào Backend + Local PostgreSQL. **Tỷ lệ lỗi = 0.00% trên toàn bộ 12 kịch bản.**

| Kịch bản | Method & Endpoint | Concurrency (C) | Tổng Req (N) | Throughput (RPS) | Min (ms) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Lỗi |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Health Check (baseline) | `GET /health` | 25 | 500 | **1,626.1** | 1.98 | 15.00 | 8.21 | 43.18 | 59.20 | 77.69 | 0 |
| Health Check (high load) | `GET /health` | 50 | 1,000 | **4,313.5** | 1.45 | 11.27 | 9.31 | 21.87 | 33.42 | 47.02 | 0 |
| Auth /me (JWT verify) | `GET /api/v1/auth/me` | 25 | 300 | **1,197.8** | 4.89 | 20.50 | 17.52 | 39.77 | 60.11 | 71.15 | 0 |
| Dashboard Overview (SQL agg) | `GET /api/v1/dashboard/overview` | 20 | 200 | **445.3** | 18.67 | 43.37 | 44.20 | 52.14 | 53.57 | 57.88 | 0 |
| Leads Directory | `GET /api/v1/leads` | 25 | 300 | **1,716.1** | 6.13 | 14.30 | 14.27 | 17.90 | 22.69 | 25.03 | 0 |
| Proposals List | `GET /api/v1/proposals` | 25 | 300 | **1,120.2** | 9.81 | 21.87 | 21.67 | 29.26 | 32.49 | 36.11 | 0 |
| Clients Directory | `GET /api/v1/clients` | 25 | 300 | **1,017.6** | 9.95 | 23.96 | 24.47 | 32.12 | 32.58 | 34.48 | 0 |
| Rate Cards List | `GET /api/v1/rate-cards` | 25 | 300 | **956.5** | 10.67 | 25.65 | 26.25 | 33.46 | 35.90 | 38.80 | 0 |
| Settings — Account | `GET /api/v1/settings/account` | 20 | 200 | **508.8** | 16.01 | 38.52 | 39.20 | 46.01 | 47.74 | 51.34 | 0 |
| Settings — System | `GET /api/v1/settings/system` | 20 | 200 | **1,041.0** | 8.21 | 18.61 | 18.88 | 22.34 | 23.07 | 26.97 | 0 |
| Audit Logs (paginated) | `GET /api/v1/audit-logs?limit=50` | 20 | 200 | **625.0** | 13.71 | 31.27 | 31.83 | 37.44 | 38.15 | 40.32 | 0 |
| Auth Login (`scrypt` CPU) | `POST /api/v1/auth/login` | 10 | 50 | **62.5** | 82.06 | 148.94 | 150.11 | 177.27 | 187.26 | 192.41 | 0 |

**Đánh giá hiệu năng:**
- Tất cả các endpoint đọc có DB đều đạt **p95 < 55 ms** và throughput từ **445 → 1,716 RPS** không xảy ra lỗi kết nối pool.
- Endpoint `POST /api/v1/auth/login` bị giới hạn CPU bởi `scrypt` (đúng thiết kế chống brute-force), đạt **62.5 RPS** với **p95 = 177.27 ms**.

---

## 6. Web Testing (Kiểm thử Giao diện & Luồng Người dùng Thực tế)

Thực thi kiểm thử E2E trên trình duyệt thật tại `http://localhost:5173` (kết nối Backend `http://localhost:5000`).

### 6.1. Kết quả các Luồng kiểm thử (5/5 PASS)

| # | Luồng kiểm thử | Đường dẫn | Kết quả | Chi tiết xác minh |
|---|---|---|---|---|
| 1 | **Landing Page** | `/` | ✅ **PASS** | HTTP 200, hiển thị đầy đủ Navbar, Hero section, 4 thẻ KPI, 4 trụ cột tính năng (`PILLAR 01`–`04`), CTA và Footer. Không có lỗi Console. |
| 2 | **Sign In Flow** | `/#signin` | ✅ **PASS** | Nhập sai mật khẩu → Backend trả 401 và UI hiện thông báo lỗi đúng. Nhập đúng `admin@presaleee.io` → redirect sang `#overview`, user card hiển thị `System Administrator / ADMIN`. |
| 3 | **Workspace Navigation** | `#overview`, `#analytics`, `#members`, `#audit`, `#clients` | ✅ **PASS** | Toàn bộ 5 màn hình hiển thị cho `ADMIN` tải mượt, không màn hình trắng, không crash, không có HTTP 4xx/5xx. Đúng cơ chế System Admin Isolation (ẩn Leads/Proposals/Rate Cards khỏi sidebar Admin). |
| 4 | **Settings Center (7 tabs)** | `/#profile` | ✅ **PASS** | Mở đủ 4 tab **Account Settings** (`Hồ sơ Cá nhân`, `Bảo mật & Phiên (2FA)`, `Thông báo (Matrix)`, `Tích hợp Công cụ`) và 3 tab **System Settings** (`Users & Security Policy`, `AI Models & Quotas`, `System Audit Logs`). Zero 4xx/5xx. |
| 5 | **Sign Out & Route Guard** | `/#signin` | ✅ **PASS** | Đăng xuất hủy phiên làm việc thành công; truy cập trực tiếp `#overview` sau đăng xuất bị điều hướng về `#signin`. |

### 6.2. Các vấn đề UI/UX & Console/Network ghi nhận

- **Browser Console Errors:** `0` lỗi trong toàn bộ phiên kiểm thử.
- **Network 401 khi chưa đăng nhập:** Tại trang chủ (`/`), frontend gọi `GET /api/v1/auth/me` (2 lần) và `POST /api/v1/auth/refresh` (3–4 lần) nhận 401 khi người dùng chưa đăng nhập (nên tối ưu tránh retry refresh nhiều lần ở trang public).
- **Các lỗi giao diện (UI/Layout) cần khắc phục:**
  1. **Navbar bị xuống dòng & cắt lề phải:** Ở độ phân giải `862×694` và `1280×800`, các mục menu trên Landing Page bị wrap xuống 2 dòng và badge ở góc phải bị cắt mép.
  2. **Trang Sign In tự điền sẵn email cá nhân & dư chữ `"email"`:** Lần đầu mở `#signin`, ô `Work Email` bị pre-fill sẵn `ntbinh1@gmail.com` kèm mật khẩu (cần bỏ hardcoded default trước khi lên production), đồng thời có chuỗi `"email"` thừa cạnh nhãn `Work Email`.
  3. **Tràn ngang bảng (Horizontal Overflow) ở `1280×800`:** Tại `#members` (cột `ACTIONS`) và `#audit` (các cột `ENTITY`, `RESULT`, `DETAIL`) bị tràn khỏi khung nhìn ngang.
  4. **Dữ liệu hiển thị tĩnh / chưa khớp thực tế:** Trang `#analytics` hiển thị `TĂNG TRƯỞNG: +12.5%` dù `TỔNG INTAKES = 0`; dòng mô tả phụ ở `#audit` ghi *"FAILED is empty unless a fixture row exists"* trong khi bảng ngay bên dưới có dòng `AUTH_LOGIN_FAILED` mang `RESULT = FAILED`.
  5. **Ngôn ngữ pha trộn Anh – Việt & bố cục Settings:** Nhiều màn hình trộn lẫn tiếng Anh và tiếng Việt trong cùng sidebar/thẻ; ở `1280×800`, menu con của Settings Center xếp chồng dọc thay vì 2 cột song song.

---

## 7. Đề xuất Ưu tiên Khắc phục (Action Items)

1. **[P0 - Critical]** Sửa lỗi SQL `42P08` trong `PostgresSettingsRepository.ts:936` (`setUserGlobalStatus`) để khôi phục API khóa/mở khóa tài khoản `PATCH /api/v1/settings/system/users/:userId/status`.
2. **[P1 - High]** Xóa hoặc cập nhật 6 file meeting use-case cũ đang gây lỗi `tsc` (`npm run build:backend` fail) và thêm validate UUID cho `SettingsController` (`GET /settings/projects/:id`) để trả 400 thay vì 500.
3. **[P1 - High]** Gỡ bỏ email/mật khẩu pre-fill mặc định (`ntbinh1@gmail.com`) trên màn hình `SignIn.tsx`.
4. **[P2 - Medium]** Cập nhật bộ E2E `backend/api_test/g1..g14` theo mô hình phân quyền mới (`POST /auth/register` tạo `VIEWER`, `admin@presaleee.io` là `ADMIN`), và bổ sung 57 route còn thiếu (đặc biệt là `settingsRoutes.ts`) vào OpenAPI spec.
5. **[P2 - Medium]** Sửa tràn ngang bảng ở `#members` & `#audit`, sửa wrap Navbar trang chủ, và áp dụng code-splitting cho bundle frontend (953 kB).

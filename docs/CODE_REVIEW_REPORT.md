# Báo cáo Code Review Toàn diện Dự án Presaleee

- **Dự án:** Presaleee Monorepo (`backend` TypeScript/Express/PostgreSQL + `frontend` React/Vite + `ai` FastAPI/PyTorch/Gemini)
- **Nhánh Git (Branch):** `feature/setting` (commit cơ sở: `a7e5807`)
- **Ngày review:** 2026-12-23
- **Phạm vi kiểm tra:**
  - Phân tích tĩnh: Backend `tsc --noEmit`, Frontend `tsc --noEmit`, Frontend `oxlint`
  - Rà soát mã nguồn toàn bộ `backend/src/`, `frontend/src/`, và `ai/` (bảo mật, đa thuê bao/RBAC/PBAC, SQL/CSDL, logic nghiệp vụ, tương thích API, xử lý lỗi, hiệu năng và đồng thời)

---

## 1. Tổng quan & Đánh giá Mức độ Nghiêm trọng (Executive Summary)

| Phân hệ | Critical | High | Medium | Low | Tổng số |
|---|---:|---:|---:|---:|---:|
| **Backend (`backend/src`) & Build** | 6 | 7 | 7 | 5 | **25** |
| **Frontend (`frontend/src`)** | 0 | 6 | 9 | 7 | **22** |
| **AI Service (`ai/`) & Tích hợp** | 3 | 5 | 5 | 3 | **16** |
| **Tổng cộng** | **9** | **18** | **21** | **15** | **63** |

### Kết quả Kiểm tra Tĩnh (Static Analysis)

| Công cụ | Phạm vi | Kết quả | Ghi chú |
|---|---|---|---|
| `npx tsc --noEmit` | `backend/` | ❌ **FAIL (24 lỗi)** | 6 file legacy trong `application/dtos/MeetingDTOs.ts` và `application/use-cases/*Meeting*UseCase.ts` không biên dịch được (`npm run build` gãy). |
| `npx tsc --noEmit` | `frontend/` | ✅ **PASS (0 lỗi)** | Không có lỗi TypeScript. |
| `npm run lint` (`oxlint`) | `frontend/` | ⚠️ **55 cảnh báo, 0 lỗi** | Chủ yếu là `react(set-state-in-effect)`, `react-hooks(exhaustive-deps)`, `react(purity)`, `react(only-export-components)`. |

### Tiêu chí Phân loại Mức độ Nghiêm trọng

- **Critical (Khẩn cấp — Chặn phát hành):** Lỗ hổng phá vỡ cách ly đa thuê bao (multi-tenancy), leo thang đặc quyền toàn hệ thống, backdoor hardcoded, lộ endpoint AI không xác thực gây cạn quota/OOM, hoặc lỗi làm gãy build/luồng lõi.
- **High (Cao — Cần sửa ngay):** Vượt quyền RBAC/PBAC, bỏ qua passcode/2FA, sai lệch contract Frontend–Backend làm hỏng chức năng chính, lỗi đột biến trực tiếp React state, crash khởi động dịch vụ AI.
- **Medium (Trung bình — Sửa trong sprint):** Thiếu rate limiting xác thực, race condition bất đồng bộ, lỗi nhập liệu form, lỗi HTTP 500 do thiếu kiểm tra UUID/`NaN`, rò rỉ thông báo lỗi nội bộ.
- **Low (Thấp — Nợ kỹ thuật):** Hardcode email/URL dev, code chết, cấu hình TLS/env chưa tối ưu, cảnh báo lint.

---

## 2. Chi tiết Lỗi — Backend (`backend/src`) & Build

### 2.1. Critical (6 lỗi)

#### [CRIT-01] Đăng ký công khai cho phép gia nhập bất kỳ Organization nào chỉ bằng tên (Phá vỡ Multi-Tenancy)
- **Vị trí:** `backend/src/infrastructure/database/repositories/PostgresUserRepository.ts:57-83`
- **Nguyên nhân:** `POST /api/v1/auth/register` tìm organization theo tên (`LOWER(TRIM(name)) = LOWER(TRIM($1))`). Nếu tồn tại, hệ thống gắn thẳng user mới đăng ký vào organization đó với trạng thái `ACTIVE` mà không cần lời mời hay phê duyệt, đồng thời cấp ngay session token.
- **Tác động:** Bất kỳ người ngoài nào biết hoặc đoán được tên tổ chức đều có thể xâm nhập tenant đó, đọc dữ liệu clients/rate cards/proposals/knowledge base, và kết hợp với `[CRIT-04]` để leo thang lên `PRESALE_LEAD`.
- **Khắc phục:** Từ chối đăng ký với `409 Conflict` khi tên organization đã tồn tại; bắt buộc dùng luồng lời mời (invitation) để gia nhập tổ chức có sẵn.

#### [CRIT-02] Google OAuth tự động gán tài khoản Gmail ngoài vào Organization đầu tiên trong DB & bỏ qua 2FA
- **Vị trí:** `backend/src/presentation/controllers/AuthController.ts:240-258`
- **Nguyên nhân:** `POST /api/v1/auth/google/exchange` gán mọi tài khoản Google chưa tồn tại vào tổ chức cũ nhất trong CSDL (`SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1`). Với user đã tồn tại, endpoint cấp cookie phiên ngay mà không kiểm tra `two_factor_enabled`.
- **Tác động:** Mọi tài khoản Gmail bên ngoài đều có quyền truy cập vào workspace của tenant chính; tài khoản đang bật 2FA có thể bị vượt qua qua OAuth.
- **Khắc phục:** Tạo organization riêng cho user Google mới (hoặc yêu cầu lời mời đang chờ) và bắt buộc xác thực 2FA nếu `two_factor_enabled = true`.

#### [CRIT-03] Chiếm đoạt user xuyên tenant và giáng cấp System Admin qua API quản lý thành viên Lead
- **Vị trí:** `backend/src/presentation/controllers/LeadIntakeController.ts:560-571, 637-648`
- **Nguyên nhân:**
  - `addMember` tìm user toàn cục theo `email` (không lọc `organization_id`) và chạy `UPDATE users SET organization_id = $1 WHERE id = $2` để cưỡng bức chuyển user sang organization của người gọi.
  - `updateMemberRole` chạy `UPDATE users SET role = $1 WHERE id = $2` ghi đè vai trò toàn cục mà không bảo vệ `role <> 'ADMIN'`.
- **Tác động:** Bất kỳ user nào tạo lead đều có thể nhập email của nạn nhân thuộc tổ chức khác để kéo họ ra khỏi tổ chức gốc, thậm chí giáng cấp System `ADMIN` xuống `VIEWER`.
- **Khắc phục:** Giới hạn truy vấn `users` theo `organization_id = $2`; tuyệt đối không sửa `users.organization_id` hoặc `users.role` từ API thành viên cấp dự án.

#### [CRIT-04] Tự động leo thang đặc quyền vĩnh viễn từ `VIEWER` lên `PRESALE_LEAD` + Backdoor email hardcoded
- **Vị trí:**
  - `backend/src/infrastructure/database/connection.ts:11-23`
  - `backend/src/infrastructure/database/repositories/PostgresAuthRepository.ts:40-64, 76-100`
  - `backend/src/presentation/routes/leadIntakeRoutes.ts:12, 15`
  - `backend/src/presentation/controllers/LeadIntakeController.ts:93-128, 187-224`
- **Nguyên nhân:**
  1. `connection.ts` chạy lệnh `UPDATE users SET role = 'PRESALE_LEAD'` trên mỗi lần mở kết nối DB pool cho mọi `VIEWER` có lead/membership hoặc có `email ILIKE '%nva%'` (backdoor hardcoded).
  2. `POST /api/v1/leads` và `POST /api/v1/leads/intake/analyze` (`persist: true`) không chặn `VIEWER`. Sau khi `VIEWER` tạo lead, `PostgresAuthRepository.findUserByEmail`/`findUserById` tự động cập nhật vĩnh viễn `users.role = 'PRESALE_LEAD'`.
- **Tác động:** Mọi tài khoản `VIEWER` chỉ-đọc đều có thể tự leo thang thành `PRESALE_LEAD` toàn tổ chức (nằm trong `ORGANIZATION_ADMIN_ROLES`, có quyền sửa clients, rate cards, users, audit logs).
- **Khắc phục:** Xóa hoàn toàn hook `dbPool.on('connect')` và điều kiện `email ILIKE '%nva%'`; bỏ logic ghi đè `users.role` trong `PostgresAuthRepository`; áp dụng `requireNotViewer` cho `POST /leads` và `POST /leads/intake/analyze` khi `persist: true`.

#### [CRIT-05] Hardcode ánh xạ `CANONICAL_ORG_MAP` phá vỡ cách ly đa thuê bao
- **Vị trí:** `backend/src/presentation/middlewares/requireAuth.ts:101-105, 115-117, 129-131`
- **Nguyên nhân:** Middleware xác thực hardcode 3 UUID tổ chức và âm thầm ghi đè `req.auth.organizationId` thành UUID của tổ chức thứ 4.
- **Tác động:** Trộn lẫn và lộ toàn bộ dữ liệu giữa 4 tổ chức khác nhau.
- **Khắc phục:** Xóa `CANONICAL_ORG_MAP` khỏi `requireAuth.ts`; nếu cần gộp dữ liệu lịch sử, xử lý bằng migration một lần duy nhất.

#### [CRIT-06] Lỗi biên dịch TypeScript (`npm run build` thất bại với 24 lỗi)
- **Vị trí:**
  - `backend/src/application/dtos/MeetingDTOs.ts:1`
  - `backend/src/application/use-cases/CreateMeetingUseCase.ts:18, 35, 44, 49`
  - `backend/src/application/use-cases/GetMeetingByIdUseCase.ts:13`
  - `backend/src/application/use-cases/InspectMeetingUseCase.ts:6, 34, 66, 68, 74, 99, 100, 145`
  - `backend/src/application/use-cases/ListMeetingsByLeadUseCase.ts:13`
  - `backend/src/application/use-cases/UpdateMeetingLifecycleUseCase.ts:6, 20, 25`
- **Nguyên nhân:** 6 file meeting cũ vẫn import các type (`MeetingSourceTool`, `ActionItem`, `GapAnalysis`), gọi phương thức (`listByLeadId`, `update`) và trạng thái (`"REOPENED"`) đã bị xóa/đổi tên trong `Meeting.ts` và `IMeetingRepository.ts` khi refactor sang `MeetingUseCases.ts`.
- **Tác động:** `npm run build` (`tsc`) thất bại hoàn toàn, không thể build bản production (`dist/index.js`).
- **Khắc phục:** Xóa 6 file legacy không còn được nối trong `container.ts` (hoặc đồng bộ hoàn toàn với `Meeting` entity và `IMeetingRepository`).

---

### 2.2. High (7 lỗi)

#### [HIGH-01] Vượt qua `requireNotViewer` và leo thang `req.auth.role` qua `req.body`
- **Vị trí:** `backend/src/presentation/middlewares/requireAuth.ts:25-75`
- **Nguyên nhân:** Khi route không có `:id`/`:leadId`/`:proposalId` trên URL (ví dụ `POST /proposals`, `POST /knowledge/documents`, `POST /rag/ingest`, `POST /portal/sessions`), middleware tin tưởng `req.body.leadId` hoặc `req.body.proposalId` mà không kiểm tra quyền sở hữu tenant hay liên quan tới tài nguyên đích, rồi gán `req.auth.role = project_role`.
- **Tác động:** Một `VIEWER` có vai trò trên 1 dự án bất kỳ có thể chèn `leadId` đó vào `req.body` để vượt qua `requireNotViewer` trên các API ghi khác.
- **Khắc phục:** Không lấy ID phân quyền từ `req.body` trong middleware toàn cục, luôn lọc PBAC theo `organization_id` và không ghi đè `req.auth.role`.

#### [HIGH-02] Vượt quyền PBAC trên Lead xuyên tenant / Lead có `created_by IS NULL`
- **Vị trí:** `backend/src/presentation/controllers/LeadIntakeController.ts:538-558, 620-635, 670-685, 706-721`
- **Nguyên nhân:** `addMember`, `updateMemberRole`, `removeMember`, `deleteLead` truy vấn `leads` thiếu `AND organization_id = $2` và coi `!leadRow.created_by` là `PRESALE_LEAD` cho mọi user đã đăng nhập.
- **Tác động:** Mọi user ở bất kỳ tổ chức nào đều có thể thêm/sửa/xóa thành viên trên các lead có `created_by = NULL`.
- **Khắc phục:** Luôn lọc `AND organization_id = $2` và bỏ nhánh fallback `!leadRow.created_by`.

#### [HIGH-03] Thiếu kiểm tra RBAC/PBAC nhất quán trên nhiều endpoint ghi dữ liệu
- **Vị trí:**
  - `backend/src/presentation/routes/meetingRoutes.ts:26-40`: `POST /meetings/:meetingId/inspect` ghi đè transcript **trước** khi gọi `controller.analyze` (nơi kiểm tra `verifyWriteAccess`), khiến `VIEWER`/`SALES_REP` vẫn ghi đè được transcript trước khi nhận 403.
  - `backend/src/presentation/routes/index.ts:54-55`: `POST /leads/:leadId/meetings` và `POST /leads/:leadId/proposals` thiếu `requireNotViewer`.
  - `backend/src/presentation/controllers/LeadIntakeController.ts:464-480`: `PATCH /leads/:id/status` không kiểm tra `VIEWER` hay PBAC.
  - `backend/src/presentation/controllers/LeadIntakeController.ts:157-165, 408-414`: `qualify` và `updateLead` fallback `projectRole` về `scope.claims?.role`, làm vô hiệu hóa nhánh chặn `ADMIN`/`SALES_REP` không thuộc dự án.
  - `backend/src/application/use-cases/RateCardUseCases.ts:236-245`: `POST /rate-cards/pricing/calculate` (`apply: true`) cho phép `SALES_REP` hoặc non-member ghi đè bảng giá proposal.
  - `backend/src/presentation/controllers/ProposalController.ts:381-387`: `DELETE /proposals/:id` chỉ chặn `VIEWER`, cho phép `SALES_REP`/non-member xóa proposal bất kỳ trong tổ chức.
  - `backend/src/application/use-cases/UserUseCases.ts:188-215`: `PRESALE_LEAD` có thể giáng cấp hoặc vô hiệu hóa `ADMIN` nếu tổ chức có ≥ 2 `ADMIN`.
- **Khắc phục:** Kiểm tra RBAC/PBAC thống nhất trước mọi thao tác ghi trên tất cả các endpoint trên.

#### [HIGH-04] Vượt qua Passcode Client Portal trên API AI/Comments/Materials & hỏng xuất PDF khi bật Passcode
- **Vị trí:** `backend/src/application/use-cases/PortalUseCases.ts:126-137, 161-286, 294-296`
- **Nguyên nhân:** Chỉ `GetPortalProposalUseCase` kiểm tra `passcodeEnabled`/`passcodeHash`; các endpoint `POST /questions`, `GET/POST /comments`, `GET /materials` không hề kiểm tra passcode. Ngược lại, `ExportPortalProposalPdfUseCase` (dòng 295) gọi `getSharedProposal.execute` mà không truyền header `x-portal-passcode`, làm gãy tính năng tải PDF khi bật passcode. Ngoài ra passcode được băm bằng SHA-256 không salt và so sánh bằng `!==`.
- **Khắc phục:** Đưa kiểm tra passcode vào middleware chung cho mọi route `/portal/proposals/:proposalId/*`, truyền passcode cho PDF export, và dùng `scrypt` + `timingSafeEqual`.

#### [HIGH-05] API System Settings coi mọi `ADMIN` của một tổ chức là Super-Admin toàn hệ thống
- **Vị trí:** `backend/src/presentation/controllers/SettingsController.ts:41-47, 558-710`, `backend/src/infrastructure/database/repositories/PostgresSettingsRepository.ts:878-1017`
- **Nguyên nhân:** `requireAdmin` chỉ kiểm tra `req.auth.role === 'ADMIN'`, nhưng `/settings/system/users`, `/status`, `/emergency-reset` (trả về token reset mật khẩu trực tiếp trong JSON), và `/audit-logs` truy vấn toàn bộ user/log không giới hạn `organization_id`.
- **Tác động:** Admin của một tenant có thể liệt kê, khóa hoặc chiếm quyền tài khoản của mọi tenant khác.
- **Khắc phục:** Tách vai trò `SYSTEM_ADMIN` riêng hoặc giới hạn phạm vi `/settings/system/*` theo `req.auth.organizationId`.

#### [HIGH-06] Lỗ hổng Brute-force, Fail-open và đặt lại bí mật 2FA không cần xác thực
- **Vị trí:** `backend/src/application/use-cases/AuthUseCases.ts:121-152`, `backend/src/presentation/controllers/SettingsController.ts:162-174`
- **Nguyên nhân:**
  1. `LoginUseCase` đặt lại `failed_login_attempts = 0` trước khi kiểm tra TOTP và không tăng bộ đếm khi TOTP sai.
  2. Khối `catch` (dòng 149-151) nuốt mọi lỗi không phải `AppError`, khiến lỗi DB tạm thời làm bỏ qua 2FA (fail-open).
  3. `POST /settings/account/2fa/setup` ghi đè ngay `users.two_factor_secret` mà không kiểm tra mật khẩu hay OTP hiện tại.
- **Khắc phục:** Chỉ reset `failed_login_attempts` sau khi 2FA thành công, fail-closed khi có lỗi DB, yêu cầu xác thực mật khẩu/OTP trước khi reset 2FA đang bật.

#### [HIGH-07] Hỏng tính năng sửa Sheet cho Proposal khác `DRAFT` & lỗi alias `leadId`
- **Vị trí:** `backend/src/application/use-cases/UpdateProposalSheetUseCase.ts:42-58`, `backend/src/infrastructure/database/repositories/PostgresProposalRepository.ts:73, 234, 258, 323, 358`
- **Nguyên nhân:**
  1. `UpdateProposalSheetUseCase` cho phép sửa sheet ở trạng thái `REJECTED`, `IN_REVIEW`, `APPROVED`, `SENT_TO_CLIENT`, nhưng `PostgresProposalRepository.updateSheet` (dòng 323) hardcode `AND status = 'DRAFT'`, luôn trả về `404`.
  2. `findById` tìm theo `id = $1 OR lead_id = $1`, nhưng các use case ghi lại truyền tham số `proposalId` gốc (có thể là `leadId`) thay vì `existing.id` xuống `update`/`updateSheet`/`delete` (`WHERE id = $1`).
- **Khắc phục:** Đồng bộ điều kiện trạng thái SQL với use case và luôn truyền `existing.id` cho các thao tác ghi.

---

### 2.3. Medium (7 lỗi)

#### [MED-01] Thiếu Rate Limiting trên toàn bộ nhóm API Xác thực (`/auth/*`)
- **Vị trí:** `backend/src/presentation/routes/authRoutes.ts:5-18`, `backend/src/index.ts`
- **Nguyên nhân:** Chỉ portal có `limitPortalRequests`; `/auth/login`, `/register`, `/forgot-password`, `/reset-password`, `/refresh`, `/google/exchange` không giới hạn tần suất.
- **Khắc phục:** Thêm `express-rate-limit` theo IP + email cho toàn bộ `/api/v1/auth/*`.

#### [MED-02] Lộ thông tin & mời user xuyên tenant trong `createProjectInvitation`
- **Vị trí:** `backend/src/infrastructure/database/repositories/PostgresSettingsRepository.ts:582-595`
- **Nguyên nhân:** Truy vấn `WHERE lower(email) = lower($1)` thiếu điều kiện `organization_id = $2`, cho phép dò `full_name` và mời user từ tổ chức khác.
- **Khắc phục:** Bắt buộc `organization_id = $2` cho cả nhánh tìm theo email.

#### [MED-03] Chưa kiểm tra nguồn gốc `redirectTo` trong Google OAuth URL Builder
- **Vị trí:** `backend/src/presentation/controllers/AuthController.ts:191-202`
- **Nguyên nhân:** `req.query.redirectTo` được ghép thẳng vào URL chuyển hướng Supabase mà không so sánh origin với `env.frontendUrl`.
- **Khắc phục:** Kiểm tra `new URL(redirectTo).origin === new URL(env.frontendUrl).origin`.

#### [MED-04] Phân trang sai lệch ở `GET /api/v1/leads`
- **Vị trí:** `backend/src/presentation/controllers/LeadIntakeController.ts:244-320`
- **Nguyên nhân:** SQL áp dụng `LIMIT`/`OFFSET` trên toàn bộ leads của tổ chức trước, sau đó controller mới lọc trong bộ nhớ theo `project_memberships`, khiến trang có thể rỗng dù user còn lead ở trang sau.
- **Khắc phục:** Đẩy bộ lọc `project_memberships` / `created_by` / `assigned_to` vào mệnh đề `WHERE` trong `PostgresLeadRepository.list`.

#### [MED-05] Thiếu kiểm tra UUID, `NaN`, kiểu chuỗi và `req.body` gây lỗi HTTP 500
- **Vị trí:**
  - Thiếu validate UUID (lỗi PG `22P02`): `LeadIntakeController.ts:143-147` (`qualify`), `GenerateProposalFromLeadUseCase.ts:24-35`, `PortalUseCases.ts:224-226`, `SettingsController.ts:239` + `PostgresSettingsRepository.ts:357` (`markNotificationsRead` mảng `ids`).
  - Lỗi `NaN` / số âm: `SettingsController.ts:633-634, 697-698` (`LIMIT NaN`), `SettingsController.ts:313-324, 379-380, 419, 577-580, 606-608` (trọng số BANT âm vẫn vượt qua kiểm tra tổng = 100), `RateCardUseCases.ts:346, 354` (`0 / 0 = NaN` khi `monthlyRateOverride = 0`).
  - Lỗi `TypeError`/`URIError`: `ProposalController.ts:76, 154, 270` (destructure `req.body` không guard), `ProposalController.ts:302, 342, 361` (`decodeURIComponent` không `try/catch`), `ProposalController.ts:480` (`selectedText.replace`), `UpdateProposalUseCase.ts:34-39`, `GenerateProposalFromLeadUseCase.ts:98` (`throw new Error` thay vì `ForbiddenError`).
- **Khắc phục:** Validate UUID bằng `requiredUuid`/`optionalUuid`, dùng `Number.isFinite` và kiểm tra biên không âm, bọc `decodeURIComponent` và kiểm tra kiểu `req.body`.

#### [MED-06] Kiểm tra PBAC thất bại mở (Fail-open) trong `MeetingController.verifyWriteAccess`
- **Vị trí:** `backend/src/presentation/controllers/MeetingController.ts:76-79`
- **Nguyên nhân:** Khối `catch` chỉ ném lại `ForbiddenError`; mọi lỗi DB khác bị nuốt và cho phép thao tác ghi tiếp tục.
- **Khắc phục:** Ném lại toàn bộ lỗi bất thường để đảm bảo fail-closed.

#### [MED-07] `ProposalController.aiAssist` không kiểm tra tồn tại và quyền sở hữu Proposal
- **Vị trí:** `backend/src/presentation/controllers/ProposalController.ts:416-502`
- **Nguyên nhân:** Endpoint không truy vấn proposal theo `id` và `organizationId`, cho phép truyền ID bất kỳ để kích hoạt gọi LLM.
- **Khắc phục:** Validate UUID và gọi `getByIdUseCase.execute(proposalId, organizationId)` trước khi gọi LLM.

---

### 2.4. Low (5 lỗi)

#### [LOW-01] Tắt xác minh chứng chỉ TLS PostgreSQL (`rejectUnauthorized: false`) & chạy `UPDATE` trên pool connect
- **Vị trí:** `backend/src/infrastructure/database/connection.ts:4-23`
- **Khắc phục:** Cấu hình CA hợp lệ cho production TLS và xóa hook `dbPool.on('connect')`.

#### [LOW-02] Không dọn `setTimeout` và nguy cơ unhandled rejection trong `FastAPILMGateway`
- **Vị trí:** `backend/src/infrastructure/ai/FastAPILMGateway.ts:76-89`
- **Khắc phục:** Dọn timer trong `finally` và gắn `.catch(() => {})` cho `generatePromise` khi timeout thắng `Promise.race`.

#### [LOW-03] `devLogin` chỉ bị chặn khi `NODE_ENV === 'production'` chính xác
- **Vị trí:** `backend/src/presentation/controllers/AuthController.ts:92-112`
- **Nguyên nhân:** Môi trường `staging` hoặc thiếu `NODE_ENV` sẽ mở đăng nhập không mật khẩu (mặc định `ntbinh1@gmail.com`).
- **Khắc phục:** Chỉ bật khi `NODE_ENV === 'development'` hoặc cờ opt-in tường minh.

#### [LOW-04] Hardcode `growthPercentage: 12.5` trong Admin Analytics
- **Vị trí:** `backend/src/infrastructure/database/repositories/PostgresDashboardRepository.ts:500-504`
- **Khắc phục:** Tính toán tăng trưởng thực tế từ dữ liệu kỳ trước trong CSDL.

#### [LOW-05] Thiếu validate `source` và giới hạn độ dài RFP trong `LeadIntakeController.analyze` (`persist: true`)
- **Vị trí:** `backend/src/presentation/controllers/LeadIntakeController.ts:183, 203-208`
- **Khắc phục:** Chuẩn hóa qua `parseLeadSource` và áp dụng `MAX_RFP_CHARACTERS`.

---

## 3. Chi tiết Lỗi — Frontend (`frontend/src`)

### 3.1. High (6 lỗi)

#### [HIGH-08] Hỏng xuất Excel/PDF Admin (Sai cơ chế Auth & bỏ qua `API_BASE_URL`)
- **Vị trí:** `frontend/src/services/dashboardService.ts:30-52` (gọi từ `AdminAnalytics.tsx:103, 126`)
- **Nguyên nhân:** Ứng dụng dùng httpOnly cookie (`credentials: 'include'`), nhưng hàm export lại đọc `localStorage.getItem('presaleee_access_token')` (luôn `null`) và gọi `fetch` với URL tương đối không có `API_BASE_URL` hay `credentials: 'include'`.
- **Tác động:** Xuất báo cáo Admin thất bại (401 hoặc sai host ở môi trường production).
- **Khắc phục:** Chuyển sang dùng `apiDownload` từ `apiClient.ts`.

#### [HIGH-09] Liên kết Client Portal tạo từ `RolePipelines` thiếu `proposalId`
- **Vị trí:** `frontend/src/components/RolePipelines.tsx:353` vs `frontend/src/components/ClientPortalPage.tsx:70-76`
- **Nguyên nhân:** `RolePipelines` tạo URL `#client-portal?token=...&session=...` trong khi `ClientPortalPage` yêu cầu query `proposalId` và `token`.
- **Tác động:** Mọi link portal gửi từ màn hình `RolePipelines` đều báo lỗi "Yêu cầu liên kết truy cập".
- **Khắc phục:** Đổi thành `proposalId=${session.proposalId}&token=${session.accessToken}` giống `PortalDesk.tsx:283`.

#### [HIGH-10] Lệch Endpoint & Trạng thái Meeting giữa Frontend và Backend
- **Vị trí:** `frontend/src/components/DiscoveryMeetingsTab.tsx:268-270, 692-702`, `frontend/src/services/meetingService.ts:83-94`
- **Nguyên nhân:**
  1. `handleToggleActionItem` gửi `PUT /api/v1/meetings/:id` với `{ actionItems }`, nhưng backend map `PUT /:meetingId` sang `saveTranscript` (yêu cầu `{ transcript }`).
  2. Nút "Reopen For Notes" gửi `{ status: 'REOPENED' }`, trong khi backend chỉ chấp nhận `'OPEN' | 'LOCKED' | 'INSPECTED'`.
  3. `deleteMeeting` gọi `DELETE /api/v1/meetings/:id` không tồn tại ở backend.
- **Tác động:** Tick hoàn thành action item thất bại âm thầm, mở lại cuộc họp luôn lỗi 400, xóa cuộc họp luôn lỗi 404.
- **Khắc phục:** Đồng bộ endpoint/payload và đổi `'REOPENED'` thành `'OPEN'`.

#### [HIGH-11] `AIWorkspace` xóa `presaleee_active_lead_id` khi mount, làm hỏng điều hướng sâu từ Intake/Leads
- **Vị trí:** `frontend/src/components/AIWorkspace.tsx:118-141` (gọi từ `RfpIntake.tsx:349`, `LeadsDirectory.tsx:426`)
- **Nguyên nhân:** `useEffect` gọi `loadProjects()` không truyền tham số và không đọc lại `localStorage.getItem('presaleee_active_lead_id')`, dẫn tới nhánh `else` xóa ngay key này.
- **Khắc phục:** Fallback `const savedLeadId = preferredLeadId ?? localStorage.getItem('presaleee_active_lead_id') ?? undefined;`.

#### [HIGH-12] Đột biến trực tiếp (In-place Mutation) React State trong `ProposalStudioTab`
- **Vị trí:** `frontend/src/components/ProposalStudioTab.tsx:352-362, 394, 473, 523`
- **Nguyên nhân:** Gán trực tiếp `currentSheet.sheetData = data` lên object bên trong state `proposal` trước khi gọi API lưu.
- **Tác động:** Nếu API lưu thất bại (lỗi mạng/403), state cục bộ đã bị hỏng và lệch với server.
- **Khắc phục:** Cập nhật state theo kiểu immutable chỉ sau khi `updateProposalSheet` thành công (hoặc rollback khi lỗi).

#### [HIGH-13] Hỏng kiểm tra phân quyền `canManage` trong `PortalDesk`
- **Vị trí:** `frontend/src/components/PortalDesk.tsx:47`
- **Nguyên nhân:** `const canManage = user?.role === 'ADMIN' || user?.role === 'PRESALE_LEAD' || Boolean(selected);` — do mọi chỗ dùng `canManage` đều nằm trong nhánh `selected` khác `null`, biểu thức luôn đánh giá là `true`.
- **Tác động:** `VIEWER` vẫn thấy toàn bộ nút Thu hồi phiên, Thêm/Xóa tài liệu.
- **Khắc phục:** Xóa `|| Boolean(selected)`.

---

### 3.2. Medium (9 lỗi)

#### [MED-08] `apiFetchBlob` và `apiDownload` không thực hiện 401 Silent Token Refresh
- **Vị trí:** `frontend/src/services/apiClient.ts:147-233`
- **Khắc phục:** Bổ sung retry qua `trySilentRefresh()` khi nhận 401 tương tự hàm `send()`.

#### [MED-09] Race Condition trong các Hook Polling và Data Loaders
- **Vị trí:** `useAdminAnalytics.ts:16-40`, `useDashboard.ts:17-44`, `useMemberDirectory.ts:29-54`, `DiscoveryMeetingsTab.tsx:114-165`, `ProposalStudioTab.tsx:127-159`, `ProjectSettingsPanel.tsx:116-150`
- **Nguyên nhân:** Thiếu `AbortController` hoặc cờ `cancelled`; ngoài ra `ProposalStudioTab.tsx:134` đưa object `activeProject` vào dependency của `useEffect` gây reload toàn bộ sheet và mất dữ liệu đang soạn.
- **Khắc phục:** Dùng `AbortController`/sequence counter và chỉ phụ thuộc vào `leadId` (primitive) trong `ProposalStudioTab`.

#### [MED-10] Hỏng ô nhập danh sách phân tách dấu phẩy và ô nhập số trong `RfpIntake`
- **Vị trí:** `frontend/src/components/RfpIntake.tsx:267, 271, 289, 293, 297`
- **Nguyên nhân:** `csv()` cắt và bỏ phần tử rỗng trên mỗi phím bấm khiến người dùng không thể gõ dấu `,` để nhập nhiều mục; `timelineWeeks`/`budgetUsd` ép `Number(e.target.value)` gây lưu `NaN`.
- **Khắc phục:** Giữ raw text khi đang nhập và parse khi `onBlur`/submit; dùng `type="number"` và kiểm tra `Number.isFinite`.

#### [MED-11] Luồng "Tạo Khách hàng mới" trong `ClientsDirectory` không thể truy cập từ UI
- **Vị trí:** `frontend/src/components/ClientsDirectory.tsx:90, 165, 173, 181, 277-285`
- **Nguyên nhân:** Có đầy đủ state/form `mode === 'create'` nhưng không có nút nào gọi `setMode('create')`.

#### [MED-12] Kẹt thử lại Passcode & rò rỉ Blob URL trong `ClientPortalPage`
- **Vị trí:** `frontend/src/components/ClientPortalPage.tsx:110-121, 149-151, 281-288`
- **Nguyên nhân:** Nhập lại cùng chuỗi passcode sau lỗi mạng không đổi state nên `useEffect` không chạy lại; `URL.createObjectURL(blob)` không kiểm tra unmount nên có thể không bao giờ được `revokeObjectURL`.

#### [MED-13] Nuốt lỗi và hiển thị phản hồi giả trong `ProposalStudioTab`
- **Vị trí:** `frontend/src/components/ProposalStudioTab.tsx:257-272, 439-455`
- **Nguyên nhân:** `handleConfirmReject` luôn đóng modal và báo thành công dù `handleUpdateStatus` thất bại; `handleSendChat` tạo nội dung AI giả khi gặp lỗi 401/500/offline.

#### [MED-14] Không kiểm tra giao thức URL tài liệu ngoài trên Client Portal
- **Vị trí:** `frontend/src/components/ClientPortalPage.tsx:566, 571`, `frontend/src/components/PortalDesk.tsx:662`
- **Khắc phục:** Chỉ cho phép `http:`/`https:` và thêm `rel="noopener noreferrer"`.

#### [MED-15] Thiếu Route/UI Guard theo vai trò ở Frontend
- **Vị trí:** `frontend/src/App.tsx:155, 301, 317`, `frontend/src/components/ProposalsStudio.tsx:349-517`
- **Nguyên nhân:** Non-admin vẫn mở trực tiếp được `#analytics`, `#members`, `#clients`; `VIEWER` vẫn thấy các nút ghi trong `ProposalsStudio`.

#### [MED-16] `ToastContext` không được memoize và không dọn `setTimeout` khi unmount
- **Vị trí:** `frontend/src/components/common/Toast.tsx:31-47`
- **Khắc phục:** Bọc `useMemo` cho context value và lưu/xóa timer khi unmount.

---

### 3.3. Low (7 lỗi + 55 cảnh báo lint)

- **[LOW-06] Hardcode email cá nhân (`ntbinh1@gmail.com`) & `http://localhost:5000`:** `SignIn.tsx:42, 100`, `authService.ts:32`, `useAuth.tsx:86`.
- **[LOW-07] Gọi trùng `/auth/refresh` 2 lần khi phiên hết hạn:** `useAuth.tsx:49-58` vs `apiClient.ts:81-99`.
- **[LOW-08] Token reset password bị cũ khi hash thay đổi trên `ResetPassword`:** `ResetPassword.tsx:16`.
- **[LOW-09] Fallback cứng `12.5%` và lỗi dấu kép `+-10%` ở `AdminAnalytics`:** `AdminAnalytics.tsx:331`.
- **[LOW-10] Route chết `#rate-cards` & component `RateCardsDirectory` không dùng:** `App.tsx:69, 239-259`.
- **[LOW-11] Tab mặc định rỗng trong `ProjectSettingsPanel` khi `perms.members === 'NO'`:** `ProjectSettingsPanel.tsx:82, 399`.
- **[LOW-12] Thiếu guard mảng `attendees`, không bắt lỗi clipboard, thiếu `Number.isFinite` và timer chưa dọn:** `MeetingsWorkspace.tsx:279`, `PortalDesk.tsx:276, 284`, `SettingsCenter.tsx:854, 1338`, `KnowledgeVault.tsx:148, 167, 185`, `ProposalStudioTab.tsx:310`.
- **Lint (`oxlint`):** 55 cảnh báo (chủ yếu `set-state-in-effect` và `exhaustive-deps`) khiến React Compiler bỏ qua tối ưu hóa một số component.

---

## 4. Chi tiết Lỗi — AI Service (`ai/`) & Tích hợp Backend

### 4.1. Critical (3 lỗi)

#### [CRIT-07] Các Endpoint AI không có xác thực & lắng nghe trên `0.0.0.0` (Lạm dụng Quota / DoS)
- **Vị trí:** `ai/server.py:166-184, 291`, `backend/src/infrastructure/ai/FastAPILMGateway.ts:46-55`
- **Nguyên nhân:** `/api/v1/generate` và `/api/v1/embed` không kiểm tra API key hay internal secret, đồng thời bind `0.0.0.0`.
- **Tác động:** Bất kỳ máy nào trong mạng đều có thể gọi trực tiếp Gemini bằng `GEMINI_API_KEY` của server hoặc kích hoạt suy luận GPU cục bộ gây cạn tiền/DoS.
- **Khắc phục:** Bắt buộc header `X-Internal-API-Key` xác thực bằng `hmac.compare_digest` và mặc định bind `127.0.0.1` nếu chạy cùng host.

#### [CRIT-08] Lệch Schema `task_mode=2` (`MEETING_ASSISTANT`) làm hỏng phân tích cuộc họp
- **Vị trí:** `ai/server.py:206-217`, `backend/src/infrastructure/ai/FastAPILMGateway.ts:493-525`, `backend/src/application/use-cases/MeetingUseCases.ts:61-98`
- **Nguyên nhân:** `AnalyzeMeetingUseCase` yêu cầu JSON camelCase (`summary`, `technicalSummary`, `decisions`, `actionItems`, `openQuestions`, `gapAnalysis`) và ném `409 Conflict` nếu thiếu `summary`/`technicalSummary`. Tuy nhiên `ai/server.py` và `heuristicMeetingAssistant` vẫn dùng schema snake_case cũ (`clean_notes`, `key_discussion_points`, `action_items`, `gap_analysis`).
- **Tác động:** Xung đột chỉ dẫn prompt hệ thống vs prompt người dùng; mọi fallback heuristic đều chắc chắn lỗi `409 Conflict`.
- **Khắc phục:** Đồng bộ `system_prompts[2]` trong `ai/server.py` và `heuristicMeetingAssistant` sang schema camelCase của `AnalyzeMeetingUseCase`.

#### [CRIT-09] Nạp mô hình Lazy không an toàn luồng (Thread-unsafe) & Suy luận PyTorch đồng thời không giới hạn
- **Vị trí:** `ai/server.py:57-99, 184, 252-273`
- **Nguyên nhân:** `generate_endpoint` là hàm `def` đồng bộ chạy trên thread pool 40 luồng của FastAPI nhưng không có `threading.Lock` hay `Semaphore`. Hai request cold-start đồng thời có thể nạp 2 bản sao model 4B vào VRAM (OOM ngay lập tức) hoặc bỏ qua model cục bộ; nhiều luồng gọi `local_model.generate(...)` song song trên cùng instance PyTorch gây race condition và nhân bội KV-cache VRAM.
- **Khắc phục:** Dùng `threading.Lock` bảo vệ `get_local_llm()` và `threading.Semaphore(1)` giới hạn suy luận GPU cục bộ.

---

### 4.2. High (5 lỗi)

#### [HIGH-14] Cấu hình CORS không an toàn (`allow_origins=["*"]` + `allow_credentials=True`)
- **Vị trí:** `ai/server.py:34-40`
- **Khắc phục:** Chỉ cho phép origin của backend qua biến môi trường và tắt `allow_credentials` nếu không cần cookie.

#### [HIGH-15] Thiếu thư viện `google-genai` (và `psycopg2`) trong `ai/requirements.txt`
- **Vị trí:** `ai/server.py:29-30`, `ai/requirements.txt:1-11`
- **Tác động:** Cài đặt mới từ `requirements.txt` sẽ crash ngay khi khởi động `ai/server.py` với `ModuleNotFoundError`.
- **Khắc phục:** Bổ sung `google-genai` và `psycopg2-binary` (có pin version) vào `ai/requirements.txt`.

#### [HIGH-16] Bật `trust_remote_code=True` không cần thiết và không pin `revision`
- **Vị trí:** `ai/server.py:83, 91` (và các script đánh giá trong `ai/scripts/`)
- **Nguyên nhân:** `Qwen1.5` (`Qwen2ForCausalLM`) đã được hỗ trợ gốc trong `transformers>=4.48.0`.
- **Khắc phục:** Bỏ `trust_remote_code=True` hoặc pin commit SHA `revision` cụ thể.

#### [HIGH-17] Thiếu kiểm tra đầu vào, giới hạn kích thước và timeout trên AI Endpoints
- **Vị trí:** `ai/server.py:141-152, 166-181`
- **Nguyên nhân:** `EmbedRequest.texts` và `GenerateRequest` (`prompt`, `max_tokens`, `temperature`, `task_mode`) không có giới hạn min/max; `embed_endpoint` gọi Gemini tuần tự không timeout và truy cập `res.embeddings[0]` không kiểm tra rỗng.
- **Khắc phục:** Thêm Pydantic `Field(ge=..., le=..., max_length=...)`, giới hạn batch size và đặt timeout cho `embed_content`.

#### [HIGH-18] Tăng rủi ro Prompt Injection do nối thẳng System Prompt vào User Prompt
- **Vị trí:** `ai/server.py:117`, `backend/src/infrastructure/ai/FastAPILMGateway.ts:82`
- **Nguyên nhân:** Ghép `f"{system_prompt}\n\n{prompt}"` vào `contents` thay vì truyền qua `GenerateContentConfig(system_instruction=system_prompt)`; các mode 1, 2, 3, 5, 6 thiếu chỉ dẫn chống injection.
- **Khắc phục:** Dùng trường `system_instruction` chính thức của Gemini SDK và bọc dữ liệu người dùng bằng delimiter rõ ràng.

---

### 4.3. Medium (5 lỗi)

- **[MED-17] Rò rỉ thông báo lỗi gốc từ Gemini SDK ra HTTP response:** `ai/server.py:138, 181` (nguy cơ lộ URL chứa API key hoặc chi tiết nội bộ).
- **[MED-18] Lỗi giá trị falsy `0` ghi đè `temperature=0.0`:** `ai/server.py:266-268, 281-282` (`req.temperature or 0.2` biến `0.0` thành `0.2`, không thể chạy greedy decoding).
- **[MED-19] Lệch timeout & gọi trùng Gemini lên đến 150 giây:** `ai/server.py:120-136` (2×45s = 90s) vs `FastAPILMGateway.ts:46-101` (timeout 60s rồi gọi lại chính 2 model Gemini đó thêm tối đa 90s).
- **[MED-20] `clean_markdown_fences` chạy cho cả mode văn bản/markdown (3, 5, 6):** `ai/server.py:103-111, 273, 285` làm hỏng code block ở cuối markdown và không xử lý ```` ```JSON ```` viết hoa.
- **[MED-21] Fallback heuristic trả về JSON thô cho `AskKnowledgeUseCase`:** `AskKnowledgeUseCase.ts:49-61`, `FastAPILMGateway.ts:108-136`.

---

### 4.4. Low (3 lỗi)

- **[LOW-13] Lệch biến môi trường `PORT` vs `AI_PORT`:** `ai/.env:1` đặt `PORT=8000` nhưng `ai/server.py:289` đọc `AI_PORT`.
- **[LOW-14] Rủi ro `UnicodeEncodeError` với emoji trên Windows console & thông báo `None` khi Gemini trả rỗng:** `ai/server.py:131-138, 275`.
- **[LOW-15] Vệ sinh vận hành:** `ai/scripts/seed_knowledge_base.py:150-157` chạy `TRUNCATE ... CASCADE` với `autocommit=True` không hỏi xác nhận hay kiểm tra môi trường.

---

## 5. Lộ trình Khắc phục Đề xuất (Remediation Roadmap)

1. **Ưu tiên P0 — Chặn phát hành (Làm ngay trước khi deploy/merge):**
   - Sửa toàn bộ 5 lỗ hổng Multi-Tenancy & Leo thang đặc quyền ở Backend (`[CRIT-01]` đến `[CRIT-05]`).
   - Sửa 24 lỗi TypeScript để `npm run build` ở Backend xanh (`[CRIT-06]`).
   - Bổ sung xác thực nội bộ, khóa luồng PyTorch, và đồng bộ schema `task_mode=2` ở AI Service (`[CRIT-07]` đến `[CRIT-09]`).
2. **Ưu tiên P1 — Sprint hiện tại:**
   - Khắc phục 7 lỗi High ở Backend (`[HIGH-01]`–`[HIGH-07]`), 6 lỗi High ở Frontend (`[HIGH-08]`–`[HIGH-13]`), và 5 lỗi High ở AI Service (`[HIGH-14]`–`[HIGH-18]`).
3. **Ưu tiên P2 — Ổn định & Trải nghiệm:**
   - Thêm rate limiting cho `/auth/*`, đẩy phân trang leads xuống SQL, xử lý triệt để UUID/`NaN`, bổ sung `AbortController` và 401 refresh cho download blob ở Frontend.
4. **Ưu tiên P3 — Dọn dẹp kỹ thuật:**
   - Loại bỏ email/URL dev hardcoded, xóa code chết `#rate-cards`, xử lý 55 cảnh báo `oxlint`, và đồng bộ `PORT`/`AI_PORT`.

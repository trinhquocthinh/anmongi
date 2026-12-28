# anmongi

SPA bếp nhà của famizi (`anmongi.famizi.vn`): React 19, Vite, TypeScript.

- `yarn install`: cần biến môi trường `FAMIZI_PACKAGES_TOKEN` (quyền `read:packages`) để tải `@trinhquocthinh/contracts`. Không ghi token vào file.
- `yarn dev`: chạy ở cổng 5175 với dữ liệu giả, bấm đăng nhập trên trang chào để vào bếp; không cần backend. Khởi động lại server để đặt lại dữ liệu.
- `yarn dev:backend`: dùng backend thật, chuyển tiếp `/api/v1/kitchen` về cổng 3001 và `/api` về cổng 3000.
- `ANMONGI_DEV_NEW_KITCHEN=1 yarn dev`: bắt đầu bếp giả chưa có hồ sơ để xem onboarding.
- `yarn verify`: chạy đủ các bước kiểm mà CI chạy.

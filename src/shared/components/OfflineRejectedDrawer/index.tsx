import { RejectedOperation } from "./RejectedOperation";
import { useRejectedReview } from "./useRejectedReview";
import styles from "./OfflineRejectedDrawer.module.css";

export function OfflineRejectedDrawer() {
  const { rejected, loading, busyId, message, dishes, blocked, perform } =
    useRejectedReview();
  return (
    <section className={styles.page} aria-label="Cần xác nhận lại">
      <h2 className={styles.title}>Cần xác nhận lại ({rejected.length})</h2>
      {blocked ? (
        <p role="status">
          {!navigator.onLine
            ? "Đang mất mạng. Các thao tác vẫn được giữ trên máy; bạn có thể xác nhận lại khi có mạng."
            : "Hộ gia đình đang trong thời gian chờ xóa nên tạm khóa ghi dữ liệu mới."}
        </p>
      ) : null}
      {message ? <p role="alert">{message}</p> : null}
      {busyId ? <p role="status">Đang gửi…</p> : null}
      {loading ? (
        <p role="status">Đang tải thao tác trên máy…</p>
      ) : rejected.length === 0 ? (
        <p>Mọi thao tác trên máy đã đồng bộ xong với Bếp nhà.</p>
      ) : (
        <ul className={styles.list}>
          {rejected.map((record) => {
            const id =
              "plannedDishId" in record.command.payload
                ? record.command.payload.plannedDishId
                : null;
            return (
              <RejectedOperation
                key={record.command.clientCommandId}
                record={record}
                currentDish={
                  dishes === null
                    ? undefined
                    : (dishes.find((dish) => dish.id === id) ?? null)
                }
                blocked={blocked}
                busy={busyId === record.command.clientCommandId}
                onRetry={() => {
                  void perform(record, true);
                }}
                onDiscard={() => {
                  void perform(record, false);
                }}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

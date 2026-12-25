import styles from "../AppShell.module.css";

export function RouteErrorBoundary() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <main className={styles.errorPage}>
      <h1>Đã xảy ra lỗi</h1>
      <p>Không thể hiển thị màn hình này. Bạn vui lòng thử lại sau nhé.</p>
      <button
        type="button"
        className={styles.actionButton}
        onClick={handleRetry}
      >
        Thử lại
      </button>
    </main>
  );
}

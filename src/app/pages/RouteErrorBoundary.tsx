import { useRef, useState } from "react";
import { useOnReconnect } from "../../shared/hooks/useOnReconnect";
import styles from "../AppShell.module.css";

export function RouteErrorBoundary({ inShell = false }: { inShell?: boolean }) {
  const [caughtOffline] = useState(() => !navigator.onLine);
  const reloaded = useRef(false);
  const reloadOnce = () => {
    if (reloaded.current) return;
    reloaded.current = true;
    window.location.reload();
  };
  useOnReconnect(() => {
    if (caughtOffline) reloadOnce();
  });
  const handleRetry = () => {
    if (!navigator.onLine) return;
    if (caughtOffline) reloadOnce();
    else window.location.reload();
  };
  const Container = inShell ? "section" : "main";
  const Heading = inShell ? "h2" : "h1";

  return (
    <Container className={styles.errorPage}>
      <Heading>
        {caughtOffline ? "Bạn đang mất kết nối" : "Đã xảy ra lỗi"}
      </Heading>
      <p>
        {caughtOffline
          ? "Màn hình này chưa tải được. Khi có mạng lại, màn hình sẽ tự mở."
          : "Không thể hiển thị màn hình này. Bạn vui lòng thử lại sau nhé."}
      </p>
      <button
        type="button"
        className={styles.actionButton}
        onClick={handleRetry}
      >
        Thử lại
      </button>
    </Container>
  );
}

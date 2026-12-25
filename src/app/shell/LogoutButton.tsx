import { useState } from "react";
import { ApiError } from "../../shared/api/ApiError";
import { getErrorMessage } from "../../shared/utils/errors/getErrorMessage";
import { appHttpClient } from "../apiClient";
import styles from "./LogoutButton.module.css";

interface LogoutButtonProps {
  label: string;
  className?: string | undefined;
  onRedirect?: ((url: string) => void) | undefined;
}

function redirectToRoot(url: string): void {
  window.location.replace(url);
}

export function LogoutButton({
  label,
  className,
  onRedirect = redirectToRoot,
}: LogoutButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClick = async () => {
    if (isPending) {
      return;
    }
    setIsPending(true);
    setErrorMessage(null);
    try {
      await appHttpClient({
        path: "/api/v1/sessions/current",
        method: "DELETE",
        schema: null,
      });
      // Điều hướng toàn trang để xóa sạch bộ nhớ đệm phiên trong RAM.
      onRedirect("/");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onRedirect("/");
        return;
      }
      setErrorMessage(getErrorMessage(error));
      setIsPending(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        disabled={isPending}
        className={className ? `${styles.button} ${className}` : styles.button}
        onClick={() => {
          void handleClick();
        }}
      >
        {label}
      </button>
      {errorMessage ? (
        <p role="alert" className={styles.error}>
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

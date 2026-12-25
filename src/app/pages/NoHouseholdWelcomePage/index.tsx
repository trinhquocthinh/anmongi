import { LogoutButton } from "../../shell/LogoutButton";
import styles from "./NoHouseholdWelcomePage.module.css";

interface NoHouseholdWelcomePageProps {
  householdUrl: string;
}

export function NoHouseholdWelcomePage({
  householdUrl,
}: NoHouseholdWelcomePageProps) {
  return (
    <section className={styles.card}>
      <p className={styles.body}>
        Tài khoản của bạn chưa tham gia nhà nào trên anmongi. Bạn có thể tạo nhà
        mới để bắt đầu dùng chung bếp với gia đình.
      </p>
      <p className={styles.hint}>
        Nếu người nhà đã tạo bếp sẵn, hãy mở đường dẫn lời mời mà người nhà gửi
        (dạng accounts.famizi.vn/i/...).
      </p>
      <div className={styles.actions}>
        <a href={householdUrl} className={styles.primaryLink}>
          Tạo nhà mới
        </a>
        <LogoutButton label="Đăng xuất" />
      </div>
    </section>
  );
}

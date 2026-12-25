import { Link } from "react-router";
import styles from "../AppShell.module.css";

export function NotFoundPage() {
  return (
    <section className={styles.stateBox}>
      <p>Không tìm thấy trang này.</p>
      <Link to="/today" className={styles.actionLink}>
        Về trang Hôm nay
      </Link>
    </section>
  );
}

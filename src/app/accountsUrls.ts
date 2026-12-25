const PRODUCTION_HOST = "anmongi.famizi.vn";
const PRODUCTION_ACCOUNTS_ORIGIN = "https://accounts.famizi.vn";
const SIT_ACCOUNTS_ORIGIN = "https://accounts-sit.toniboy.io.vn";

export interface AccountsUrls {
  readonly origin: string;
  readonly household: string;
  readonly logout: string;
}

export function getAccountsUrls(
  hostname: string = window.location.hostname,
): AccountsUrls {
  // Danh sách đóng theo hostname, không ghép chuỗi từ host hiện tại.
  const origin =
    hostname === PRODUCTION_HOST
      ? PRODUCTION_ACCOUNTS_ORIGIN
      : SIT_ACCOUNTS_ORIGIN;

  return {
    origin,
    household: `${origin}/household`,
    logout: `${origin}/logout`,
  };
}

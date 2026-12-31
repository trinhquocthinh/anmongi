export class NetworkError extends Error {
  /** Thao tác đáng lẽ xếp hàng ngoại tuyến nhưng không lưu được. */
  notSaved = false;

  constructor(
    message = "Không thể kết nối tới máy chủ.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "NetworkError";
  }
}

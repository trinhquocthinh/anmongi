export class NetworkError extends Error {
  constructor(
    message = "Không thể kết nối tới máy chủ.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "NetworkError";
  }
}

/** Thao tác KHÔNG được lưu trên máy; thông điệp phải tới được người dùng. */
export class NotSavedLocallyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotSavedLocallyError";
  }
}

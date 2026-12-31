function byteToHex(byte: number): string {
  return byte.toString(16).padStart(2, "0");
}

let lastTimestamp = 0;
let sequence = 0;

/**
 * Sinh UUIDv7 theo RFC 9562 bằng Date.now() (48-bit ms) và crypto.getRandomValues().
 * Mã tạo trong cùng mili-giây tăng dần (bộ đếm ở `rand_a`, RFC 9562 §6.2):
 * hàng đợi ngoại tuyến xếp lệnh theo mã để giữ đúng thứ tự thao tác.
 */
export function createUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  const now = Date.now();
  // Đồng hồ lùi hơn 1 giây (người dùng chỉnh giờ) thì theo đồng hồ mới.
  if (now <= lastTimestamp && lastTimestamp - now <= 1000) sequence += 1;
  else {
    lastTimestamp = now;
    // Bắt đầu ở nửa dưới của 12 bit để còn chỗ tăng.
    sequence = ((bytes[6]! & 0x07) << 8) | bytes[7]!;
  }
  if (sequence > 0xfff) {
    lastTimestamp += 1;
    sequence = 0;
  }

  const timestamp = BigInt(lastTimestamp);
  bytes[0] = Number((timestamp >> 40n) & 0xffn);
  bytes[1] = Number((timestamp >> 32n) & 0xffn);
  bytes[2] = Number((timestamp >> 24n) & 0xffn);
  bytes[3] = Number((timestamp >> 16n) & 0xffn);
  bytes[4] = Number((timestamp >> 8n) & 0xffn);
  bytes[5] = Number(timestamp & 0xffn);

  bytes[6] = 0x70 | (sequence >> 8);
  bytes[7] = sequence & 0xff;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = Array.from(bytes, byteToHex).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

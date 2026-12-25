#!/usr/bin/env bash
# Chạy image với ràng buộc như trên SIT rồi kiểm bằng HTTP. Dùng: scripts/check-image.sh <image>
set -euo pipefail

IMAGE="${1:?Thiếu tên image}"
TMP="$(mktemp -d)"
CID=""

cleanup() {
  status=$?
  if [[ -n "$CID" ]]; then
    [[ "$status" -eq 0 ]] || docker logs "$CID" 2>&1 | tail -n 40
    docker rm -f "$CID" >/dev/null
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT

check() {
  local label="$1"
  shift
  if "$@"; then echo "OK   $label"; else echo "FAIL $label"; exit 1; fi
}

# Chỉ mã thoát 1 của grep nghĩa là "không chứa"; mã 2 là lỗi đọc file.
lacks() {
  local rc=0
  grep -qF -- "$1" "$2" || rc=$?
  [[ "$rc" -eq 1 ]]
}

# get <path>: ghi header vào $TMP/head, body vào $TMP/body, đòi HTTP 200
get() {
  local code
  code="$(curl -sS --max-time 5 -D "$TMP/head.raw" -o "$TMP/body" -w '%{http_code}' "$BASE$1")" || return 1
  tr -d '\r' <"$TMP/head.raw" >"$TMP/head" || return 1
  [[ "$code" == 200 ]]
}

check "chạy bằng uid 10001" test "$(docker image inspect --format '{{.Config.User}}' "$IMAGE")" = "10001:10001"

CID="$(docker run -d --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 64m --user 10001:10001 -p 127.0.0.1::8080 "$IMAGE")"
BASE="http://$(docker port "$CID" 8080/tcp | head -n 1)"

for _ in $(seq 1 30); do
  curl -fs --max-time 2 -o /dev/null "$BASE/" 2>/dev/null && break
  sleep 1
done

for path in / /robots.txt '/shopping-list?prefillText=PROBE_991'; do
  check "$path trả 200" get "$path"
  check "$path có noindex" grep -qix 'x-robots-tag: noindex, nofollow' "$TMP/head"
  check "$path có nosniff" grep -qix 'x-content-type-options: nosniff' "$TMP/head"
  check "$path có no-referrer" grep -qix 'referrer-policy: no-referrer' "$TMP/head"
  check "$path có no-store" grep -qix 'cache-control: no-store' "$TMP/head"
  check "$path không phản chiếu query" lacks PROBE_991 "$TMP/body"
  cp "$TMP/body" "$TMP/body$(tr -c 'a-z\n' _ <<<"${path%%\?*}")"
done

check "trang chào đúng tên" grep -qF '<title>anmongi của famizi</title>' "$TMP/body_"
check "trang chào đúng canonical" grep -qF 'rel="canonical" href="https://famizi.vn/san-pham/an-uong"' "$TMP/body_"
for method in google managed; do
  check "trang chào có nút đăng nhập $method" \
    grep -qF "href=\"/api/auth/start?method=$method&amp;returnTo=%2Ftoday\"" "$TMP/body_"
done
check "trang chào không còn nút mở màn chọn" lacks '/api/auth/start?returnTo=' "$TMP/body_"
# Ảnh và script mà trang chào dùng phải tải được, kể cả ảnh do welcome.js đổi.
check "/welcome-assets/welcome.js trả 200" get /welcome-assets/welcome.js
# Tên file không đổi theo nội dung, để trình duyệt giữ lâu thì người dùng cũ chạy script cũ.
check "welcome.js phải hỏi lại máy chủ" grep -qix 'cache-control: no-cache' "$TMP/head"
for header in 'x-robots-tag: noindex, nofollow' 'x-content-type-options: nosniff' 'referrer-policy: no-referrer'; do
  check "welcome.js có $header" grep -qix "$header" "$TMP/head"
done
grep -ohE '/welcome-assets/[A-Za-z0-9._-]+' "$TMP/body_" "$TMP/body" | sort -u >"$TMP/assets"
check "trang chào có dùng ảnh" grep -q '\.webp$' "$TMP/assets"
while read -r path; do
  check "$path trả 200" get "$path"
  if [[ "$path" == *.webp ]]; then
    check "$path được giữ 7 ngày" grep -qix 'cache-control: public, max-age=604800' "$TMP/head"
  fi
done <"$TMP/assets"
# Kênh nội bộ chỉ có ở backend; web tĩnh không được trả trang chào thay cho 404 (TC-138).
for method in GET POST; do
  for path in /internal/ /internal/procurement/availability/x /internal/procurement/capture-commands; do
    check "$method $path trả 404" test "$(curl -sS --max-time 5 -X "$method" -o /dev/null -w '%{http_code}' "$BASE$path")" = 404
  done
done
check "robots.txt cho phép đọc" grep -qx 'Allow: /' "$TMP/body_robots_txt"
check "probe của SIT chạy được" docker exec "$CID" wget -q -O /dev/null http://127.0.0.1:8080/

docker logs "$CID" >"$TMP/log" 2>&1
check "log có ghi đường dẫn" grep -qF 'GET /shopping-list ' "$TMP/log"
check "log không chứa query" lacks PROBE_991 "$TMP/log"

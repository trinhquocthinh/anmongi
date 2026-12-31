#!/usr/bin/env bash
# Chạy image với ràng buộc như trên SIT rồi kiểm bằng HTTP. Dùng: scripts/check-image.sh <image>
set -euo pipefail

IMAGE="${1:?Thiếu tên image}"
TMP="$(mktemp -d)"
CID=""
SESSION_TOKEN="sess_probe_772"
SESSION_COOKIE="__Host-famizi_session=$SESSION_TOKEN"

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

lacks_i() {
  local rc=0
  grep -qiF -- "$1" "$2" || rc=$?
  [[ "$rc" -eq 1 ]]
}

# req <status> <path> [cookie]: ghi header vào $TMP/head, body vào $TMP/body
req() {
  local expected="$1" path="$2" cookie="${3:-}" code
  if [[ -n "$cookie" ]]; then
    code="$(curl -sS --max-time 5 -H "Cookie: $cookie" -D "$TMP/head.raw" -o "$TMP/body" -w '%{http_code}' "$BASE$path")" || return 1
  else
    code="$(curl -sS --max-time 5 -D "$TMP/head.raw" -o "$TMP/body" -w '%{http_code}' "$BASE$path")" || return 1
  fi
  tr -d '\r' <"$TMP/head.raw" >"$TMP/head" || return 1
  [[ "$code" == "$expected" ]]
}

get() {
  req 200 "$1" "${2:-}"
}

check_sec_headers() {
  local label="$1"
  check "$label có noindex" grep -qix 'x-robots-tag: noindex, nofollow' "$TMP/head"
  check "$label có nosniff" grep -qix 'x-content-type-options: nosniff' "$TMP/head"
  check "$label có no-referrer" grep -qix 'referrer-policy: no-referrer' "$TMP/head"
}

check_csp() {
  local label="$1" style_hash="${2:-}"
  check "$label có header CSP" grep -qi '^content-security-policy:' "$TMP/head"
  grep -i '^content-security-policy:' "$TMP/head" >"$TMP/csp"
  check "$label CSP có frame-ancestors 'none'" grep -qF "frame-ancestors 'none'" "$TMP/csp"
  check "$label CSP không có unsafe-inline" lacks_i 'unsafe-inline' "$TMP/csp"
  check "$label CSP không có unsafe-eval" lacks_i 'unsafe-eval' "$TMP/csp"
  if [[ -n "$style_hash" ]]; then
    check "$label CSP khớp sha256 <style>" grep -qF "'sha256-$style_hash'" "$TMP/csp"
  fi
}

check "chạy bằng uid 10001" test "$(docker image inspect --format '{{.Config.User}}' "$IMAGE")" = "10001:10001"

docker history --no-trunc "$IMAGE" >"$TMP/history"
check "history không lộ FAMIZI_PACKAGES_TOKEN=" lacks 'FAMIZI_PACKAGES_TOKEN=' "$TMP/history"

CID="$(docker run -d --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 64m --user 10001:10001 -p 127.0.0.1::8080 "$IMAGE")"
BASE="http://$(docker port "$CID" 8080/tcp | head -n 1)"

for _ in $(seq 1 30); do
  curl -fs --max-time 2 -o /dev/null "$BASE/" 2>/dev/null && break
  sleep 1
done

check "image không chứa node_modules" test -z "$(docker exec "$CID" sh -c 'find / -xdev -name node_modules 2>/dev/null || true')"
check "image không chứa .yarnrc.yml" test -z "$(docker exec "$CID" sh -c 'find / -xdev -name .yarnrc.yml 2>/dev/null || true')"

for path in / /robots.txt '/shopping-list?prefillText=PROBE_991'; do
  check "$path trả 200" get "$path"
  check_sec_headers "$path"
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

# Tự tính hash <style> nội tuyến để bắt trường hợp sửa CSS mà quên cập nhật CSP.
style_hash="$(perl -0777 -ne 'print $1 if m{<style>(.*?)</style>}s' "$TMP/body_" | openssl dgst -sha256 -binary | openssl base64)"
check "tính được sha256 <style> trang chào" test -n "$style_hash"
check "/ (không cookie) trả 200" get /
check_csp "trang chào" "$style_hash"

# Rẽ nhánh theo cookie trên mọi đường dẫn kể cả gọi trực tiếp /index.html và /welcome.html.
for path in / /today /index.html /welcome.html; do
  check "$path không cookie ra trang chào" get "$path"
  check "$path không cookie là trang chào" grep -qF '<title>anmongi của famizi</title>' "$TMP/body"
  check "$path có cookie trả 200" get "$path" "$SESSION_COOKIE"
  check "$path có cookie ra SPA" grep -qF '<div id="root"></div>' "$TMP/body"
  check "$path có cookie có no-store" grep -qix 'cache-control: no-store' "$TMP/head"
  if [[ "$path" == "/" ]]; then
    cp "$TMP/body" "$TMP/spa_index"
    check_csp "SPA"
  fi
done

for bad_cookie in 'x__Host-famizi_session=1' '__Host-famizi_session_old=1' '__Host-famizi_session='; do
  check "cookie sai ($bad_cookie) trả 200" get / "$bad_cookie"
  check "cookie sai ($bad_cookie) ra trang chào" grep -qF '<title>anmongi của famizi</title>' "$TMP/body"
done

check "cookie đứng sau cookie khác trả 200" get / "theme=warm; $SESSION_COOKIE"
check "cookie đứng sau cookie khác ra SPA" grep -qF '<div id="root"></div>' "$TMP/body"

check "SPA với query trả 200" get '/shopping-list?prefillText=PROBE_991' "$SESSION_COOKIE"
check "SPA với query không phản chiếu query" lacks PROBE_991 "$TMP/body"

# Mọi chunk/style trong index.html phải tải được với immutable và đủ header bảo mật.
grep -ohE '/assets/[A-Za-z0-9._-]+' "$TMP/spa_index" | sort -u >"$TMP/spa_assets"
check "index.html có tham chiếu /assets/*" test -s "$TMP/spa_assets"
while IFS= read -r path; do
  check "$path trả 200" get "$path"
  check "$path được cache immutable" grep -qix 'cache-control: public, max-age=31536000, immutable' "$TMP/head"
  check_sec_headers "$path"
done <"$TMP/spa_assets"

# Thư mục ảnh thiếu location trong nginx sẽ nhận 200 kèm HTML, nên phải kiểm cả content-type.
docker exec "$CID" find /usr/share/nginx/html -name '*.webp' >"$TMP/images_raw"
sed 's|^/usr/share/nginx/html||' "$TMP/images_raw" | sort | awk -F/ '!seen[$2]++' >"$TMP/images"
for dir in dish-images ingredient-icons nav-icons welcome-assets; do
  check "image có ảnh trong /$dir/" grep -q "^/$dir/" "$TMP/images"
done
while IFS= read -r path; do
  check "$path trả 200" get "$path"
  check "$path là ảnh webp" grep -qix 'content-type: image/webp' "$TMP/head"
  check "$path được giữ 7 ngày" grep -qix 'cache-control: public, max-age=604800' "$TMP/head"
  check_sec_headers "$path"
done <"$TMP/images"

for missing in /assets/khong-co.js /welcome-assets/khong-co.webp /ingredient-icons/khong-co.webp /dish-images/khong-co.webp; do
  check "$missing trả 404" req 404 "$missing"
  check "$missing 404 có no-store" grep -qix 'cache-control: no-store' "$TMP/head"
done

check "/manifest.webmanifest trả 200 không cần cookie" get /manifest.webmanifest
check "/manifest.webmanifest đúng content-type" grep -qiE '^content-type: application/manifest\+json([[:space:]]*;.*)?$' "$TMP/head"
check "/manifest.webmanifest có no-store" grep -qix 'cache-control: no-store' "$TMP/head"

# Ảnh và script mà trang chào dùng phải tải được, kể cả ảnh do welcome.js đổi.
check "/welcome-assets/welcome.js trả 200" get /welcome-assets/welcome.js
# Tên file không đổi theo nội dung, để trình duyệt giữ lâu thì người dùng cũ chạy script cũ.
check "welcome.js phải hỏi lại máy chủ" grep -qix 'cache-control: no-cache' "$TMP/head"
check_sec_headers "welcome.js"
grep -ohE '/welcome-assets/[A-Za-z0-9._-]+' "$TMP/body_" "$TMP/body" | sort -u >"$TMP/assets"
check "trang chào có dùng ảnh" grep -q '\.webp$' "$TMP/assets"
while IFS= read -r path; do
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

# Không có đường xuất lịch: thiếu luật .ics thì nginx trả 200 kèm HTML (TC-139).
for path in /x.ics /today.ics/ /today%2eics /calendar/today.ICS '/today.ics?a=1'; do
  for cookie in "" "$SESSION_COOKIE"; do
    check "$path (cookie: ${cookie:+có}) trả 404" req 404 "$path" "$cookie"
    check_sec_headers "$path 404"
  done
done
check "robots.txt cho phép đọc" grep -qx 'Allow: /' "$TMP/body_robots_txt"
check "probe của SIT chạy được" docker exec "$CID" wget -q -O /dev/null http://127.0.0.1:8080/

# Request quá cỡ sinh dòng lỗi kèm nguyên query, nên phải kiểm cả error log.
head -c 1100000 /dev/zero >"$TMP/big"
curl -sS --max-time 5 -o /dev/null -H 'Expect:' --data-binary @"$TMP/big" "$BASE/shopping-list?prefillText=PROBE_991" || true

docker logs "$CID" >"$TMP/log" 2>&1
check "log có ghi đường dẫn" grep -qF 'GET /shopping-list ' "$TMP/log"
check "request quá cỡ đã bị chặn 413" grep -qE 'POST /shopping-list .* 413 ' "$TMP/log"
check "log không chứa query" lacks PROBE_991 "$TMP/log"
check "log không chứa giá trị cookie" lacks "$SESSION_TOKEN" "$TMP/log"

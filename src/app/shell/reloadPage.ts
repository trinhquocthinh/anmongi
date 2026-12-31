// Tách riêng để test mock được mà không sửa window.location.
export function reloadPage(): void {
  window.location.reload();
}

import { ApiError } from "../src/shared/api/ApiError";
import { NetworkError } from "../src/shared/api/NetworkError";

export function makeShoppingApiError(
  options: ConstructorParameters<typeof ApiError>[0],
) {
  return new ApiError(options);
}
export function makeShoppingNetworkError(message: string) {
  return new NetworkError(message);
}

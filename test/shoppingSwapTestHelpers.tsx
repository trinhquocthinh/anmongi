import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import type { PlannedDishesApi } from "../src/features/planned-dishes/application/plannedDishesPort";
import { PLANNED_DISHES_QUERY_KEY } from "../src/features/planned-dishes/application/plannedDishesPort";
import { useShoppingSwap } from "../src/features/shopping-list/presentation/pages/ShoppingListPage/useShoppingSwap";
import { ShoppingSwapSheet } from "../src/features/shopping-list/presentation/pages/ShoppingListPage/ShoppingSwapSheet";
import {
  makePlannedDish,
  makeQueue,
  makeSwapCandidates,
} from "./plannedDishesTestHelpers";

export function renderShoppingSwap(
  getSwapCandidates = vi.fn<PlannedDishesApi["getSwapCandidates"]>(async () =>
    makeSwapCandidates(),
  ),
) {
  const dish = makePlannedDish();
  const queue = makeQueue({ items: [dish] });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(PLANNED_DISHES_QUERY_KEY, queue);
  const api = {
    getQueue: vi.fn(async () => queue),
    getSwapCandidates,
  } as unknown as PlannedDishesApi;
  let current: ReturnType<typeof useShoppingSwap>;
  function Harness() {
    current = useShoppingSwap(api);
    return (
      <>
        <button onClick={() => current.swap.openSwap(dish)}>Mở đổi món</button>
        {current.notice && <p role="status">{current.notice}</p>}
        <ShoppingSwapSheet swap={current.swap} disabled={false} />
      </>
    );
  }
  const view = render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <Harness />
      </QueryClientProvider>
    </StrictMode>,
  );
  return {
    ...view,
    client,
    api,
    dish,
    get current() {
      return current;
    },
  };
}

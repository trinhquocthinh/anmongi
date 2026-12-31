import { MarketSwapSheet } from "../../../../planned-dishes/presentation/components/MarketSwapSheet";
import type { useMarketSwap } from "../../../../planned-dishes/application/useMarketSwap";
export function ShoppingSwapSheet({
  swap,
  disabled,
}: {
  swap: ReturnType<typeof useMarketSwap>;
  disabled: boolean;
}) {
  return (
    <MarketSwapSheet
      {...swap}
      onSelectMarketGroup={swap.setMarketGroup}
      onToggleDisliked={swap.setIncludeDisliked}
      onSelectDish={swap.selectDish}
      onConfirmSwap={() => {
        if (!disabled) void swap.confirmSwap();
      }}
      onRetrySwap={() => {
        if (!disabled) void swap.retrySwap();
      }}
      onRetryLoad={swap.retryLoad}
      onClose={swap.closeSwap}
      isSwapping={swap.isSwapping || disabled}
    />
  );
}

import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import { getErrorMessage } from "../../../../../shared/utils/errors/getErrorMessage";
import { useKitchenOnboarding } from "../../../application/useKitchenOnboarding";
import { resolveReturnPath } from "../../../domain/onboardingDraft";
import { createKitchenProfileApi } from "../../../infrastructure/kitchenProfileApi";
import { FavoriteDishesSection } from "../../components/FavoriteDishesSection";
import { MembersSection } from "../../components/MembersSection";
import { StickySaveBar } from "../../components/StickySaveBar";
import { TasteAndServingsSection } from "../../components/TasteAndServingsSection";
import styles from "../../components/onboarding.module.css";

export interface OnboardingPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function OnboardingSkeleton() {
  return (
    <div
      role="status"
      className={styles.skeletonList}
      aria-busy="true"
      aria-label="Đang tải hồ sơ bếp"
    >
      <div className={styles.skeletonBlock} />
      <div className={styles.skeletonBlock} />
      <div className={styles.skeletonBlock} />
    </div>
  );
}

function OnboardingLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className={styles.errorState}>
      <p role="alert" className={styles.alertMessage}>
        {getErrorMessage(error)}
      </p>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onRetry}
      >
        Thử lại
      </button>
    </div>
  );
}

function OnboardingBento({
  onboarding,
  isDisabled,
}: {
  onboarding: ReturnType<typeof useKitchenOnboarding>;
  isDisabled: boolean;
}) {
  const { draft, saveError } = onboarding;
  if (!draft) return null;
  return (
    <div className={styles.bentoGrid}>
      <div className={styles.tasteArea}>
        <TasteAndServingsSection
          region={draft.region}
          defaultServings={draft.defaultServings}
          isDisabled={isDisabled}
          servingsError={
            saveError?.target === "servings" ? saveError.message : null
          }
          onSelectRegion={onboarding.setRegion}
          onChangeServings={onboarding.changeServings}
        />
      </div>
      <div className={styles.membersArea}>
        <MembersSection onboarding={onboarding} isDisabled={isDisabled} />
      </div>
      <div className={styles.favoritesArea}>
        <FavoriteDishesSection
          dishes={onboarding.dishes}
          favoriteDishIds={draft.favoriteDishIds}
          isDisabled={isDisabled}
          favoritesError={
            saveError?.target === "favorites" ? saveError.message : null
          }
          onToggleFavorite={onboarding.toggleFavoriteDish}
        />
      </div>
    </div>
  );
}

function OnboardingContent({
  onboarding,
  isReadOnly,
  isSettingsEdit,
  onSave,
  onSkipWithDefaults,
}: {
  onboarding: ReturnType<typeof useKitchenOnboarding>;
  isReadOnly: boolean;
  isSettingsEdit: boolean;
  onSave: () => void;
  onSkipWithDefaults: () => void;
}) {
  const { draft, saveError } = onboarding;
  const pageRef = useRef<HTMLDivElement>(null);

  // Nút Lưu dính đáy nên câu lỗi ở mục phía trên có thể nằm ngoài màn hình
  useEffect(() => {
    if (!saveError) return;
    pageRef.current
      ?.querySelector('[role="alert"]')
      ?.scrollIntoView?.({ block: "center" });
  }, [saveError]);

  if (!draft) return null;
  const isDisabled = isReadOnly || onboarding.isSaving;

  return (
    <div ref={pageRef} className={styles.page}>
      <OnboardingBento onboarding={onboarding} isDisabled={isDisabled} />
      {!isReadOnly ? (
        <StickySaveBar
          hasTabBar={isSettingsEdit}
          isSettingsEdit={isSettingsEdit}
          isSaving={onboarding.isSaving}
          submitError={
            saveError?.target === "submit" ? saveError.message : null
          }
          onSave={onSave}
          onSkipWithDefaults={onSkipWithDefaults}
        />
      ) : null}
    </div>
  );
}

export function OnboardingPage({ request, isReadOnly }: OnboardingPageProps) {
  const api = useMemo(() => createKitchenProfileApi(request), [request]);
  const onboarding = useKitchenOnboarding(api);
  const location = useLocation();
  const navigate = useNavigate();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  if (onboarding.loadError) {
    return (
      <OnboardingLoadError
        error={onboarding.loadError}
        onRetry={onboarding.retryLoad}
      />
    );
  }
  if (onboarding.isLoading || !onboarding.draft) {
    return <OnboardingSkeleton />;
  }

  const isSettingsEdit = location.pathname.startsWith("/settings");
  const navigateAfterSave = () => {
    const target = isSettingsEdit
      ? "/settings"
      : resolveReturnPath(location.state);
    void navigate(target, { replace: true });
  };

  return (
    <OnboardingContent
      onboarding={onboarding}
      isReadOnly={isReadOnly}
      isSettingsEdit={isSettingsEdit}
      onSave={() => {
        void onboarding.save().then((ok) => {
          if (ok && isMountedRef.current) navigateAfterSave();
        });
      }}
      onSkipWithDefaults={() => {
        void onboarding.skipWithDefaults().then((ok) => {
          if (ok && isMountedRef.current) navigateAfterSave();
        });
      }}
    />
  );
}

import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import { getErrorMessage } from "../../../../../shared/utils/errors/getErrorMessage";
import { useKitchenOnboarding } from "../../../application/useKitchenOnboarding";
import { resolveReturnPath } from "../../../domain/onboardingDraft";
import { ALLERGY_DISCLAIMER_TEXT } from "../../../../../shared/constants/allergyDisclaimer";
import { createKitchenProfileApi } from "../../../infrastructure/kitchenProfileApi";
import { FavoriteDishesSection } from "../../components/FavoriteDishesSection";
import { MemberPreferencePicker } from "../../components/MemberPreferencePicker";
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

function MembersSection({
  onboarding,
  isDisabled,
}: {
  onboarding: ReturnType<typeof useKitchenOnboarding>;
  isDisabled: boolean;
}) {
  const { draft, saveError } = onboarding;
  if (!draft || draft.members.length === 0) {
    return null;
  }
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Sở thích thành viên</h2>
      <p className={styles.disclaimer}>{ALLERGY_DISCLAIMER_TEXT}</p>
      <div className={styles.memberList}>
        {draft.members.map((member) => (
          <MemberPreferencePicker
            key={member.memberId}
            member={member}
            ingredients={onboarding.ingredients}
            isDisabled={isDisabled}
            showDisclaimer={false}
            error={
              saveError?.target === "member" &&
              saveError.memberId === member.memberId
                ? {
                    message: saveError.message,
                    canReload: saveError.canReload,
                  }
                : null
            }
            onTogglePrepTag={onboarding.togglePrepTag}
            onToggleCookMethod={onboarding.toggleCookMethod}
            onToggleLikedIngredient={onboarding.toggleLikedIngredient}
            onToggleDislikedIngredient={onboarding.toggleDislikedIngredient}
            onReload={onboarding.reloadAll}
          />
        ))}
      </div>
    </section>
  );
}

function StickySaveBar({
  hasTabBar,
  isSaving,
  submitError,
  onSave,
}: {
  hasTabBar: boolean;
  isSaving: boolean;
  submitError: string | null;
  onSave: () => void;
}) {
  return (
    <div
      className={
        hasTabBar
          ? `${styles.stickyBar} ${styles.stickyBarAboveTabBar}`
          : styles.stickyBar
      }
    >
      {submitError ? (
        <p role="alert" className={styles.alertMessage}>
          {submitError}
        </p>
      ) : null}
      <button
        type="button"
        className={styles.primaryButton}
        disabled={isSaving}
        aria-busy={isSaving}
        onClick={onSave}
      >
        {isSaving ? "Đang lưu…" : "Lưu & Xem gợi ý món"}
      </button>
    </div>
  );
}

function OnboardingContent({
  onboarding,
  isReadOnly,
  hasTabBar,
  onSave,
}: {
  onboarding: ReturnType<typeof useKitchenOnboarding>;
  isReadOnly: boolean;
  hasTabBar: boolean;
  onSave: () => void;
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
      <MembersSection onboarding={onboarding} isDisabled={isDisabled} />
      <FavoriteDishesSection
        dishes={onboarding.dishes}
        favoriteDishIds={draft.favoriteDishIds}
        isDisabled={isDisabled}
        favoritesError={
          saveError?.target === "favorites" ? saveError.message : null
        }
        onToggleFavorite={onboarding.toggleFavoriteDish}
      />
      {!isReadOnly ? (
        <StickySaveBar
          hasTabBar={hasTabBar}
          isSaving={onboarding.isSaving}
          submitError={
            saveError?.target === "submit" ? saveError.message : null
          }
          onSave={onSave}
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

  return (
    <OnboardingContent
      onboarding={onboarding}
      isReadOnly={isReadOnly}
      hasTabBar={location.pathname.startsWith("/settings")}
      onSave={() => {
        void onboarding.save().then((ok) => {
          if (ok && isMountedRef.current) {
            void navigate(resolveReturnPath(location.state), { replace: true });
          }
        });
      }}
    />
  );
}

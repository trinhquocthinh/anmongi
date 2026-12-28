import { useMemo, useState } from "react";
import { ALLERGY_DISCLAIMER_TEXT } from "../../../../shared/constants/allergyDisclaimer";
import type { useKitchenOnboarding } from "../../application/useKitchenOnboarding";
import { MemberPreferencePicker } from "./MemberPreferencePicker";
import styles from "./onboarding.module.css";

interface MembersSectionProps {
  onboarding: ReturnType<typeof useKitchenOnboarding>;
  isDisabled: boolean;
}

function MemberTabs({
  members,
  activeMemberId,
  onSelect,
}: {
  members: ReadonlyArray<{ memberId: string; displayName: string }>;
  activeMemberId: string;
  onSelect: (memberId: string) => void;
}) {
  return (
    <div
      className={styles.memberTabs}
      role="tablist"
      aria-label="Chọn thành viên"
    >
      {members.map((member) => {
        const isActive = member.memberId === activeMemberId;
        return (
          <button
            key={member.memberId}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={
              isActive
                ? `${styles.memberTab} ${styles.memberTabActive}`
                : styles.memberTab
            }
            onClick={() => onSelect(member.memberId)}
          >
            {member.displayName}
          </button>
        );
      })}
    </div>
  );
}

export function MembersSection({
  onboarding,
  isDisabled,
}: MembersSectionProps) {
  const { draft, saveError } = onboarding;
  const [selectedId, setSelectedId] = useState<string>("");

  const activeMember = useMemo(() => {
    const members = draft?.members ?? [];
    if (saveError?.target === "member") {
      const errMember = members.find((m) => m.memberId === saveError.memberId);
      if (errMember) return errMember;
    }
    return members.find((m) => m.memberId === selectedId) ?? members[0] ?? null;
  }, [draft?.members, saveError, selectedId]);

  if (!draft || !activeMember) {
    return null;
  }

  return (
    <section className={styles.section}>
      <div className={styles.card}>
        <div className={styles.cardHeaderRow}>
          <h2 className={styles.sectionTitle}>Sở thích thành viên</h2>
          <MemberTabs
            members={draft.members}
            activeMemberId={activeMember.memberId}
            onSelect={setSelectedId}
          />
        </div>
        <p className={styles.disclaimer}>{ALLERGY_DISCLAIMER_TEXT}</p>
        <MemberPreferencePicker
          key={activeMember.memberId}
          member={activeMember}
          ingredients={onboarding.ingredients}
          isDisabled={isDisabled}
          showDisclaimer={false}
          embedded
          error={
            saveError?.target === "member" &&
            saveError.memberId === activeMember.memberId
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
      </div>
    </section>
  );
}

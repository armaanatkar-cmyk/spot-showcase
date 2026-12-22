import { BrandColor, SpotProject } from '../../types';
import { syncProjectChatsWithBrandProfile } from '../../lib/brandContext';
import { BrandProfileReviewCard } from '../brand/BrandProfileReviewCard';

type BrandContextEditorProps = {
  project: SpotProject;
  updateProject: (updater: (project: SpotProject) => SpotProject) => void;
};

/** Editable brand profile (notes live separately in OnboardingShell). */
export function BrandContextEditor({ project, updateProject }: BrandContextEditorProps) {
  const profile = project.brandProfile;

  if (!profile) {
    return (
      <div className="rounded-2xl border border-dashed border-bg-300 bg-white/60 px-5 py-8 text-center text-sm text-text-300">
        Finish brand setup first — then you can edit your profile here.
      </div>
    );
  }

  return (
    <BrandProfileReviewCard
      profile={profile}
      inlineEdit
      variant="panel"
      onUpdateColors={(colors: BrandColor[]) => {
        updateProject((p) =>
          p.brandProfile
            ? syncProjectChatsWithBrandProfile({
                ...p,
                brandProfile: { ...p.brandProfile, colors },
              })
            : p,
        );
      }}
      onUpdateField={(field, value) => {
        updateProject((p) =>
          p.brandProfile
            ? syncProjectChatsWithBrandProfile({
                ...p,
                brandProfile: { ...p.brandProfile, [field]: value },
              })
            : p,
        );
      }}
    />
  );
}

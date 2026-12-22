import { ClarificationPayload } from '../../types';
import { BrandClarificationCard } from '../brand/BrandClarificationCard';
type ProductionClarificationCardProps = {
  payload: ClarificationPayload;
  onAnswer: (answer: string, otherText?: string) => void | Promise<void>;
};

export function ProductionClarificationCard({ payload, onAnswer }: ProductionClarificationCardProps) {
  return (
    <div className="spot-fade-in">
      <div className="mb-2 px-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Quick check-in for this video
        </p>
      </div>
      <BrandClarificationCard question={payload.question} onAnswer={onAnswer} />
    </div>
  );
}

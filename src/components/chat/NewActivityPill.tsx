import { ChevronDown } from 'lucide-react';

type NewActivityPillProps = {
  count: number;
  onClick: () => void;
};

export function NewActivityPill({ count, onClick }: NewActivityPillProps) {
  if (count <= 0) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="spot-fade-in flex items-center gap-2 rounded-full border border-accent/25 bg-gradient-to-r from-white via-[#fff8f2] to-[#ffefe4] px-4 py-2 text-sm font-medium text-accent shadow-[0_12px_32px_rgba(217,119,87,0.18)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(217,119,87,0.22)]"
    >
      <ChevronDown className="h-4 w-4" />
      {count === 1 ? 'New update below' : `${count} new updates below`}
    </button>
  );
}

import { ChevronDown } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { cn } from '../../lib/utils';
import { Badge } from './badge';
import { Card, CardContent, CardDescription, CardTitle } from './card';

export function ExpandableSection({
  title,
  description,
  defaultOpen = true,
  badge,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  badge?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 p-5 text-left transition hover:bg-white/70"
      >
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">{title}</CardTitle>
            {badge ? <Badge>{badge}</Badge> : null}
          </div>
          {description ? <CardDescription className="mt-1">{description}</CardDescription> : null}
        </div>
        <ChevronDown className={cn('h-4 w-4 text-text-300 transition-transform duration-300', isOpen && 'rotate-180')} />
      </button>
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-300 ease-out',
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="overflow-hidden">
          <CardContent className="pt-0">{children}</CardContent>
        </div>
      </div>
    </Card>
  );
}

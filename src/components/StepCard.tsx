import { ReactNode } from 'react';
import { StepId, StepStatus } from '../types';

type StepCardProps = {
  stepId: StepId;
  title: string;
  status: StepStatus;
  summary: string;
  error?: string;
  isOpen: boolean;
  onToggle: () => void;
  onRetry?: () => void;
  children: ReactNode;
};

export function StepCard({
  title,
  status,
  summary,
  error,
  isOpen,
  onToggle,
  onRetry,
  children,
}: StepCardProps) {
  return (
    <section className={`step-card step-card--${status}`}>
      <button className="step-card__header" onClick={onToggle} type="button">
        <div>
          <div className="step-card__eyebrow">{summary}</div>
          <h2>{title}</h2>
        </div>
        <div className="step-card__meta">
          <span className={`status-pill status-pill--${status}`}>{labelFor(status)}</span>
          <span className={`chevron ${isOpen ? 'chevron--open' : ''}`}>⌄</span>
        </div>
      </button>

      {isOpen ? (
        <div className="step-card__body">
          {status === 'error' && error ? (
            <div className="error-banner">
              <p>{error}</p>
              {onRetry ? (
                <button className="secondary-button" onClick={onRetry} type="button">
                  Re-run failed step
                </button>
              ) : null}
            </div>
          ) : null}
          {children}
        </div>
      ) : null}
    </section>
  );
}

function labelFor(status: StepStatus) {
  if (status === 'running') {
    return 'Running';
  }

  if (status === 'success') {
    return 'Ready';
  }

  if (status === 'error') {
    return 'Failed';
  }

  return 'Waiting';
}

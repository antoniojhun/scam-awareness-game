import { useEffect, useRef, type ReactNode } from 'react';
import { reveal } from './reveal';

interface StepHeadingProps {
  readonly children: ReactNode;
  /** A change moves focus back to the heading. */
  readonly focusKey?: number;
}

/** The page heading of a screen or step. It takes focus when it appears. */
export default function StepHeading({ children, focusKey = 0 }: StepHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => reveal(ref.current), [focusKey]);
  return (
    <h1 ref={ref} tabIndex={-1} className="screen-title">
      {children}
    </h1>
  );
}

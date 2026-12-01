export interface TooltipProps {
  content: string;
  children: React.ReactNode;
}

export function Tooltip({ content, children }: TooltipProps) {
  return (
    <span title={content} className="inline-flex items-center">
      {children}
    </span>
  );
}

import { cn } from '@/lib/utils';

export function HocusBadgeLogo({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const widthClass =
    size === 'sm' ? 'w-44' : size === 'lg' ? 'w-80 max-w-full' : 'w-64 max-w-full';

  return (
    <div className={cn('inline-block bg-[#222222]', widthClass, className)}>
      <img
        src="/brand/hocus-badge.png"
        alt="Hocus — Form Filler W.E. · AutoApply Pro"
        className="block h-auto w-full select-none object-contain"
      />
    </div>
  );
}

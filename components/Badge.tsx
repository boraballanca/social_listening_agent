// A small colored label. Colors are passed as Tailwind classes, e.g. "bg-[#E4F3EA] text-[#17663E]".
interface BadgeProps {
  className: string;
  children: React.ReactNode;
}

export default function Badge({ className, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-[5px] text-xs font-medium leading-none ${className}`}
    >
      {children}
    </span>
  );
}

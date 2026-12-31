import { categoryMeta } from "@/lib/opportunities/category-ui";
import { cn } from "@/lib/utils";

export function CategoryChip({
  category,
  withIcon = false,
  className,
}: {
  category?: string | null;
  withIcon?: boolean;
  className?: string;
}) {
  const meta = categoryMeta(category);
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase",
        meta.chip,
        className,
      )}
    >
      {withIcon ? <Icon className="size-3" aria-hidden /> : null}
      {meta.label}
    </span>
  );
}

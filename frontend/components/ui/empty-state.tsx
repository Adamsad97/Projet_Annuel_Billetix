import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/** État vide illustré : pictogramme dans un halo, titre, explication et action facultative. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center px-6 py-14 text-center ${className}`.trim()}>
      <span
        aria-hidden="true"
        className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-hairline-1 text-3xl ring-1 ring-inset ring-hairline-3"
      >
        <span className="absolute inset-0 -z-10 rounded-2xl bg-brand/20 blur-xl" />
        {icon}
      </span>
      <p className="mt-5 text-base font-semibold text-ink-1">{title}</p>
      {description ? <p className="mt-1.5 max-w-sm text-sm text-ink-5">{description}</p> : null}
      {action ? (
        <Link href={action.href} className={buttonClass("primary", "mt-6 rounded-full px-5 py-2.5 text-sm")}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

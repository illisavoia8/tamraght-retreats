import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-fuchsia">{label}</span>
      <input
        className={cn(
          "min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-sm text-ink outline-none focus:border-fuchsia",
          className,
        )}
        {...props}
      />
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function TextAreaField({
  label,
  hint,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-fuchsia">{label}</span>
      <textarea
        className={cn(
          "min-h-28 w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm text-ink outline-none focus:border-fuchsia",
          className,
        )}
        {...props}
      />
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function SelectField({
  label,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-fuchsia">{label}</span>
      <select
        className="min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-sm text-ink outline-none focus:border-fuchsia"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

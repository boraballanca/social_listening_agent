// One button style for the whole app, so every button looks and behaves the same.
type Variant = "primary" | "secondary" | "ghost";

const variantClasses: Record<Variant, string> = {
  primary: "border-accent bg-accent text-white hover:bg-accent-dark",
  secondary: "border-line-strong bg-surface text-ink hover:bg-subtle",
  ghost: "border-transparent bg-transparent text-ink-soft hover:bg-subtle",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export default function Button({ variant = "secondary", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-[#8A8A90] ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
}

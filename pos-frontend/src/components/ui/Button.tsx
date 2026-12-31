import React from "react";

const VARIANTS = {
  primary: "btn-accent",
  secondary: "bg-dhaba-surface-hover text-dhaba-text border border-dhaba-border hover:border-dhaba-accent/50",
  ghost: "text-dhaba-muted hover:bg-dhaba-surface-hover hover:text-dhaba-text",
  danger: "bg-dhaba-danger/15 text-dhaba-danger-text border border-dhaba-danger/40 hover:bg-dhaba-danger/30",
  success: "bg-dhaba-success/15 text-dhaba-success border border-dhaba-success/40 hover:bg-dhaba-success/25",
} as const;
const SIZES = { sm: "h-9 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-base" } as const;

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: React.ReactNode;
  /** Shows a spinner and blocks a second press. */
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "secondary", size = "md", icon, loading = false, disabled, className = "", children, type = "button", ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : icon}
      {children}
    </button>
  ),
);
Button.displayName = "Button";

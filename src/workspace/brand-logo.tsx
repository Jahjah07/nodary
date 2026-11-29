export function BrandLogo({ variant = "horizontal", decorative = false }: {
  variant?: "horizontal" | "symbol";
  decorative?: boolean;
}) {
  return <span className="brand-logo" data-variant={variant}
    role={decorative ? undefined : "img"} aria-label={decorative ? undefined : "Nodary"}
    aria-hidden={decorative || undefined} />;
}

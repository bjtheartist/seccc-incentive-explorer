/** The lit block: one lit city block beside the lakefront. Keep in step with app/icon.svg. */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" fill="#0C1B33" />
      <path
        d="M4 4h6v6H4zM12 4h6v6h-6zM4 12h6v6H4zM4 20h6v6H4zM12 20h6v6h-6z"
        fill="#4F6FA8"
      />
      <path d="M12 12h6v6h-6z" fill="#fff" />
      <path d="M20 0C20 9 21 13 23.5 18S27 27 27 32H32V0Z" fill="#3B78F6" />
    </svg>
  );
}

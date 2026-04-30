interface SkipLinkProps {
  targetId?: string;
  children?: string;
}

export function SkipLink({ targetId = "main-content", children = "Skip to main content" }: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-white dark:focus:bg-gray-900 focus:text-gray-900 dark:focus:text-white focus:px-4 focus:py-2 focus:rounded focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-yellow-400"
      data-testid="skip-link"
    >
      {children}
    </a>
  );
}

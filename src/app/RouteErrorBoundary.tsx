import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { logger } from '../shared/lib/logger';
import { de } from '../shared/i18n/de';
import { Button } from '../shared/ui';

interface RouteErrorBoundaryProps {
  /** Technical area name for the log entry; never shown to the user. */
  area: string;
}

/** Logs only technical metadata, never props or rendered content (no card texts in logs). */
function describeError(error: unknown): Record<string, unknown> {
  if (isRouteErrorResponse(error)) {
    return { kind: 'routeErrorResponse', status: error.status };
  }
  if (error instanceof Error) {
    return { kind: 'error', name: error.name, message: error.message };
  }
  return { kind: typeof error };
}

function reloadPage(): void {
  window.location.reload();
}

export function RouteErrorBoundary({ area }: RouteErrorBoundaryProps) {
  const error = useRouteError();

  useEffect(() => {
    logger.error('Route area failed to render', { area, ...describeError(error) });
  }, [area, error]);

  return (
    <section role="alert" aria-labelledby="error-title" className="flex flex-col items-start gap-3">
      <h2 id="error-title" className="text-lg font-semibold">
        {de.errors.boundaryTitle}
      </h2>
      <p>{de.errors.boundaryMessage}</p>
      <Button variant="secondary" onClick={reloadPage}>
        {de.errors.reload}
      </Button>
    </section>
  );
}

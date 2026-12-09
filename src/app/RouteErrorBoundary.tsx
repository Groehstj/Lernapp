import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { logger } from '../shared/lib/logger';
import { de } from '../shared/i18n/de';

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
    <section role="alert" aria-labelledby="error-title">
      <h1 id="error-title">{de.errors.boundaryTitle}</h1>
      <p>{de.errors.boundaryMessage}</p>
      <button type="button" onClick={reloadPage}>
        {de.errors.reload}
      </button>
    </section>
  );
}

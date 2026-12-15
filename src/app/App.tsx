import { createHashRouter, RouterProvider } from 'react-router';
import { ToastProvider } from '../shared/ui';
import { AppStartup } from './AppStartup';
import { Onboarding } from './onboarding/Onboarding';
import { ServiceWorkerUpdates } from './pwa/ServiceWorkerUpdates';
import { routes } from './routes';

// Hash routing (ADR-10): GitHub Pages cannot rewrite deep links to index.html.
const router = createHashRouter(routes);

export function App() {
  return (
    <ToastProvider>
      <AppStartup />
      <RouterProvider router={router} />
      <Onboarding />
      <ServiceWorkerUpdates />
    </ToastProvider>
  );
}

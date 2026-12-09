import { createHashRouter, RouterProvider } from 'react-router';
import { routes } from './routes';

// Hash routing (ADR-10): GitHub Pages cannot rewrite deep links to index.html.
const router = createHashRouter(routes);

export function App() {
  return <RouterProvider router={router} />;
}

import { createRoot } from 'react-dom/client';
import { ConvexProvider, ConvexReactClient } from 'convex/react';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/instrument-sans';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';
import App from './App';
import { SetupNotice } from './components/AccessScreens';

const convexUrl = import.meta.env.VITE_CONVEX_URL;

createRoot(document.getElementById('root')!).render(
  convexUrl ? (
    <ConvexProvider client={new ConvexReactClient(convexUrl)}>
      <App />
    </ConvexProvider>
  ) : (
    <SetupNotice />
  ),
);

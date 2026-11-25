import { Redirect } from 'expo-router';

/**
 * The Scanner tab button opens the full-screen camera (/scan) directly; this route
 * only exists to give the navigation bar its fifth destination. If reached (deep
 * link, state restore) it forwards to the camera.
 */
export default function ScannerTab() {
  return <Redirect href="/scan" />;
}

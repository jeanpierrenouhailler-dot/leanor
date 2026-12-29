import { defineVideoConfig } from '@nouhailler/video-studio';
import tutoriel from './scenarios/tutoriel-fr';

export default defineVideoConfig({
  name: 'Lean Visual Lab',
  app: {
    build: 'npm run build',
    command: 'DISABLE_HMR=true npm run dev',
    host: '127.0.0.1',
    port: 3000,
  },
  driver: { type: 'runtime', url: '/', targetAttribute: 'data-tour' },
  layout: 'desktop',
  capture: {
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    colorScheme: 'light',
    breathMs: 2000,
    stepTimeoutMs: 30000,
    maxDurationMs: 900000,
  },
  output: { width: 1920, height: 1080, fps: 30, crf: 18 },
  scenarios: [tutoriel],
  network: { mode: 'offline' },
  preseed: () => ({
    'lvl.locale': 'fr',
    'lvl.theme': 'light',
    'lvl.screenTour.prompts': '0',
    'lvl.guidedWorkflow.visible': '0',
    'lvl.onboarding.seen': '1',
  }),
  validation: {
    sourceDirs: ['apps/web/src', 'packages/visualizations/src'],
    targetAttribute: 'data-tour',
    extraTargets: [
      'video-open-demo',
      'video-connect-lean',
      'video-demo-progressive-file',
      'video-demo-branching-declaration',
      'video-cockpit-view',
      'video-proof-flow-tab',
      'video-proof-tree-mode',
      'video-analyse-proof',
      'video-dependency-chart',
    ],
  },
  theme: {
    brand: 'Lean Visual Lab',
    colors: { accent: '#2563eb', accentLight: '#60a5fa', accentDark: '#1d4ed8' },
    labels: {
      chapter: 'Chapitre',
      tutorial: 'Tutoriel',
      intro: 'Introduction',
      outro: 'Conclusion',
    },
  },
});

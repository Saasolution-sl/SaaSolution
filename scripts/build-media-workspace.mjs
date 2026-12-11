import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

// These modules must never be copied into public/ or the anonymous Next.js chunk graph.
// Build each existing tool separately so its authenticated route can enforce its own scope.
const entries = {
  admin: ['admin-console', 'AdminConsole'],
  portal: ['portal-app', 'PortalApp'],
  advertise: ['campaign-wizard', 'CampaignWizard'],
  partners: ['partner-form', 'PartnerForm'],
  interest: ['small-forms', 'InterestForm'],
};
await mkdir('.media-workspace', {recursive:true});
await build({entryPoints:['players/browser/player.js'], outfile:'.media-workspace/runtime.js',
  bundle:true, format:'esm', platform:'browser', minify:true, legalComments:'none'});
await Promise.all(Object.entries(entries).map(([name, [module, component]]) => build({
  stdin: {resolveDir:process.cwd(), loader:'jsx', contents:`
    import {createRoot} from 'react-dom/client';
    import {createElement} from 'react';
    import {${component}} from './components/media-network/${module}';
    export function mount(container, props) {
      const root = createRoot(container);
      root.render(createElement(${component}, props));
      return () => root.unmount();
    }
  `},
  bundle:true, format:'esm', platform:'browser', jsx:'automatic', target:'es2020',
  minify:true, legalComments:'none', define:{'process.env.NODE_ENV':'"production"', 'process.env.NEXT_PUBLIC_SITE_URL':'undefined'},
  outfile:`.media-workspace/${name}.js`,
})));


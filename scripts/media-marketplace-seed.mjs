import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {transaction,closeStorage,dataDir} from '../lib/media-network/store.ts';
import {seedMarketplaceDemo} from '../lib/media-network/marketplace-demo.ts';
const db=process.env.MEDIA_NETWORK_DATABASE_URL;
if(db) {
  const u=new URL(db);
  if(!['localhost','127.0.0.1'].includes(u.hostname) || !/test|sandbox/.test(u.pathname)) throw new Error('Use an isolated local sandbox database.');
} else if(!process.env.MEDIA_NETWORK_DATA_DIR || !/sandbox|test/i.test(dataDir())) throw new Error('Set a dedicated sandbox data directory.');
try {
  await mkdir(dataDir(),{recursive:true});
  const devices=await transaction(tx=>seedMarketplaceDemo(tx));
  if(devices.length) await writeFile(join(dataDir(),'demo-pairing.json'),JSON.stringify(devices),{mode:0o600,flag:'wx'});
  console.log('Demo inventory created:',devices.length,'new placements. Private pairing data is in the sandbox data directory.');
} finally {await closeStorage();}


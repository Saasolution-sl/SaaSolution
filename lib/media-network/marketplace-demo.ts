import {setChannelStatus,issueDeviceCredentials} from './inventory.ts';
import {base,type Tx} from './store.ts';
import {NETWORK_TENANT} from './types.ts';
import type {Tariff} from './marketplace-types.ts';

export const demoImageHash='310f02ced32cf9a41cc8fa913162808e1e94d66d3c788cb4313c46d2f530ae32';
const actor={id:'sandbox-inventory',role:'system'} as const;
const fixtures=[
  ['mall','shopping-malls','Shopping mall · atrium',400],
  ['residential','bus-stops','Residential bus stop',50],
  ['centre','bus-stops','City centre bus stop',150]
] as const;

export function seedMarketplaceDemo(tx:Tx) {
  if(process.env.MEDIA_MARKETPLACE_MODE!=='sandbox') throw new Error('Requires sandbox mode');
  if(tx.list('placements').some(p=>!p.demo)) throw new Error('Requires isolated demonstration inventory');
  const partnerId='par_demo_market',tenant=NETWORK_TENANT, city='Ceuta',country='ES',timeZone='Europe/Madrid';
  if(!tx.get('partners',partnerId)) tx.put('partners',{...base(tenant,partnerId,true),name:'[DEMO] Ceuta Media Partner',
    country,cities:[city],industry:'transport',status:'active'});
  const devices=[];
  for(const [key,channel,name,rate] of fixtures) {
    const id='plc_demo_'+key,screenId='scr_demo_'+key,locationId='loc_demo_'+key;
    if(tx.get('placements',id)) continue;
    setChannelStatus(tx,actor,channel,'pilot','Isolated demo');
    tx.put('locations',{...base(tenant,locationId,true),partnerId,name:'[DEMO] '+name,country,city,timeZone,status:'pilot',
      ownerPermission:true,regulatoryPermission:'not_required'});
    const screen=tx.put('screens',{...base(tenant,screenId,true),locationId,kind:'screen',adapter:'browser-signage-player',
      status:'pilot',name:'[DEMO] '+name,width:1920,height:1080});
    const tariff:Tariff={version:'demo-rate-1',currency:'EUR',hourlyMinor:rate,capacitySeconds:180,
      dynamic:true,floorMinor:25,ceilingMinor:1800,demand:[{fromBps:5000,factorBps:11500},{fromBps:9000,factorBps:15000}],
      peakHours:[{start:'17:00',end:'20:00'}],peakBps:15000,partnerBps:2500,taxBps:0,taxLabel:'DEMO tax 0%',
      policyVersion:'demo-image-1',termsVersion:'demo-terms-1',approvedImages:[demoImageHash]};
    tx.put('placements',{...base(tenant,id,true),screenId,locationId,channelKey:channel,name:'[DEMO] '+name,status:'pilot',
      spec:{sizes:[[1920,1080]],mimes:['image/png'],maxImageBytes:4*1024*1024,maxVideoBytes:0,maxVideoSeconds:0,video:false,
        note:{en:'Demo 1920 × 1080 PNG',es:'PNG de prueba 1920 × 1080'}},
      timeZone,hours:[],allowedCategories:['food-drink','tourism-leisure','local-services','events'],restrictedCategories:['alcohol'],
      maxConcurrentCampaigns:10,loopSeconds:300,measurement:{proofOfPlay:true,impressions:false,clicks:false},marketplaceTariff:tariff});
    devices.push({screenId,placementId:id,...issueDeviceCredentials(tx,actor,screen)});
  }
  if(!tx.get('packages','pkg_demo_city')) tx.put('packages',{...base(tenant,'pkg_demo_city'),definition:{
    name:{en:'[DEMO] City Reach',es:'[DEMO] Alcance urbano'},version:'demo-package-1',enabled:true,
    placementIds:['plc_demo_residential','plc_demo_centre'],factorBps:10000
  }});
  return devices;
}


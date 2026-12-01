import { writeFile } from 'node:fs/promises';
import { ACCOUNT_ID, SITE_ID, HOST, trafficWindow, createSnapshot } from './lib/traffic.mjs';
const token = process.env.CF_WEB_ANALYTICS_TOKEN;
if (!token) throw new Error('CF_WEB_ANALYTICS_TOKEN is required');
const window = trafficWindow();
const query = `query HubVisits($accountTag: string, $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject) {
  viewer { accounts(filter: {accountTag: $accountTag}) {
    series: rumPageloadEventsAdaptiveGroups(limit: 5000, filter: $filter) {
      sum { visits } avg { sampleInterval } dimensions { ts: datetimeFifteenMinutes }
    }
  }}
}`;
const variables = { accountTag:ACCOUNT_ID,filter:{AND:[
  {datetime_geq:new Date(window.start).toISOString(),datetime_lt:new Date(window.end).toISOString()},
  {bot:0},{requestHost:HOST},{siteTag_in:[SITE_ID]}
]}};
const response = await fetch('https://api.cloudflare.com/client/v4/graphql',{
  method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
  body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(30000)
});
if (!response.ok) throw new Error(`Cloudflare analytics returned HTTP ${response.status}`);
const body = await response.json();
if (body.errors?.length) throw new Error(`Cloudflare GraphQL: ${body.errors.map(e=>e.message).join('; ').slice(0,400)}`);
const snapshot = createSnapshot(body.data?.viewer?.accounts?.[0]?.series,window);
await writeFile(process.env.TRAFFIC_OUTPUT || '/tmp/ai-hub-traffic.json',JSON.stringify(snapshot,null,2)+'\n');
console.log(`Cloudflare visits: ${snapshot.totalVisits}; 24 complete hourly buckets ending ${snapshot.windowEnd}`);

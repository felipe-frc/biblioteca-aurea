import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
const localUrl=`http://127.0.0.1:${process.env.E2E_PORT||5026}`;
export default defineConfig({
  testDir:'./tests/browser',
  timeout:150000,
  expect:{timeout:25000},
  fullyParallel:false,
  workers:1,
  reporter:[['list'],['json',{outputFile:'TestResults/home-v4/browser-results.json'}]],
  outputDir:'TestResults/home-v4/browser',
  use:{baseURL:process.env.BASE_URL||localUrl,viewport:{width:1440,height:900},browserName:'chromium',channel:process.platform==='win32'?'chrome':undefined,trace:'retain-on-failure',screenshot:'only-on-failure'},
  webServer:process.env.BASE_URL?undefined:{
    command:`dotnet run --project Biblioteca.Web --configuration Release --no-launch-profile -- --urls ${localUrl} --environment Development`,
    url:`${localUrl}/health/live`,reuseExistingServer:!process.env.CI,timeout:120000,
    env:{BootstrapAdmin__ResetExistingPassword:'false',DataProtection__KeysDirectory:resolve('TestResults/home-v4/keys')}
  },
});

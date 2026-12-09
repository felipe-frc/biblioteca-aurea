import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
export default defineConfig({
  testDir:'./tests/browser',
  timeout:150000,
  expect:{timeout:25000},
  fullyParallel:false,
  workers:1,
  reporter:[['list'],['json',{outputFile:'TestResults/home-v4/browser-results.json'}]],
  outputDir:'TestResults/home-v4/browser',
  use:{baseURL:process.env.BASE_URL||'http://127.0.0.1:5026',viewport:{width:1440,height:900},browserName:'chromium',channel:process.platform==='win32'?'chrome':undefined,trace:'retain-on-failure',screenshot:'only-on-failure'},
  webServer:process.env.BASE_URL?undefined:{
    command:'dotnet run --project Biblioteca.Web --configuration Release --no-launch-profile -- --urls http://127.0.0.1:5026 --environment Development',
    url:'http://127.0.0.1:5026/health/live',reuseExistingServer:!process.env.CI,timeout:120000,
    env:{BootstrapAdmin__ResetExistingPassword:'false',DataProtection__KeysDirectory:resolve('TestResults/home-v4/keys')}
  },
});

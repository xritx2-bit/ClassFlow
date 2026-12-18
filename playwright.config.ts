import {defineConfig} from '@playwright/test'
export default defineConfig({timeout:90000,workers:1,use:{baseURL:'http://127.0.0.1:3000',channel:'chrome'},webServer:{command:'npm run dev',url:'http://127.0.0.1:3000',reuseExistingServer:true}})

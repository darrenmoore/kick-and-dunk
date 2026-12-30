import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from '../../scripts/graphics-card.mjs';
const b=await chromium.launch({args:GRAPHICS_CARD});try{const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log('ERR',e.message));
for(const a of ['sunset-city','street-court','skyline-court','carnival-bay','blossom-hill','river-lanterns']){await p.goto(`http://localhost:5280/temp/minigames/index.html?scene=turned&arena=${a}`);await p.waitForSelector('body[data-ready]',{timeout:20000});await p.waitForTimeout(300);await p.screenshot({path:`temp/minigames/out/t-${a}.png`})}
await p.setViewportSize({width:1280,height:720});await p.goto('http://localhost:5280/temp/minigames/pick.html');await p.waitForTimeout(600);await p.screenshot({path:'temp/minigames/out/pick.png'})}finally{await b.close()}

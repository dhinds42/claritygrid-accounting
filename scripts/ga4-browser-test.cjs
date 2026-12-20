const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext();
 const page=await context.newPage();
 let loads=0;
 await page.route('https://www.googletagmanager.com/**',route=>{loads++;return route.fulfill({contentType:'application/javascript',body:''});});
 await page.route('https://salesiq.zoho.com/**',route=>route.fulfill({contentType:'application/javascript',body:''}));
 await page.goto('http://127.0.0.1:8765/?test=synthetic-private-value');
 await page.locator('.cg-consent').waitFor({state:'visible'});
 assert.equal(loads,0);
 await page.evaluate(()=>window.cgAnalyticsTrack('phone_click'));
 assert.equal(await page.evaluate(()=>!!window.dataLayer),false);
 await page.locator('[data-consent=declined]').click();
 assert.equal(loads,0);
 await page.reload();
 await page.locator('.cg-privacy-choices').click();
 await page.locator('[data-consent=accepted]').click();
 await page.waitForFunction(()=>!!window.dataLayer);
 await page.waitForTimeout(500);
 assert.equal(loads,1);
 await page.evaluate(()=>{window.cgAnalyticsTrack('phone_click');window.cgAnalyticsTrack('unapproved_event');});
 const data=await page.evaluate(()=>window.dataLayer.map(x=>Array.from(x)));
 assert.equal(data.filter(x=>x[0]==='event'&&x[1]==='page_view').length,1);
 assert.equal(data.filter(x=>x[0]==='event'&&x[1]==='phone_click').length,1);
 assert.ok(!JSON.stringify(data).includes('synthetic-private-value'));
 assert.ok(!JSON.stringify(data).includes('unapproved_event'));
 await page.locator('.cg-privacy-choices').click();
 await Promise.all([page.waitForEvent('load'),page.locator('[data-consent=declined]').click()]);
 assert.equal(loads,1);
 assert.equal(await page.evaluate(()=>!!window.dataLayer),false);
 await context.close();
 console.log('Browser consent, withdrawal, event allowlist and URL sanitization passed (Google tag mocked).');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

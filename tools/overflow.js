const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 for(const lang of ['en','ar']){
  const ctx=await b.newContext({viewport:{width:500,height:900}});
  const page=await ctx.newPage();
  await page.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  await page.addInitScript(l=>{try{localStorage.setItem('medfield_lang',l);localStorage.setItem('lang',l);}catch(e){}},lang);
  await page.goto('file://'+process.argv[2]);await page.waitForTimeout(400);
  const r=await page.evaluate(()=>{
   document.querySelector('.shell').classList.remove('hidden');document.querySelector('.loginpage').classList.add('hidden');
   const vw=document.documentElement.clientWidth;const sw=document.documentElement.scrollWidth;
   const wide=[];document.querySelectorAll('.shell *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width&&(r.right>vw+1||r.left<-1)&&!el.closest('.hidden,.subhide,aside')){wide.push(el.tagName+'#'+el.id+'.'+String(el.className).slice(0,40)+' L'+Math.round(r.left)+' R'+Math.round(r.right))}});
   window.scrollTo(2000,0);const a=window.scrollX;window.scrollTo(-2000,0);const bx=window.scrollX;return {scrollRange:[bx,a],dir:document.documentElement.dir,lang:document.documentElement.lang,vw,sw,wide:wide.slice(0,8)};
  });
  console.log(lang,JSON.stringify(r));
  await ctx.close();
 }
 await b.close();
})();

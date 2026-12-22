import { chromium } from '/home/hatch/workspace/kanji-game/node_modules/playwright-core/index.mjs';
const exe='/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser=await chromium.launch({executablePath:exe,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
let pass=0,fail=[];
const ok=(n,c,extra='')=>{c?pass++:fail.push(n); console.log(c?'PASS':'FAIL',n,extra)};
async function newPage(vp,touch){
 const ctx=await browser.newContext({viewport:vp,hasTouch:touch,isMobile:touch});
 const page=await ctx.newPage(); page._errs=[];page._ext=[];
 page.on('pageerror',e=>page._errs.push(e.message.slice(0,200)));
 page.on('console',m=>{if(m.type()==='error')page._errs.push(m.text().slice(0,200))});
 page.on('request',r=>{const u=r.url(); if(!u.startsWith('http://localhost:8982')&&!u.startsWith('data:')&&!u.startsWith('blob:'))page._ext.push(u)});
 await page.addInitScript(()=>{window.__spoken=[]; if(window.speechSynthesis){speechSynthesis.speak=u=>{window.__spoken.push(u.text); if(u.onend)setTimeout(()=>u.onend(),5)}; speechSynthesis.cancel=()=>{};}});
 await page.goto('http://localhost:8982/',{waitUntil:'load'}); await page.waitForTimeout(900);
 return [ctx,page];
}
let [ctx,page]=await newPage({width:1280,height:900},false);

// data integrity
const data=await page.evaluate(()=>({lessons:LESSONS.length,terms:LESSONS.reduce((a,c)=>a+c.terms.length,0),panels:LESSONS.reduce((a,c)=>a+c.panels.length,0),
 grades:[1,2,3].map(g=>LESSONS.filter(c=>c.grade==='中'+g).length),
 ansDist:[0,1,2,3].map(i=>LESSONS.filter(c=>c.quiz.ans===i).length),
 stories:Object.keys(V5_STORIES).length}));
console.log('DATA',data);
ok('36 lessons',data.lessons===36); ok('terms 99',data.terms===99); ok('panels 144',data.panels===144);
ok('grades 12/12/12',data.grades.join()==='12,12,12'); ok('quiz ans balanced',data.ansDist.join()==='9,9,9,9');
ok('36 stories',data.stories===36);

// TTS
const tts=await page.evaluate(()=>['Cu²⁺','OH⁻','2H₂O → 2H₂ + O₂','密度 = 質量(g) ÷ 体積(cm³)','顕性：潜性 ＝ 3：1','1/6','pHは7より小さい','BTB溶液','Zn → Zn²⁺ ＋ 2e⁻','17.3g/m³'].map(t=>toScienceSpeech(t)));
console.log('TTS',tts);
ok('tts Cu2+',tts[0].includes('どうイオン')); ok('tts OH',tts[1].includes('すいさんかぶつイオン'));
ok('tts equation',tts[2].includes('やじるし')&&tts[2].includes('たす'));
ok('tts density unit',tts[3].includes('りっぽうセンチメートル'));
ok('tts ratio',tts[4].includes('3たい1')); ok('tts fraction',tts[5]==='6ぶんの1');
ok('tts electron',tts[8].includes('でんし')); ok('tts g/m3',tts[9].includes('グラム毎立方メートル'));

// all lessons render + story populated
const lessons=await page.evaluate(async()=>{let n=0,st=0; for(let id=1;id<=36;id++){state.chId=id; renderChapterStage(); await new Promise(r=>setTimeout(r,20));
 if(document.querySelector('#chapterStage .chapter-card'))n++;
 if(document.getElementById('v5AhaBody').textContent.length>30)st++;} return {n,st};});
ok('36 lessons render',lessons.n===36); ok('36 stories populate',lessons.st===36);

// quiz wrong then correct, lock
const quiz=await page.evaluate(async()=>{state.chId=26;state.done=[];state.xp=0;renderChapterStage();await new Promise(r=>setTimeout(r,50));
 const opts=[...document.querySelectorAll('#chapterStage .q-opt')]; const c=LESSONS[25];
 opts[(c.quiz.ans+1)%4].click(); const weak1=state.weak.includes(26);
 opts[c.quiz.ans].click(); const xp1=state.xp;
 opts[(c.quiz.ans+1)%4].click(); return {weak1,xp1,xp2:state.xp,weakAfter:state.weak.includes(26)};});
ok('quiz wrong adds weak',quiz.weak1); ok('quiz correct +20 once, locked',quiz.xp1===20&&quiz.xp2===20&&!quiz.weakAfter);

// labs
await page.evaluate(()=>switchView('lab')); await page.waitForTimeout(300);
const labs=await page.evaluate(()=>{
 const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));};
 const out=id=>document.getElementById(id).textContent;
 const r={};
 set('lensF',40);set('lensA',45);r.lensNear=out('lensOut');
 set('lensA',35);r.lensVirtual=out('lensOut');
 document.getElementById('ohmParBtn').click(); set('ohmV',6);set('ohmR1',10);set('ohmR2',10);r.ohmPar=out('ohmOut');
 document.getElementById('ohmSeriesBtn').click();r.ohmSer=out('ohmOut');
 document.querySelector('[data-cm="h2o"]').click(); set('chemAmt',3.6);r.chemWater=out('chemOut');
 document.querySelector('[data-cm="cu"]').click(); set('chemAmt',4);r.chemCu=out('chemOut');
 set('qDist',210);set('qVp',5);set('qVs',2.5);r.quake=out('quakeOut');
 document.getElementById('frontWarmBtn').click();r.front=document.getElementById('frontDesc').textContent;
 set('moonDeg',90);r.moon90=out('moonOut'); set('moonDeg',270);r.moon270=out('moonOut');
 set('neuNa',3);r.neutral=out('neutralOut'); set('neuNa',6);r.alkali=out('neutralOut');
 document.getElementById('daniellToggleBtn').click();r.daniell=out('daniellOut');document.getElementById('daniellToggleBtn').click();
 set('prW',4);set('prSub',100);set('prArea',0.04);r.press=out('pressOut');
 set('sndFreq',440);set('sndAmp',50);r.sound=out('soundOut');
 set('sprMass',200);document.getElementById('sprType').value='2';document.getElementById('sprType').dispatchEvent(new Event('input',{bubbles:true}));r.spring=out('springOut');
 return r;});
console.log('LABS',labs);
ok('lens near-f scaled',labs.lensNear.includes('縮小表示'));
ok('lens virtual',labs.lensVirtual.includes('虚像'));
ok('ohm parallel branch',labs.ohmPar.includes('0.60A')&&labs.ohmPar.includes('合計1.20A'));
ok('ohm series',labs.ohmSer.includes('合成抵抗 R = 20.0'));
ok('chem water mass 1:8',labs.chemWater.includes('0.40g')&&labs.chemWater.includes('3.20g'));
ok('chem Cu 4:1',labs.chemCu.includes('4.00g')&&labs.chemCu.includes('1.00g'));
ok('quake duration',labs.quake.includes('42.0秒'));
ok('front warm',labs.front.includes('温暖前線'));
ok('moon first quarter',labs.moon90.includes('上弦')&&labs.moon90.includes('50%'));
ok('moon last quarter',labs.moon270.includes('下弦'));
ok('neutral pH7',labs.neutral.includes('中性'));
ok('alkali',labs.alkali.includes('アルカリ性'));
ok('daniell on',labs.daniell.includes('回路ON'));
ok('pressure buoy',labs.press.includes('浮力 = 2.50')&&labs.press.includes('100 Pa'));
ok('sound 440',labs.sound.includes('440')&&labs.sound.includes('2.27'));
ok('spring hooke',labs.spring.includes('のび：4.0')||labs.spring.includes('のび:4.0')||labs.spring.includes('4.0 cm'));

// solvers incl. invalid
const solv=await page.evaluate(()=>{
 const set=(id,v)=>document.getElementById(id).value=v; const r={};
 set('denM',54);set('denV',20);runDen();r.den=document.getElementById('denOut').innerHTML;
 set('denM',-5);set('denV',0);runDen();r.denBad=document.getElementById('denOut').textContent;
 set('concW',80);set('concS',20);runConc();r.conc=document.getElementById('concOut').innerHTML;
 set('concW',-1);runConc();r.concBad=document.getElementById('concOut').textContent;
 set('humA',8.65);document.getElementById('humT').value='17.3';runHum();r.hum=document.getElementById('humOut').innerHTML;
 set('humA',30);runHum();r.humOver=document.getElementById('humOut').textContent;
 document.getElementById('gen1').value='Aa';document.getElementById('gen2').value='Aa';runGen();r.gen=document.getElementById('genOut').textContent;
 document.getElementById('gen1').value='AA';runGen();r.gen2=document.getElementById('genOut').textContent;
 return r;});
console.log('SOLV',solv);
ok('density Al + frac',solv.den.includes('2.70')&&solv.den.includes('アルミニウム')&&solv.den.includes('class="frac"'));
ok('density invalid rejected',solv.denBad.includes('0より大きい'));
ok('conc 20%',solv.conc.includes('20.0 %'));
ok('conc invalid rejected',solv.concBad.includes('0以上'));
ok('humidity 50%',solv.hum.includes('50.0 %'));
ok('humidity over sat noted',solv.humOver.includes('霧や結露'));
ok('punnett 3:1',solv.gen.includes('3 : 1'));
ok('punnett AAxAa',solv.gen2.includes('4 : 0'));

// drill XP once
await page.evaluate(()=>switchView('drill')); await page.waitForTimeout(300);
const xp=await page.evaluate(async()=>{state.xp=0;drillStreak=0;renderDrill();await new Promise(r=>setTimeout(r,50));
 const stage=document.getElementById('drillStage'); const title=stage.textContent;
 const m=title.match(/第(\d+)課/); const c=LESSONS.find(x=>x.id===Number(m[1]));
 const opts=[...stage.querySelectorAll('[data-di]')];
 opts[c.quiz.ans].click();opts[c.quiz.ans].click();opts[c.quiz.ans].click();
 return {xp:state.xp,streak:drillStreak};});
ok('drill xp once',xp.xp===15&&xp.streak===1,JSON.stringify(xp));

// mock complete (answer all first option, guard double)
const mock=await page.evaluate(async()=>{startMiniMock();await new Promise(r=>setTimeout(r,60));
 for(let i=0;i<5;i++){const b=document.querySelector('#drillStage [data-mi]'); if(!b)break; b.click(); b.click(); await new Promise(r=>setTimeout(r,30));}
 return document.getElementById('drillStage').textContent;});
ok('mock completes 5Q',/点（\d\/5問正解）/.test(mock),mock.slice(0,60));

// glossary search + formulas + scientists
await page.evaluate(()=>switchView('glossary')); await page.waitForTimeout(300);
const gloss=await page.evaluate(async()=>{
 const inp=document.getElementById('glossSearch'); inp.value='ダニエル'; inp.dispatchEvent(new Event('input',{bubbles:true}));
 await new Promise(r=>setTimeout(r,60));
 return {count:document.getElementById('glossCount').textContent,
  formulas:document.querySelectorAll('#v4FormulaGrid .v4-fcard').length,
  scientists:document.querySelectorAll('#v4TimelineGrid .v4-tcard').length,
  sub:document.querySelector('#v4FormulaGrid').innerHTML.includes('<sub>')};});
console.log('GLOSS',gloss);
ok('glossary search',/該当：[1-9]/.test(gloss.count));
ok('formulas 20',gloss.formulas===20); ok('scientists 8',gloss.scientists===8); ok('chem sub tag',gloss.sub);

// tabs all
for(const v of ['reader','lab','drill','glossary','roadmap','compare']){
 await page.evaluate(v=>switchView(v),v); await page.waitForTimeout(200);
 const vis=await page.evaluate(v=>document.getElementById('view-'+v).classList.contains('active'),v);
 ok('tab '+v,vis);
}
const pcOv=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
ok('pc overflow 0',pcOv<=0,'ov='+pcOv);
ok('pc no errors',page._errs.length===0,page._errs.join(';'));
ok('external 0',page._ext.length===0,page._ext.join(';'));
await ctx.close();

// phone coordinate touch
[ctx,page]=await newPage({width:390,height:844},true);
const ov=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
ok('phone overflow 0',ov<=0,'ov='+ov);
const box=await page.evaluate(()=>{const b=document.getElementById('guideStartBtn'); b.scrollIntoView(); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};});
await page.touchscreen.tap(box.x,box.y); await page.waitForTimeout(500);
ok('phone guide tap -> lesson1',await page.evaluate(()=>state.chId===1));
// lab tab touch + slider
await page.evaluate(()=>{document.querySelector('[data-view="lab"]').scrollIntoView();});
const labBox=await page.evaluate(()=>{const b=document.querySelector('[data-view="lab"]');const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});
await page.touchscreen.tap(labBox.x,labBox.y); await page.waitForTimeout(400);
ok('phone lab tab touch',await page.evaluate(()=>document.getElementById('view-lab').classList.contains('active')));
const ov2=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
ok('phone lab overflow 0',ov2<=0,'ov='+ov2);
// notebook open + draw by touch coordinates + guide drag + stamp
await page.evaluate(()=>document.getElementById('openPadBtn').click()); await page.waitForTimeout(500);
ok('notebook opens',await page.evaluate(()=>document.getElementById('padDrawer').classList.contains('open')));
const cvBox=await page.evaluate(()=>{const r=document.getElementById('padCanvasWrap').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};});
await page.touchscreen.tap(cvBox.x+60,cvBox.y+60); await page.waitForTimeout(200);
const drawn=await page.evaluate(()=>{const cv=document.getElementById('padCanvas');const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;});
ok('notebook touch draw',drawn>0,'px='+drawn);
await page.evaluate(()=>document.getElementById('nbProtBtn').click()); await page.waitForTimeout(200);
const protBefore=await page.evaluate(()=>document.getElementById('nbProt').style.left);
const protBox=await page.evaluate(()=>{const r=document.getElementById('nbProt').getBoundingClientRect();return{x:r.x+60,y:r.y+40};});
// touchscreen drag via CDP
const cdp=await ctx.newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:protBox.x,y:protBox.y,id:1}]});
await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:protBox.x+50,y:protBox.y+30,id:1}]});
await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await page.waitForTimeout(300);
const protAfter=await page.evaluate(()=>document.getElementById('nbProt').style.left);
ok('protractor touch drag',protBefore!==protAfter,protBefore+'->'+protAfter);
const ov3=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
ok('phone notebook overflow 0',ov3<=0,'ov='+ov3);
ok('phone no errors',page._errs.length===0,page._errs.join(';'));
ok('phone external 0',page._ext.length===0,page._ext.join(';'));
await ctx.close(); await browser.close();
console.log(`RESULT ${pass} PASS, FAIL: ${fail.join(',')||'none'}`);
process.exit(fail.length?1:0);

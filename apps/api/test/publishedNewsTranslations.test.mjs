import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { newsLocales, translationsFor } from '../src/data/publishedNewsTranslations.js';
const code=fs.readFileSync(new URL('../src/routes/preview.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replace(/^export default router;$/m,'');
let run;
const article = {slug:'apple-ios-27-airpods-google-cast',title:'Apple original',date:'25 de Mayo del 2026',description:'Original editorial.',category:'Apple'};
const plain = {slug:'sin-traducciones',title:'Otro original',description:'Sin una versión alternativa disponible.',category:'Noticias'};
vm.runInNewContext(code,{newsLocales,translationsFor, staticArticles:[article,plain],URL,process:{env:{}}, fetch:async()=>({ok:false}), Router:()=>({get(_path,fn){run=fn;}})});
async function req(lang,slug=article.slug){
 const r={statusCode:200,status(n){this.statusCode=n;return this;},set(k,v){(this.headers??={})[k]=v;},send(html){this.html=html;},redirect(code,url){this.statusCode=code;this.path=url;}};
 await run({params:{slug},query:{lang}},r);
 return r;
}
for(const lang of ['ca','gl','en','it']){
 test(lang+' public HTML contains translated title and alternate links',async()=>{
   const r=await req(lang);
   assert.equal(r.statusCode,200);assert.equal(r.headers['Content-Language'],lang);
   assert.match(r.html,new RegExp('<html lang="'+lang+'"'));
   assert.ok(r.html.includes(translationsFor(article.slug)[lang].title));
   assert.match(r.html,/hreflang="x-default"/);assert.match(r.html,new RegExp('canonical" href="[^"]+/'+lang+'/noticias/'));
   assert.doesNotMatch(r.html,/Original editorial/);
 });
}
test('Spanish keeps its canonical and offers alternatives',async()=>{const r=await req(undefined);assert.match(r.html,/<html lang="es"/);assert.match(r.html,/Apple original/);assert.match(r.html,/hreflang="ca"/);});
test('Unknown, duplicate or absent translations redirect only to canonical',async()=>{for(const r of [await req('fr'),await req(['en','ca']),await req('ca',plain.slug)]){assert.equal(r.statusCode,302);assert.doesNotMatch(r.path,/\?/);}});

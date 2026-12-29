// npm run proof    every disc on every surface, dry, damp and soaked, at nine spots. Writes site/range/data/proof.json.
// Takes 5 to 15 minutes. Run it after any change to tune.js or skip.js, or the page's repeat check will fail.
import * as K from '../../site/range/js/skip.js';import {DISCS,SURFACES} from '../../site/range/js/tune.js';import {writeFileSync} from 'fs';
export const SHOT={speed:11.7,rpm:970,hyzer:27,nose:-5,down:15,height:4},WET=[0,.4,1];
const med=(a)=>[...a].sort((x,y)=>x-y)[a.length>>1],r1=(x)=>Math.round(x*10)/10,out={shot:SHOT,wet:WET,spots:9,cells:{}};
for(const n in DISCS){console.log(n);const d=K.makeDisc(n,{plastic:/putter/.test(DISCS[n].kind)?'Base':'Premium'}),s=K.aim(d,SHOT);for(const q of Object.keys(SURFACES))for(const w of WET){
const R=[];for(let k=0;k<9;k++)R.push(K.simulate(d,K.makeGround([{name:q,wet:w}],{spot:k}),s));const T=R.map(r=>r.total),how={};R.forEach(r=>{how[r.how]=(how[r.how]||0)+1});
out.cells[[n,q,w]]={total:r1(med(T)),lo:r1(Math.min(...T)),hi:r1(Math.max(...T)),hop:r1(med(R.map(r=>r.hop.len))),height:Math.round(med(R.map(r=>r.height))*100),left:r1(med(R.map(r=>-r.side))),turn:Math.round(med(R.map(r=>-r.turn))),v:r1(med(R.map(r=>r.first.out.speed))),rpm:Math.round(med(R.map(r=>r.first.out.rpm))),touches:med(R.map(r=>r.touches)),how:Object.entries(how).sort((a,b)=>b[1]-a[1])[0][0],print:K.print(R[0])}}}
writeFileSync(new URL('../../site/range/data/proof.json',import.meta.url),JSON.stringify(out));console.log(Object.keys(out.cells).length+' cells written');

const fs=require('fs'),d=require('path').join(__dirname,'..');const E=require(d+'/engine.js'),A=require('assert');
const src=fs.readFileSync(d+'/content.js','utf8')+fs.readFileSync(d+'/labs.js','utf8')+';return{COURSE,LABS,FAS,TARGETS,GR,PDAS,TMS,SP,PL,mult3}';
const {COURSE,LABS,FAS,TARGETS,GR,PDAS,TMS,SP}=new Function('E',src)(E);
const W=E.words(['0','1'],9),c=(w,x)=>[...w].filter(y=>y==x).length;
const T={'01':w=>w.endsWith('01'),pari:w=>c(w,'1')%2==0,zero:w=>w.includes('0'),undici:w=>w.includes('11'),no00:w=>!w.includes('00'),l3:w=>w.length%3==0,uguali:w=>w&&w[0]==w.at(-1)};
for(const [k,,r] of TARGETS){const n=E.regexToNfa(r,['0','1']);for(const w of W)A.equal(E.accepts(n,w),!!T[k](w),k+' '+w)}
A.equal(E.minimize(FAS.ridond[1]()).dfa.states.length,3);A.equal(E.diff(FAS.ridond[1](),FAS.suff[1]()),null);A.equal(E.diff(FAS.nfa01[1](),FAS.suff[1]()),null);A.equal(E.subset(FAS.terzult[1]()).states.length,8);
const bin=E.words(['0','1'],7);const m3={alpha:['0','1'],states:['0','1','2'],start:'0',fin:['0'],edges:[0,1,2].flatMap(i=>[0,1].map(b=>[''+i,''+b,''+(2*i+b)%3]))};for(const w of bin)A.equal(E.accepts(m3,w),parseInt(w||'0',2)%3==0);
const pal=w=>w==[...w].reverse().join('');const nn=k=>w=>{const n=w.length/k;return Number.isInteger(n)&&w===[...Array(k).keys()].map(i=>String(i).repeat(n)).join('')};
const tm={a:nn(2),b:w=>w.includes('1'),e:pal};for(const k in tm){const M=E.parseTm(TMS[k][1]);for(const w of W){A.equal(E.runTm(M,w,5000,false).end,tm[k](w)?'acc':'rif',k+' '+w)}}
{const M=E.parseTm(TMS.d[1]);for(const w of E.words(['0','1','2'],7))A.equal(E.runTm(M,w,5000,false).end,nn(3)(w)?'acc':'rif','d '+w)}
const pd={a:nn(2),b:w=>pal(w)&&w.length%2==0};for(const k in pd){const p=PDAS[k];for(const w of W)A.equal(E.runPda({start:p[1],fin:[p[2]],rules:E.parsePda(p[3])},w).ok,pd[k](w),k+' '+w)}
{const p=PDAS.c;for(const w of E.words(['(',')'],8)){let h=0,ok=true;for(const x of w){h+=x=='('?1:-1;if(h<0)ok=false}A.equal(E.runPda({start:p[1],fin:[p[2]],rules:E.parsePda(p[3])},w).ok,ok&&!h,w)}}
for(let a=0;a<6;a++){A.equal(E.runS(E.parseS(SP.id[1]),[a]).y,a);const r=E.runS(E.parseS(SP.cop[1]),[a]);A.equal(r.y,a);A.equal(r.H.at(-1).r.X1,a);for(let b=0;b<6;b++)A.equal(E.runS(E.parseS(SP.som[1]),[a,b]).y,a+b);A.equal(E.runS(E.parseS('Z<-Z+1\n[A] IF X≠0 GOTO B\nIF Z≠0 GOTO E\n[B] X<-X-1\nY<-Y+1\nY<-Y+1\nIF Z≠0 GOTO A'),[a]).y,2*a)}
{const g=E.cnf(E.parseCfg('S -> 0S | 0S1 | ε')).g;for(const w of E.words(['0','1'],8))A.equal(E.cyk(g,w).ok,/^0*1*$/.test(w)&&c(w,'0')>=c(w,'1'),w)}
{const g=E.cnf(E.parseCfg('S -> (S)S | ε')).g;A(E.cyk(g,'(())()').ok)}
A.equal(E.trees(E.parseCfg(GR.d[1]),'a+a*a').trees.length,2);console.log(E.showCfg(E.cnf(E.parseCfg('S->aSb|ε')).g));
const used=new Set();for(const l of COURSE){for(const s of l.sec)for(const m of s[1].matchAll(/lab-x n="([^"]+)"/g)){A(LABS[m[1]],m[1]);A.equal(LABS[m[1]].les,l.id);used.add(m[1])}for(const e of l.ex){A(e.w||e.r);if(e.o)A.equal(new Set(e.o).size,4)}}
A.equal(used.size,Object.keys(LABS).length,Object.keys(LABS).filter(x=>!used.has(x)).join());console.log('ok labs',used.size,'esercizi',COURSE.reduce((s,l)=>s+l.ex.length,0));

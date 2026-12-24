const E=require('../engine.js');const A=require('assert');let n=0;const ok=(c,m)=>{n++;A(c,m)};
const W=E.words(['0','1'],8);
const res={'(0|1)*01':w=>w.endsWith('01'),'0*(10*10*)*':w=>[...w].filter(c=>c=='1').length%2==0,'1*01*':w=>[...w].filter(c=>c=='0').length==1,'(0|1)*11(0|1)*':w=>w.includes('11'),'ε':w=>w=='','∅':()=>false,'∅*':w=>w=='','(01|1)*':w=>/^(01|1)*$/.test(w)};
for(const r in res){const N=E.regexToNfa(r,['0','1']),D=E.subset(N),M=E.minimize(D).dfa,G=E.eliminate(M);
 for(const w of W){ok(E.accepts(N,w)===res[r](w),r+' '+w);ok(E.accepts(M,w)===res[r](w))}
 ok(!E.dfaProblems(M).length);ok(E.diff(M,E.regexToNfa(G.regex,['0','1']))===null,r+' -> '+G.regex);console.log(r,'min',M.states.length,G.regex)}
const p1=E.minimize(E.subset(E.regexToNfa('0*(10*10*)*',['0','1']))).dfa,p2=E.minimize(E.subset(E.regexToNfa('(0|1)*01',['0','1']))).dfa;
for(const [o,f] of [['and',(a,b)=>a&&b],['or',(a,b)=>a||b],['diff',(a,b)=>a&&!b]]){const P=E.product(p1,p2,o);for(const w of W)ok(E.accepts(P,w)===f(E.accepts(p1,w),E.accepts(p2,w)))}
ok(E.diff(p1,p2)==='');
for(const [g,al] of [['S->0S1|ε','01'],['S->aAb\nA->c|ε','abc'],['S->AB\nA->a|ε\nB->b|ε','ab'],['S->SS|(S)|ε','()'],['S->AB|a\nA->a\nB->B','ab'],['S->ASA|aB\nA->B|S\nB->b|ε','ab'],['S->aSa|bSb|a|b|ε','ab']]){const G=E.parseCfg(g),C=E.cnf(G);console.log(E.showCfg(C.g).join(' ; '));
 for(const A2 in C.g.rules)for(const r of C.g.rules[A2]){ok(r.length==2&&r.every(E.isV)||r.length==1&&!E.isV(r[0])||(!r.length&&A2==C.g.start),A2+r);ok(!r.includes(C.g.start))}
 for(const w of E.words([...al],al.length>2?4:6)){const t=E.trees(G,w);const c=E.cyk(C.g,w).ok;if(t.cut&&!t.trees.length)continue;ok((t.trees.length>0)===c,g+' '+w+' '+c)}}
ok(E.trees(E.parseCfg('S->SS|a'),'aaa').trees.length==2);ok(E.trees(E.parseCfg('S->SS|a'),'aa').trees.length==1);ok(E.trees(E.parseCfg('S->0S1|ε'),'000111').trees.length==1);
const pda={start:'p',fin:['f'],rules:E.parsePda('p,0,Z->p,XZ\np,0,X->p,XX\np,1,X->r,ε\nr,1,X->r,ε\np,ε,Z->f,Z\nr,ε,Z->f,Z')};
const is=w=>w==='0'.repeat(w.length/2)+'1'.repeat(w.length/2)&&w.length%2==0;
const cp=E.cfgToPda(E.parseCfg('S->0S1|ε'));for(const w of W){ok(E.runPda(pda,w).ok===is(w),w);ok(E.runPda(cp,w).ok===is(w))}
const T=E.parseTm('p,0->a,X,R\na,0->a,0,R\na,Y->a,Y,R\na,1->b,Y,L\nb,0->b,0,L\nb,Y->b,Y,L\nb,X->p,X,R\np,Y->c,Y,R\nc,Y->c,Y,R\nc,_->acc,_,R\np,_->acc,_,R');
for(const w of W)ok(E.runTm(T,w).end===(is(w)?'acc':'rif'),w);ok(E.runTm(E.parseTm('p,_->p,_,R'),'').end===null);
const id=E.parseS('Z<-Z+1\n[A] IF X != 0 GOTO B\nIF Z != 0 GOTO E\n[B] X<-X-1\nY<-Y+1\nIF Z != 0 GOTO A');for(let i=0;i<9;i++)ok(E.runS(id,[i]).y===i);
ok(E.pair(2,3)===27n);ok(E.unpair(27n).join()==='2,3');for(let a=0;a<9;a++)for(let b=0;b<9;b++)ok(E.unpair(E.pair(a,b)).join()===a+','+b);
ok(E.codeP(E.parseS('Y<-Y+1'))===3n);ok(E.decodeP(E.codeP(id)).map(E.showI).join()===id.map(E.showI).join());ok(E.godel([3,1,2])===600n&&E.godel([2,0,1])===20n);ok(E.decodeP(0).length===0);
const mm=E.mealyToMoore({alpha:['0','1'],states:['P','D'],start:'P',d:{'P 0':'P','P 1':'D','D 0':'D','D 1':'P'},out:{'P 0':'0','P 1':'1','D 0':'1','D 1':'0'}});console.log(mm.states);
console.log('ok',n);

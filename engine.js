/* Shared rules. Only the server holds the deck in network games. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.Game=factory()})(this,function(){
const colors=['#f9c754','#65c7c0','#ed856c','#b0a3ef','#86c579','#ef9ed0','#83baf4','#e7a263'];
const err=m=>{throw Error(m)};const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const id=()=>Array.from({length:24},()=>Math.floor(Math.random()*36).toString(36)).join('');
function makePlayer(name,token=id()){name=String(name||'').trim().slice(0,24);if(!name)err('Digite seu nome.');return {name,token,score:0,bonus:0}}
function create(deck,{name,mode='online',goal=60,code='LOCAL',token}){if(!['online','local','duel'].includes(mode))err('Modo inválido.');return {code,mode,goal:[30,60,90].includes(+goal)?+goal:60,players:[makePlayer(name,token)],deck,order:[],phase:'lobby',round:0,reader:0,turn:0,used:[],latest:null,feedback:'',result:null,rev:0,updated:Date.now()}}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function join(s,name,token){if(s.phase!=='lobby')err('A partida já começou.');if(s.players.length>=(s.mode==='duel'?2:8))err('Sala cheia.');let p=makePlayer(name,token);s.players.push(p);touch(s);return p.token}
function touch(s){s.rev++;s.updated=Date.now()}
function card(s){return s.deck[s.order[s.round-1]]}
function nextGuesser(s,idx){let n=(idx+1)%s.players.length;return n===s.reader?(n+1)%s.players.length:n}
function clueEffect(raw){
 const text=typeof raw==='string'?raw:String(raw?.text||'');const clean=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[.!]+$/,'');
 const numberWords={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10};
 if(raw&&typeof raw==='object'&&raw.effect){const t=raw.effect.type,n=Number(raw.effect.spaces);if(t==='skip')return {type:'skip',text};if(['advance','back'].includes(t)&&Number.isInteger(n)&&n>=1&&n<=90)return {type:t,spaces:n,text};}
 if(/^(?:perca|passe|pula|pule) (?:a |sua |a sua )?vez$/.test(clean))return {type:'skip',text};
 const actionText=clean.replace(/^.*?\*\s+quer que voce\s+/, '').replace(/^.*?\*\s+permite a voce\s+/, '');
 if(/^(?:um )?palpite a qualquer hora$/.test(actionText))return {type:'bonus',text};
 if(/^(?:perca|perder|passe|pula|pule) (?:a |sua |a sua )?vez$/.test(actionText))return {type:'skip',text};
 const target=actionText.match(/^escolha (?:1|um) jogador para (avancar|voltar|recuar)\s+(\d+)\s+casas?$/);if(target&&+target[2]>=1&&+target[2]<=90)return {type:target[1]==='avancar'?'advance':'back',spaces:+target[2],chooseTarget:true,text};
 const m=actionText.match(/^(avance|volte|recue)\s+(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+(?:casa[s]?|espaco[s]?)$/);
 if(m){const n=numberWords[m[2]]||Number(m[2]);if(n>0&&n<=90)return {type:m[1]==='avance'?'advance':'back',spaces:n,text}}
 return null
}
function clueText(raw){return typeof raw==='string'?raw:String(raw?.text||'')}
function startRound(s){s.round++;s.reader=s.mode==='duel'?-1:(s.round-1)%s.players.length;s.turn=s.mode==='duel'?(s.round-1)%2:nextGuesser(s,s.reader);s.phase='choose';s.used=[];s.latest=null;s.feedback='';s.result=null;s.effect=null;s.guesses=[]}
function moveEffect(s,target){const old=s.players[target].score;s.players[target].score=Math.max(0,old+(s.effect.type==='advance'?s.effect.spaces:-s.effect.spaces));s.effect.target=target;s.effect.delta=s.players[target].score-old;s.effect.pending=false}
function settle(s,correct,winner=s.turn){const n=s.used.length, c=card(s),delta=s.players.map(()=>0);if(correct)delta[winner]=20-n;if(s.reader!==-1)delta[s.reader]=correct?n:20;s.players.forEach((p,i)=>p.score+=delta[i]);s.result={correct,answer:c.answer,delta,winner:correct?winner:null};s.phase='result';s.feedback='';}
function passDuelTurn(s,feedback='',keepEffect=false){if(s.used.length>=20){settle(s,false);return}s.turn=nextGuesser(s,s.turn);s.phase='choose';s.feedback=feedback;if(!keepEffect)s.effect=null}
function action(s,token,a){const i=s.players.findIndex(p=>p.token===token);if(i<0)err('Você não faz parte desta sala.');if(a.rev!==undefined&&a.rev!==s.rev)err('A rodada mudou. Tente novamente.');const type=a.type;
if(type==='start'){if(i!==0||s.phase!=='lobby')err('Só o anfitrião pode iniciar.');if(s.players.length<2||(s.mode==='duel'&&s.players.length!==2))err('São necessários pelo menos dois jogadores.');s.order=shuffle(s.deck.map((_,j)=>j));startRound(s)}
else if(type==='choose'){if(s.phase!=='choose'||i!==s.turn)err('Aguarde sua vez.');const n=Number(a.n);if(!Number.isInteger(n)||n<1||n>20||s.used.includes(n))err('Dica indisponível.');s.used.push(n);s.latest=n;s.phase=s.mode==='duel'?'guess':'read';s.feedback='';s.effect=clueEffect(card(s).clues[n-1]);if(s.effect){s.effect={...s.effect,player:i};if(s.effect.type==='skip'){if(s.mode==='duel')passDuelTurn(s,s.players[i].name+' perdeu a vez.',true)}else if(s.effect.type==='bonus'){s.players[i].bonus=(s.players[i].bonus||0)+1}else if(s.effect.chooseTarget){s.effect.pending=true}else moveEffect(s,i)}}
else if(type==='target'){if(!s.effect?.pending||i!==s.turn||!['read','guess'].includes(s.phase))err('Aguarde a escolha do jogador.');const j=Number(a.player);if(!Number.isInteger(j)||j<0||j>=s.players.length)err('Jogador inválido.');moveEffect(s,j)}
else if(type==='judge'){if(s.phase!=='read'||i!==s.reader)err('Só o leitor pode julgar.');if(s.effect?.pending)err('Aguarde a escolha do jogador.');if(a.correct===true){if(s.effect?.type==='skip')err('Esta dica exige passar a vez.');settle(s,true)}else if(a.correct===false){if(s.used.length===20)settle(s,false);else{s.turn=nextGuesser(s,s.turn);s.phase='choose';s.feedback='Palpite errado ou vez passada. Próximo jogador.';s.effect=null}}else err('Resultado inválido.')}
else if(type==='guess'){if(s.mode!=='duel'||i!==s.turn||s.effect?.pending||!(s.phase==='guess'&&!a.bonus||s.phase==='choose'&&a.bonus&&(s.players[i].bonus||0)>0))err('Não é sua vez.');let guess=String(a.guess||'').trim().slice(0,120);if(!norm(guess))err('Digite um palpite.');if(a.bonus)s.players[i].bonus--;let c=card(s);const correct=[c.answer,...(c.aliases||[])].map(norm).includes(norm(guess));(s.guesses??=[]).push({player:i,text:guess,correct,clues:s.used.length});if(correct)settle(s,true);else passDuelTurn(s,'Palpite errado. Vez de '+s.players[nextGuesser(s,s.turn)].name+'.')}
else if(type==='pass'){if(s.mode!=='duel'||!['choose','guess'].includes(s.phase)||i!==s.turn||s.effect?.pending)err('Não é sua vez.');passDuelTurn(s,s.players[i].name+' passou a vez.')}
else if(type==='more'){if(s.mode!=='duel'||s.phase!=='guess'||i!==s.turn||s.effect?.pending)err('Não é sua vez.');passDuelTurn(s,s.players[i].name+' passou a vez.')}
else if(type==='bonusJudge'){const j=Number(a.player);if(s.mode==='duel'||i!==s.reader||!['choose','read'].includes(s.phase)||s.effect?.pending||!Number.isInteger(j)||j<0||j>=s.players.length||j===s.reader||!(s.players[j].bonus>0)||typeof a.correct!=='boolean')err('Palpite especial indisponível.');s.players[j].bonus--;if(a.correct)settle(s,true,j)}
else if(type==='next'){if(s.phase!=='result'||(s.mode==='duel'?false:i!==s.reader&&i!==0))err('Aguarde o responsável pela rodada.');if(s.players.some(p=>p.score>=s.goal)||s.round>=s.order.length)s.phase='finished';else startRound(s)}
else err('Ação desconhecida.');touch(s);return view(s,token)}
function view(s,token){let me=s.players.findIndex(p=>p.token===token);if(me<0)err('Sessão inválida.');let c=card(s);let pub={code:s.code,mode:s.mode,goal:s.goal,players:s.players.map((p,i)=>({name:p.name,score:p.score,bonus:p.bonus||0,color:colors[i]})),phase:s.phase,round:s.round,reader:s.reader,turn:s.turn,used:[...s.used],latest:s.latest,feedback:s.feedback,result:s.result,effect:s.effect||null,rev:s.rev,me,category:c?.category||null,total:s.deck.length};if(c&&s.reader===me&&['choose','read'].includes(s.phase))pub.secret={answer:c.answer,clues:c.clues.map(clueText)};if(s.mode==='duel')pub.guesses=(s.guesses||[]).map(g=>({...g}));if(c&&s.mode==='duel'&&s.used.length)pub.revealed=[{n:s.latest,text:clueText(c.clues[s.latest-1])}];return pub}
return {create,join,action,view,colors,clueEffect,clueText};});

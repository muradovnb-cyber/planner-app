/* Голос для планера. parseVoice() понимает фразу, остальное выполняет и отвечает вслух.
   Всё работает на устройстве, речь в текст переводит сам браузер. */
const V_MONTHS=['январ','феврал','март','апрел','ма[йя]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const V_DAYS=['воскресень[а-я]*','понедельник[а-я]*','вторник[а-я]*','сред[а-я]','четверг[а-я]*','пятниц[а-я]','суббот[а-я]'];
const V_NUM={ноль:0,час:1,один:1,одну:1,одного:1,два:2,две:2,двух:2,три:3,трех:3,четыре:4,четырех:4,пять:5,пяти:5,шесть:6,шести:6,семь:7,семи:7,восемь:8,восьми:8,девять:9,девяти:9,десять:10,десяти:10,одиннадцать:11,двенадцать:12,пятнадцать:15,двадцать:20,тридцать:30};
const V_N='(\\d{1,3}|'+Object.keys(V_NUM).filter(k=>k!=='час').join('|')+')';
const vLow=s=>s.toLowerCase().replace(/ё/g,'е');
const vNum=s=>/^\d+$/.test(s)?+s:V_NUM[s];
const vIso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const vTime=(h,m)=>String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');

function vCutter(text){
  const o={raw:' '+text.replace(/[.,!?;«»"]+(?=\s|$)|[«»"]/g,' ').replace(/\s+/g,' ').trim()+' '};
  o.take=re=>{const m=new RegExp('(?<= )(?:'+re+')(?= )').exec(vLow(o.raw));if(!m)return null;
    o.raw=(o.raw.slice(0,m.index)+o.raw.slice(m.index+m[0].length)).replace(/ +/g,' ');if(o.raw[0]!==' ')o.raw=' '+o.raw;return m};
  return o;
}
function vWhen(c,now){
  let date=null,time=null,m;const add=n=>{const d=new Date(now);d.setDate(d.getDate()+n);return vIso(d)};
  if(m=c.take('через (?:(полчаса)|(?:'+V_N+' )?(минут[а-я]*|час[а-я]*))')){
    const n=m[1]?30:(m[2]?vNum(m[2]):1)*(m[3].startsWith('час')?60:1),d=new Date(now.getTime()+n*60000);
    return{date:vIso(d),time:vTime(d.getHours(),d.getMinutes())}}
  if(m=c.take('через (?:'+V_N+' )?(день|дня|дней|недел[а-я]*)'))date=add((m[1]?vNum(m[1]):1)*(m[2].startsWith('нед')?7:1));
  else if(c.take('(?:на )?послезавтра'))date=add(2);
  else if(c.take('(?:на )?завтра(?:шний день)?'))date=add(1);
  else if(c.take('(?:на )?сегодня(?:шний день)?'))date=add(0);
  else if(m=c.take('(?:на )?(\\d{1,2})(?:-?го)? ('+V_MONTHS.map(x=>x+'[а-я]*').join('|')+')')){
    const mo=V_MONTHS.findIndex(x=>new RegExp('^'+x).test(m[2]));let d=new Date(now.getFullYear(),mo,+m[1]);
    if(d.getMonth()===mo){if(vIso(d)<vIso(now))d=new Date(now.getFullYear()+1,mo,+m[1]);date=vIso(d)}}
  else if(m=c.take('(?:на )?(\\d{1,2})(?:-?го)? числ[оа]')){
    let d=new Date(now.getFullYear(),now.getMonth(),+m[1]);if(vIso(d)<vIso(now))d=new Date(now.getFullYear(),now.getMonth()+1,+m[1]);if(d.getDate()===+m[1])date=vIso(d)}
  else if(m=c.take('(?:(?:в|во|на) )?(следующ[а-я]+ )?(?:'+V_DAYS.map(x=>'('+x+')').join('|')+')')){
    const wd=m.slice(2).findIndex(Boolean);
    if(m[1]){const mon=(8-now.getDay())%7||7;date=add(mon+(wd+6)%7)}else date=add((wd-now.getDay()+7)%7||7)}
  else if(c.take('(?:на|в) следующ[а-я]+ недел[а-я]+'))date=add((8-now.getDay())%7||7);
  const part='(?: (утра|дня|вечера|ночи))?';let h=null,mi=0,p=null;
  if(c.take('(?:в|на) полдень')){h=12;p='дня'}
  else if(m=c.take('(?:(?:в|на|к) )?(\\d{1,2})[:.](\\d{2})'+part)){h=+m[1];mi=+m[2];p=m[3]||(m[1].length>1?'точно':null)}
  else if(m=c.take('(?:в|на|к) '+V_N+' (?:час[а-я]* )?(\\d{2}|пятнадцать|двадцать|тридцать)(?: минут)?'+part)){h=vNum(m[1]);mi=vNum(m[2]);p=m[3]}
  else if(m=c.take('(?:в|на|к) час'+part)){h=1;p=m[1]}
  else if(m=c.take('(?:в|на|к) '+V_N+'(?: час[а-я]*)?'+part)){h=vNum(m[1]);p=m[2]}
  if(h!==null&&h<24&&mi<60){
    if((p==='дня'||p==='вечера')&&h<12)h+=12;else if(p==='ночи'&&h===12)h=0;else if(!p&&h>=1&&h<=6)h+=12;
    time=vTime(h,mi)}
  if(!date){ // «утром», «вечером» без часа не меняют время, просто убираются из названия, если есть час
    if(time!==null)c.take('утром|днем|вечером')}
  return{date,time};
}
function parseVoice(text,now=new Date()){
  const c=vCutter(text);c.take('(?:ну|так|слушай|пожалуйста|планер|окей)');c.take('пожалуйста');
  const clean=()=>c.raw.trim().replace(/^(?:что|чтобы|на|про) /i,'').trim();
  if(c.take('да|ага|угу|конечно|верно|точно|сделал|сделано|готово|давай')&&!c.raw.trim())return{do:'yes'};
  c.raw=vCutter(text).raw;
  if(/^ (?:нет|не сделал|не успел|неа|не надо) $/.test(vLow(c.raw)))return{do:'no'};
  if(/^ (?:стоп|хватит|все|закончили|спасибо) $/.test(vLow(c.raw)))return{do:'stop'};
  if(/^ (?:дальше|пропусти|следующ[а-я]+) $/.test(vLow(c.raw)))return{do:'skip'};
  let m;if(m=/^ (?:(перв|1)|(втор|2)|(трет|3))[а-я-]* $/.exec(vLow(c.raw)))return{do:'pick',n:m[1]?0:m[2]?1:2};
  c.take('(?:ну|так|слушай|пожалуйста|планер|окей)');c.take('пожалуйста');
  if(/ (?:отмени|верни) (?:последнее|это|назад|обратно)? ?$/.test(vLow(c.raw)))return{do:'undo'};
  if(c.take('(?:подведи |давай )?(?:итоги|подведем итоги|закончим день)(?: дня)?'))return{do:'review'};
  if(c.take('напомни(?:ть)?(?: мне)?')){const w=vWhen(c,now);return{do:'remind',...w,title:clean()}}
  if(c.take('перенеси(?:те)?|передвинь|перенести|сдвинь')){const all=c.take('вс[ея](?: дела| задачи)?');const w=vWhen(c,now);return{do:'move',...w,all:!!all,title:clean()}}
  if(c.take('удали(?:ть)?|убери|отмени|сотри')){const w=vWhen(c,now);return{do:'delete',date:w.date,title:clean()}}
  if(c.take('(?:что|какие|какой|расскажи|покажи|прочитай|скажи)(?: у меня| мне| мой| там)*(?: дела| план[а-я]*| встречи| задачи| запланировано| есть)*')||c.take('(?:мой )?план(?: дня)?(?: на)?')){
    const w=vWhen(c,now);return{do:'plan',date:w.date||vIso(now)}}
  if(c.take('отметь|выполнил[аи]?|сделал[аи]?|закрой|закончил[аи]?|готов[оа]?|сделан[оа]?|выполнен[оа]?')){c.take('как');c.take('готов[а-я]*|сделан[а-я]*|выполнен[а-я]*');return{do:'done',title:clean()}}
  const verb=c.take('добавь(?:те)?|добавить|запиши(?:те)?|запланируй|поставь|создай|назначь|внеси');
  if(verb)c.take('мне|в план|в планер');
  const w=vWhen(c,now);
  let title=clean();const meet=/^(?:встреч|созвон|совещани)/.test(vLow(title));
  title=title.replace(/^(?:задач[ауи]|дело) /i,'').replace(/^встречу(?= |$)/i,'встреча').trim();
  if(!verb&&!w.date&&!w.time)return{do:'unknown',title};
  return{do:'add',...w,type:meet?'meeting':'task',title};
}
/* Поиск дела по словам: «Рустама» находит «Встреча с Рустамом» */
const V_SKIP=new Set(['с','со','на','по','в','и','к','у','о','про','для','мою','мое','дело','задачу','задача','встречу','встреча','созвон']);
function vWords(s){return vLow(s).split(/[^a-zа-я0-9]+/).filter(Boolean)}
function vSame(a,b){if(a===b)return true;let i=0;while(i<a.length&&a[i]===b[i])i++;const s=Math.min(a.length,b.length);return s>=3&&i>=Math.max(3,s-2)&&Math.max(a.length,b.length)-i<=3}
function vFind(q,items){
  let w=vWords(q).filter(x=>!V_SKIP.has(x));if(!w.length)w=vWords(q);if(!w.length)return[];
  const r=items.map(it=>{const t=vWords(it.title+' '+(it.notes||''));return{it,s:w.filter(x=>t.some(y=>vSame(x,y))).length/w.length}}).filter(x=>x.s>=.5);
  const top=Math.max(0,...r.map(x=>x.s));return r.filter(x=>x.s===top).map(x=>x.it);
}
if(typeof module!=='undefined')module.exports={parseVoice,vFind};

if(typeof document!=='undefined'){(()=>{
  const css=document.createElement('style');css.textContent=`
  .vbtn{position:fixed;left:calc(50% - 32px);bottom:calc(20px + env(safe-area-inset-bottom));width:64px;height:64px;border-radius:50%;border:0;background:var(--green-deep);color:#fff;z-index:30;display:grid;place-items:center;box-shadow:0 6px 18px rgba(31,74,53,.35);cursor:pointer}
  .vbtn svg,.vmic svg{width:28px;height:28px}
  .vpan{position:fixed;inset:auto 0 0;margin:auto;max-width:560px;background:var(--card);border-radius:22px 22px 0 0;box-shadow:0 -8px 40px rgba(0,0,0,.25);z-index:55;padding:20px 20px calc(20px + env(safe-area-inset-bottom))}
  .vpan[hidden]{display:none}.vpan p{margin:0 40px 8px 0}
  .vsaid{color:var(--ink-soft);font-size:15px;min-height:22px}.vans{font-size:20px;line-height:1.35;min-height:54px}
  .vrow{display:flex;gap:8px;margin-top:12px;align-items:center}
  .vchips{overflow-x:auto}.vchips button,.vundo{flex:none;min-height:44px;border:1px solid var(--line);background:var(--ivory);color:var(--ink);border-radius:22px;padding:0 16px;font:600 14px Inter,sans-serif;cursor:pointer}
  .vmic{flex:none;width:72px;height:72px;border-radius:50%;border:0;background:var(--green-deep);color:#fff;display:grid;place-items:center;cursor:pointer}
  .vmic.on{background:var(--clay);animation:vp 1.2s infinite}@keyframes vp{50%{box-shadow:0 0 0 12px rgba(201,96,60,.2)}}
  @media(prefers-reduced-motion:reduce){.vmic.on{animation:none}}
  .vpan input{flex:1;min-width:0;height:48px;border:1px solid var(--line);border-radius:12px;padding:0 14px;font:16px Inter,sans-serif;background:#fff;color:var(--ink)}
  .vx{position:absolute;right:12px;top:12px;width:44px;height:44px;border:0;background:none;font-size:20px;color:var(--ink-soft);cursor:pointer}`;
  document.head.append(css);
  const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  document.body.insertAdjacentHTML('beforeend',`<button class="vbtn" id="vOpen" aria-label="Голосовой помощник">${MIC}</button>
  <section class="vpan" id="vPan" aria-label="Голосовой помощник" hidden><button class="vx" id="vX" aria-label="Закрыть">✕</button>
  <p class="vsaid" id="vSaid"></p><p class="vans" id="vAns" aria-live="polite"></p>
  <div class="vrow vchips"><button data-t="Что у меня сегодня">План на сегодня</button><button data-t="Что у меня завтра">Завтра</button><button data-t="Подведи итоги">Итоги дня</button><button class="vundo" data-t="Отмени последнее">Вернуть назад</button></div>
  <form class="vrow" id="vForm"><input id="vText" autocomplete="off" placeholder="или напиши" aria-label="Команда текстом"><button type="button" class="vmic" id="vMic" aria-label="Говорить">${MIC}</button></form></section>`);
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition,syn=window.speechSynthesis;
  let rec=null,ask=null,undo=null,turn=0;
  const show=(said,ans)=>{if(said!=null)$('#vSaid').textContent=said;if(ans!=null)$('#vAns').textContent=ans};
  function say(t,then){show(null,t);const id=++turn;let ended=false;const end=()=>{if(ended||id!==turn)return;ended=true;then?.()};
    if(!syn)return end();syn.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='ru-RU';u.voice=syn.getVoices().find(v=>/^ru/i.test(v.lang))||null;u.onend=u.onerror=end;syn.speak(u)}
  const stop=()=>{rec?.abort();rec=null;$('#vMic').classList.remove('on')};
  function listen(){
    if(!SR){show('','Этот браузер не слушает голос. Нажми на поле ниже и диктуй через микрофон на клавиатуре.');$('#vText').focus();return}
    stop();syn?.cancel();turn++;const r=rec=new SR();r.lang='ru-RU';r.interimResults=true;let txt='';
    r.onresult=e=>{txt=[...e.results].map(x=>x[0].transcript).join(' ');show(txt)};
    r.onerror=e=>{if(rec!==r)return;if(e.error==='not-allowed'||e.error==='service-not-allowed'){txt='';show('','Микрофон закрыт. Разреши доступ и нажми ещё раз, или диктуй через клавиатуру.')}};
    r.onend=()=>{if(rec!==r)return;rec=null;$('#vMic').classList.remove('on');if(txt.trim())run(txt);else if($('#vSaid').textContent==='Слушаю…')show('Ничего не услышал. Нажми и повтори.')};
    show('Слушаю…');$('#vMic').classList.add('on');try{r.start()}catch{stop();show('Нажми на микрофон и говори.')}}
  const question=(t,h)=>{ask=h;say(t,listen)};
  const nice=iso=>{const n=new Date(),t=vIso(n);n.setDate(n.getDate()+1);if(iso===t)return'сегодня';if(iso===vIso(n))return'завтра';return new Date(iso+'T00:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})};
  const at=t=>t?' в '+t.replace(/^0/,''):'';
  const change=f=>{undo=JSON.stringify(state);f();queueSave();render()};
  const goTo=iso=>{view='day';cursor=new Date(iso+'T00:00:00');setActiveTab()};
  const open_=()=>{const t=todayIso();return state.events.filter(e=>!e.done).sort((a,b)=>(a.date<t)-(b.date<t)||a.date.localeCompare(b.date))};
  function pick(q,items,act){
    const f=vFind(q,items);
    if(!f.length)return say(q?`Не нашёл дело «${q}».`:'Скажи, какое дело.');
    if(f.length===1)return act(f[0]);
    const few=f.slice(0,3);question('Какое? '+few.map((e,i)=>`${['Первое','Второе','Третье'][i]}: ${e.title}, ${nice(e.date)}${at(e.time)}`).join('. ')+'.',c=>{if(c.do==='pick'&&few[c.n]){act(few[c.n]);return true}})}
  function plan(iso){goTo(iso);render();const a=itemsForDate(iso),o=a.filter(e=>!e.done),late=iso===todayIso()?state.events.filter(e=>!e.done&&e.date<iso).length:0;
    const n=o.length,w=n%10===1&&n%100!==11?'дело':n%10>1&&n%10<5&&(n%100<10||n%100>20)?'дела':'дел';
    say(cap(nice(iso))+(n?`: ${n} ${w}. `+o.map(e=>(e.time?`В ${e.time.replace(/^0/,'')} `:'')+e.title).join('. ')+'.':a.length?': всё сделано.':': ничего не запланировано.')+(late?` С прошлых дней не закрыто: ${late}.`:''))}
  function review(){const t=todayIso(),q=itemsForDate(t).filter(e=>!e.done).map(e=>e.id),all=itemsForDate(t).length;let ok=0,mv=0;goTo(t);render();
    if(!q.length)return say(all?'Всё на сегодня сделано. Отличный день.':'На сегодня ничего не было.');
    const before=JSON.stringify(state),next=()=>{const e=state.events.find(x=>x.id===q[0]);if(!e){if(q.length){q.shift();return next()}undo=before;return say(`Итог: сделал ${ok}, перенёс ${mv}.`)}
      question(`${e.title}. Сделал?`,c=>{
        if(c.do==='yes'||c.do==='done'){change(()=>e.done=true);ok++}
        else if(c.do==='no'||(c.do==='move'&&!c.all)||(c.do==='add'&&!c.title&&c.date)){const d=new Date();d.setDate(d.getDate()+1);change(()=>{e.date=c.date||vIso(d);if(c.time)e.time=c.time});mv++}
        else if(c.do==='stop'){undo=before;say(`Остановился. Сделал ${ok}, перенёс ${mv}.`);return true}
        else if(c.do!=='skip'){question(`Не понял. ${e.title}: да, нет или дальше?`,ask0);return true}
        q.shift();next();return true});const ask0=ask};
    next()}
  function run(text){
    show(text);if($('#syncStatus').textContent==='синхр…')return say('План ещё загружается. Повтори через пару секунд.');
    const c=parseVoice(text);if(ask){const h=ask;ask=null;if(h(c))return}
    if(c.do==='plan')return plan(c.date);
    if(c.do==='review')return review();
    if(c.do==='undo'){if(!undo)return say('Возвращать нечего.');state=JSON.parse(undo);undo=null;queueSave();render();return say('Вернул как было.')}
    if(c.do==='add'){if(!c.title)return say('Что записать? Скажи целиком, например: добавь встречу с Рустамом завтра в десять.');
      let date=c.date||todayIso();if(!c.date&&c.time&&c.time<vTime(new Date().getHours(),new Date().getMinutes())){const d=new Date();d.setDate(d.getDate()+1);date=vIso(d)}
      change(()=>{state.events.push({id:uid(),title:cap(c.title),date,time:c.time||'',notes:'',type:c.type,done:false});goTo(date)});return say(`Записал: ${c.title}, ${nice(date)}${at(c.time)}.`)}
    if(c.do==='remind'){if(!c.title)return say('О чём напомнить?');const n=new Date();let d=new Date((c.date||todayIso())+'T'+(c.time||'09:00'));if(!c.date&&d<=n)d.setDate(d.getDate()+1);
      if(d<=n)return say('Это время уже прошло. Скажи другое.');
      change(()=>state.reminders.push({id:uid(),title:cap(c.title),datetime:d.toISOString(),notified:false}));if(window.Notification&&Notification.permission==='default')Notification.requestPermission();
      return say(`Напомню ${nice(vIso(d))}${at(vTime(d.getHours(),d.getMinutes()))}: ${c.title}. Планер должен быть открыт.`)}
    if(c.do==='move'){if(!c.date&&!c.time)return say('На когда перенести? Скажи целиком, например: перенеси Рустама на четверг.');
      if(c.all){const a=itemsForDate(todayIso()).filter(e=>!e.done);if(!c.date)return say('На какой день перенести всё?');if(!a.length)return say('На сегодня переносить нечего.');change(()=>{a.forEach(e=>e.date=c.date);goTo(c.date)});return say(`Перенёс всё, дел: ${a.length}, на ${nice(c.date)}.`)}
      return pick(c.title,open_(),e=>{change(()=>{if(c.date)e.date=c.date;if(c.time)e.time=c.time;goTo(e.date)});say(`Перенёс: ${e.title}, ${nice(e.date)}${at(e.time)}.`)})}
    if(c.do==='done')return pick(c.title,open_(),e=>{change(()=>e.done=true);say(`Готово: ${e.title}.`)});
    if(c.do==='delete')return pick(c.title,open_().filter(e=>!c.date||e.date===c.date),e=>question(`Удалить «${e.title}», ${nice(e.date)}?`,a=>{if(a.do==='yes'){change(()=>state.events=state.events.filter(x=>x.id!==e.id));say('Удалил.')}else say('Оставил.');return true}));
    if(['stop','no','yes','skip','pick'].includes(c.do))return say('Хорошо.');
    say('Не понял. Можно сказать: добавь, перенеси, готово, удали, напомни или что у меня сегодня.')}
  $('#vOpen').onclick=()=>{$('#vPan').hidden=false;ask=null;show('','Говори');if(syn){syn.resume();syn.speak(new SpeechSynthesisUtterance(''))}listen()};
  $('#vX').onclick=()=>{stop();turn++;syn?.cancel();ask=null;$('#vPan').hidden=true};
  $('#vMic').onclick=()=>rec?rec.stop():listen();
  $('#vForm').onsubmit=e=>{e.preventDefault();const t=$('#vText').value.trim();$('#vText').value='';if(t){stop();run(t)}};
  $('.vchips').onclick=e=>{const t=e.target.dataset.t;if(t){stop();ask=null;run(t)}};
})()}

// Studio adapter: original music state remains the single clock.
const Studio = (()=>{
  let ready=false, selected=0, lastLine=null, base={}, defaults={}, edits=new Map(), controls={};
  const presets={
    // 테마 목록에 이 순서대로 보여요
    punchline:{name:'펀치라인',font:'Gasoek One',weight:400,size:120,color:'#f3f1ea',textEffect:'solid',entrance:'compression',enterTime:1.1,exit:'fade',exitTime:.7,motion:'shake',intensity:10,experimental:'word focus',spacing:4,bg:'gradient',bgColor:'#0a0a0a',bg2:'#151313',bg3:'#4c130d'},
    techno:{name:'테크노 클럽',font:'느좋체',weight:700,size:104,color:'#d8ff3c',textEffect:'rgb split',accent:'#00c8ff',stroke:1,entrance:'unfold',enterTime:.9,exit:'unfold',exitTime:.7,motion:'flicker',intensity:12,experimental:'slice',slices:12,bg:'moire',bgColor:'#070707',bg2:'#2d4a06',bg3:'#103236',bgSpeed:1},
    red_christmas:{name:'레드 크리스마스',font:'어비 베이비체',weight:400,size:86,color:'#fff4e2',textEffect:'glow',accent:'#ffd7a0',stroke:3,entrance:'slide up',enterTime:1.5,exit:'blur',exitTime:1.1,motion:'float',intensity:10,bg:'airbrush',bgColor:'#6b0a16',bg2:'#b3142b',bg3:'#8c0d1f',bgSpeed:.35,snow:true,snowAmount:45},
    lofi:{name:'감성 로파이',font:'둥근모꼴',weight:400,size:38,color:'#2d2a24',textEffect:'solid',align:'left',posX:10,posY:84,entrance:'typewriter',enterTime:2,exit:'fade',exitTime:.8,motion:'flicker',intensity:10,bg:'airbrush',bgColor:'#e8e0cf',bg2:'#eaa266',bg3:'#a9b8a2',bgSpeed:.5},
    singalong:{name:'떼창',font:'페이퍼로지',weight:700,size:92,color:'#f2f0ea',textEffect:'solid',entrance:'fade',enterTime:1,exit:'fade',exitTime:.8,experimental:'scroll',copies:7,spacing:4,speed:.9,bg:'halftone wave',bgColor:'#121212',bg2:'#262626',bgSpeed:.6},
    summer_pool:{name:'썸머 풀',font:'Bagel Fat One',weight:400,size:120,color:'#ffffff',textEffect:'solid',entrance:'pop',enterTime:1,exit:'blur',exitTime:.9,experimental:'character wave',intensity:16,spacing:0,bg:'moire',bgColor:'#1aa7c9',bg2:'#7fe0ee',bg3:'#c9f6fb',bgSpeed:.6},
    dawn:{name:'새벽 감성',font:'HS활공굴림',weight:300,size:64,color:'#e8edff',textEffect:'glow',accent:'#bccbff',stroke:3,letterSpacing:2,posY:50,entrance:'mask',enterTime:1.2,exit:'fade',exitTime:.9,motion:'breathing',intensity:30,speed:.8,showNext:false,bg:'bokeh',bgColor:'#0b1230',bg2:'#26305e',bg3:'#3a2f5c',bgSpeed:.6},
    concert_led:{name:'콘서트 LED',font:'페이퍼로지',weight:700,size:130,color:'#ffffff',textEffect:'solid',entrance:'compression',enterTime:.9,exit:'fade',exitTime:.7,bassOn:true,bassAmt:70,bg:'halftone wave',bgColor:'#0a0610',bg2:'#d8128a',bgSpeed:1.2},
    type:{name:'키네틱 타이포',font:'떡상체',weight:400,size:112,color:'#242520',textEffect:'solid',entrance:'slide up',enterTime:.6,exit:'slide up',exitTime:.5,motion:'bounce',intensity:55,experimental:'stretch',speed:1.4,bg:'solid',bgColor:'#e9e5dc'},
    breakup_ballad:{name:'이별 감성',font:'나눔명조',weight:400,size:48,color:'#eef1f4',textEffect:'solid',align:'left',posX:10,posY:78,entrance:'blur',enterTime:1.8,exit:'blur',exitTime:1.2,bg:'ribbed light',bgColor:'#1b232d',bg2:'#b9803d',bg3:'#56687c',bgSpeed:.3},
    print:{name:'흑백 반복',font:'Black Han Sans',weight:400,size:96,color:'#f1eee8',textEffect:'solid',stroke:2,entrance:'fade',enterTime:.6,exit:'fade',exitTime:.5,experimental:'fill & outline',copies:5,spacing:6,speed:1.2,bg:'solid',bgColor:'#181918'},
    karaoke:{name:'노래방',font:'Black Han Sans',weight:400,size:64,color:'#ff4fa3',textEffect:'solid',posY:70,entrance:'fade',enterTime:.5,exit:'fade',exitTime:.4,experimental:'none',orientation:'horizontal',letterSpacing:0,align:'center',display:'fill',showNext:true,bg:'gradient',bgColor:'#061a6e',bg2:'#1238b8',bg3:'#3a1a8c'}
  };
  const listPresets=()=>Object.entries(presets).map(([key,value])=>({key,name:value.name}));
  const globalKeys=new Set(['palette','lyricOffset']);
  const snap=()=>Object.fromEntries(Object.entries(S).filter(([k])=>!globalKeys.has(k)));
  const getStyle=i=>({...base,...(edits.get(i)||{})});
  const weightOptions=font=>FONTS.find(f=>f.name===font)?.weights||[400];
  const fontLoadsInFlight=new Map(),fontLoadsComplete=new Set();
  function lyricGlyphs(){
    return Array.from(new Set((lyrics||[]).flatMap(line=>Array.from(line.text||'').filter(ch=>!/\s/.test(ch))))).sort().join('')||'가나다 ABC';
  }
  function loadFontFaces(family=S.font,weight=S.weight,glyphs=lyricGlyphs()){
    if(!family||!document.fonts?.load)return Promise.resolve(false);
    const glyphSet=Array.from(new Set(Array.from(glyphs||'').filter(ch=>!/\s/.test(ch)))).sort().join('')||'가나다 ABC';
    const key=JSON.stringify([family,Number(weight)||400,glyphSet]);
    if(fontLoadsComplete.has(key))return Promise.resolve(true);
    if(fontLoadsInFlight.has(key))return fontLoadsInFlight.get(key);
    const request=Promise.resolve().then(()=>document.fonts.load(`${Number(weight)||400} 24px "${family}"`,glyphSet))
      .then(faces=>{
        if(!faces.length){console.warn(`Font face unavailable: ${family} ${weight}`);return false;}
        fontLoadsComplete.add(key);return true;
      })
      .catch(error=>{console.warn(`Font load failed: ${family} ${weight}`,error);return false;})
      .finally(()=>fontLoadsInFlight.delete(key));
    fontLoadsInFlight.set(key,request);
    return request;
  }
  function preloadLineFonts(){
  const seen=new Set();
  for(let i=0;i<lyrics.length;i++){
    const s=getStyle(i),k=s.font+'|'+s.weight;
    if(!seen.has(k)){seen.add(k);loadFontFaces(s.font,s.weight);}
  }
}
  function normalize(){
    const weights=weightOptions(S.font), el=$('weight');
    S.weight=Number(S.weight); if(!weights.includes(S.weight)) S.weight=weights[weights.length-1];
    if(el && [...el.options].map(o=>+o.value).join()!==weights.join()) el.replaceChildren(...weights.map(w=>new Option(w,w)));
    if(el)el.value=S.weight;
    if(S.experimental!=='none'||S.orientation==='vertical')for(const k of ['entrance','exit'])if(['stagger','tracking'].includes(S[k])){S[k]='none';if($(k))$(k).value='none';}
    if(S.motion==='scale')S.motion='pulse';
    if(S.display==='fill' && (S.experimental!=='none'||S.textEffect!=='solid'||S.orientation!=='horizontal'||S.letterSpacing!==0||S.align!=='center'||S.entrance==='stagger'||S.exit==='stagger'||S.entrance==='tracking'||S.exit==='tracking')){S.display='whole';if($('display'))$('display').value='whole';}
    if(!['whole','fill'].includes(S.display)) S.display='whole';
  }
  // 편집 범위가 '여러 문장' / '전체 문장'이면 그 범위를, '현재 문장'이면 null
  function scopeRange(){
    const sc=$('scope')?.value||'line';
    if(sc==='all')return {lo:0,hi:lyrics.length-1,all:true};
    if(sc==='range'){const a=+$('rangeStart').value,b=+$('rangeEnd').value;return {lo:Math.min(a,b),hi:Math.max(a,b),all:false};}
    return null;
  }
  // propagate=true(사용자가 칸을 직접 바꿨을 때): 편집 범위가 여러 문장/전체 문장이면 '바뀐 항목만' 범위 안 모든 문장에 바로 적용해요.
  // (각 문장의 나머지 스타일은 그대로 두기 때문에, 문장마다 다른 폰트·색은 유지돼요)
  function commit(propagate){
    if(!ready||selected<0)return;
    normalize();
    const prev=edits.get(selected)||getStyle(selected),next=snap();
    edits.set(selected,next);
    if(!propagate)return;
    const r=scopeRange();
    if(!r)return;
    const changed={};
    for(const k of Object.keys(next))if(prev[k]!==next[k])changed[k]=next[k];
    if(!Object.keys(changed).length)return;
    for(let i=r.lo;i<=r.hi;i++)if(i!==selected)edits.set(i,{...getStyle(i),...changed});
    if(r.all)Object.assign(base,changed);
    if('font' in changed||'weight' in changed)preloadLineFonts();
    const st=$('scopeStatus');
    if(st)st.textContent=`${r.lo+1}–${r.hi+1}번 문장(${r.hi-r.lo+1}개)에 함께 적용했어요.`;
  }
  function refresh(){
    if(!ready)return;
    normalize();
    const show=(key,v)=>{if(controls[key])controls[key].parentElement.hidden=!v};
    show('stroke',!['solid','gradient'].includes(S.textEffect)); show('accent',!['solid','hollow'].includes(S.textEffect));
    show('enterTime',S.entrance!=='none');show('exitTime',S.exit!=='none');
    const exp=S.experimental;
    for(const id of ['entrance','exit'])for(const opt of $(id).options)if(['stagger','tracking'].includes(opt.value))opt.disabled=exp!=='none'||S.orientation==='vertical';
    show('copies',['echo','scroll','cylinder','fill & outline','repetition'].includes(exp));
    show('slices',['warp','slice'].includes(exp));
    show('spacing',['echo','scroll','repetition','fill & outline','word split','word focus','character wave','grid','vertical'].includes(exp));
    for(const key of ['orientation','letterSpacing'])show(key,exp==='none');
    const photo=S.bg==='image';const legacy=['night','led','tv','palette'].includes(S.bg);
    show('bgColor',!legacy && (!photo||!S.imageId||['duotone','dither'].includes(S.imageEffect)));
    show('bg2',!legacy && S.bg!=='solid'&&(!photo||['duotone','dither'].includes(S.imageEffect)));
    show('bg3',['gradient','airbrush','color flow','moire','ribbed light','light & shadow','bokeh'].includes(S.bg));
    show('bgSpeed',!legacy&&!['solid','gradient'].includes(S.bg));
    for(const k of ['imageEffect','imageMotion','imageZoom','imageX','imageY'])show(k,photo);
    show('imageStrength',photo&&S.imageEffect!=='none');$('uploadArea').hidden=!photo;
    show('bassAmt',S.bassOn);show('vizColor',S.viz!=='none');show('vizSens',S.viz!=='none');
    for(const el of Object.values(controls)) if(el.type==='range')el.parentElement.querySelector('output').textContent=el.value;
    $('fillHint').hidden=S.display!=='fill';
  }
  function field(parent,key,label,values){
    const l=document.createElement('label');l.dataset.key=key;
    const title=document.createElement('span');title.className='controlname';title.textContent=label;l.append(title);
    let el;if(Array.isArray(values)){el=document.createElement('select');for(const v of values){const a=Array.isArray(v)?v:[v,v];el.add(new Option(a[1],a[0]));}}else{el=document.createElement('input');el.type=values.type||'range';if(el.type==='range'){Object.assign(el,{min:values.min,max:values.max,step:values.step||1});title.append(document.createElement('output'));}}
    el.id=key;l.append(el);parent.append(l);controls[key]=el;
    if(el.type==='checkbox'){l.classList.add('check');l.prepend(el);}
    if(key==='experimental')el.addEventListener('input',()=>{if(el.value==='slice')S.slices=12;else if(el.value==='warp')S.slices=90;if($('slices'))$('slices').value=S.slices;});
    if(key==='display')el.addEventListener('input',()=>{if(el.value==='fill'){Object.assign(S,{experimental:'none',orientation:'horizontal',textEffect:'solid',letterSpacing:0,align:'center',entrance:'none',exit:'none'});for(const k of ['experimental','orientation','textEffect','letterSpacing','align','entrance','exit'])if($(k))$(k).value=S[k];}});
  }
  function advanced(parent,title='세부 설정'){const d=document.createElement('details'),sum=document.createElement('summary');sum.textContent=title;d.append(sum);parent.append(d);return d;}
  function build(){const t=$('typeControls'),m=$('motionControls'),b=$('bgControls'),r=(min,max,step=1)=>({min,max,step}),col={type:'color'};
    const f = advanced(t);
    field(t, 'font', '글씨체', FONTS.map(f=>[f.name,f.label]));
    field(t, 'color', '글자색', col);
    field(t, 'accent', '강조색', col);
    field(t, 'size', '글자 크기', r(22, 210));
    field(t, 'textEffect', '텍스트 효과', [['solid', 'Solid'], ['hollow', 'Hollow'], ['outline', 'Outline'], ['shadow', 'Shadow'], ['offset shadow', 'Offset Shadow'], ['glow', 'Glow'], ['gradient', 'Gradient'], ['rgb split', 'RGB Split'], ['highlight', 'Highlight'], ['extrusion', 'Extrusion']]);
    t.append(f);
    field(f, 'weight', '글자 굵기', [[400,'400'],[500,'500'],[700,'700']]);
    field(f, 'stroke', '효과 두께 / 강도', r(1, 12));
    field(f, 'letterSpacing', '자간', r(-5, 30));
    field(f, 'posX', '가로 위치 (%)', r(10, 90));
    field(f, 'posY', '세로 위치 (%)', r(10, 90));
    field(f, 'align', '정렬', [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]);
    field(f, 'orientation', '글자 방향', [['horizontal', '가로쓰기'], ['vertical', '세로쓰기']]);
    const phases = [['none', 'None'], ['fade', 'Fade'], ['slide up', 'Slide Up'], ['slide side', 'Slide Side'], ['pop', 'Pop'], ['blur', 'Blur'], ['mask', 'Mask'], ['unfold', 'Unfold / Fold'], ['typewriter', 'Typewriter'], ['stagger', 'Stagger'], ['tracking', 'Tracking'], ['compression', 'Compression']];
    field(m, 'entrance', '등장 모션', phases);
    field(m, 'exit', '퇴장 모션', phases);
    field(m, 'motion', '지속 모션', [['none', 'None'], ['shake', 'Shake'], ['rotate', 'Rotate'], ['pulse', 'Pulse'], ['float', 'Float'], ['bounce', 'Bounce'], ['swing', 'Swing'], ['orbit', 'Orbit'], ['breathing', 'Breathing'], ['flicker','Flicker']]);
    field(m, 'experimental', '실험적 모션', [['none', 'None'], ['stretch', 'Stretch'], ['echo', 'Echo'], ['warp', 'Warp'], ['slice', 'Slice'], ['mask', 'Mask'], ['word split', 'Word Split'], ['scroll', 'Scroll'], ['character wave', 'Character Wave'], ['cylinder', 'Cylinder'], ['fill & outline', 'Fill & Outline'], ['grid', 'Grid'], ['circular', 'Circular'], ['repetition', 'Repetition'], ['word focus', 'Word Focus'], ['vertical', 'Vertical']]);
    let ma = advanced(m, '시간 · 강도 · 세부 설정');
    field(ma, 'enterTime', '등장 시간 (초)', r(.1, 3, .05));
    field(ma, 'exitTime', '퇴장 시간 (초)', r(.1, 3, .05));
    field(ma, 'motionSeconds', '모션 지속 시간 (초, 0 = 구간 전체)', r(0, 12, .25));
    field(ma, 'speed', '모션 속도', r(0, 3, .05));
    field(ma, 'intensity', '모션 강도 (%)', r(0, 100));
    field(ma, 'copies', '반복 개수', r(2, 14));
    field(ma, 'slices', '분할 개수', r(2, 120));
    field(ma, 'spacing', '간격', r(0, 50));
    field(ma,'display','가사 표시 방식',[['whole','기본'],['fill','Karaoke Fill']]);
    field(ma,'showNext','다음 가사 미리보기',{type:'checkbox'});
    field(ma,'bassOn','저음 반응',{type:'checkbox'});
    field(ma,'bassAmt','저음 반응 강도',r(0,100));
    field(ma,'viz','비주얼라이저',[['none','None'],['bars','Bars'],['wave','Wave']]);
    field(ma,'vizColor','비주얼라이저 색',col);
    field(ma,'vizSens','비주얼라이저 민감도',r(0,100));
    field(b, 'bg', '배경 종류', [['solid', 'Solid'], ['gradient', 'Gradient'], ['airbrush', 'Airbrush'], ['color flow', 'Color Flow'], ['moire', 'Wave / Moiré'], ['halftone wave', 'Halftone Wave'], ['ribbed light', 'Ribbed Light'], ['light & shadow', 'Light & Shadow'], ['bokeh', 'Bokeh / 빛망울'], ['image', 'Image'], ['night','City Night'], ['led','Neon Glow'], ['tv','CRT'], ['palette','Palette']]);
    field(b, 'bgColor', '배경색 1', col);
    field(b, 'bg2', '배경색 2', col);
    field(b, 'bg3', '배경색 3', col);
    field(b, 'imageEffect', '이미지 효과', [['none', 'Original'], ['monochrome', 'Monochrome'], ['duotone', 'Duotone'], ['threshold', 'Threshold'], ['negative', 'Negative'], ['blur', 'Blur'], ['dither', 'Dither']]);
    field(b, 'imageMotion', '이미지 모션', [['none', 'None'], ['zoom', 'Zoom'], ['pan', 'Pan'], ['punch', 'Punch Zoom'], ['float', 'Float'], ['shake', 'Shake']]);
    let ba = advanced(b);
    field(ba, 'bgSpeed', '배경 / 이미지 속도', r(0, 3, .05));
    field(ba, 'imageStrength', '이미지 효과 강도 (%)', r(0, 100));
    field(ba, 'imageZoom', '이미지 확대 (%)', r(100, 200));
    field(ba, 'imageX', '이미지 가로 위치 (%)', r(0, 100));
    field(ba, 'imageY', '이미지 세로 위치 (%)', r(0, 100));

  }
  function pause(){if(audioSource==='youtube'&&ytReady&&ytPlayer)ytPlayer.pauseVideo();if(audioSource==='local'&&audio)audio.pause();playing=false;$('playBtn').textContent='재생';}
  function updateYouTubeSyncControl(){
    const slider=$('ytLyricSyncOffset'),value=$('ytLyricSyncValue'),reset=$('ytLyricSyncReset');
    if(!slider||!value||!reset)return;
    const enabled=audioSource==='youtube'&&!!selectedVideoId&&typeof YouTubeLyricSync!=='undefined';
    slider.disabled=!enabled;reset.disabled=!enabled;
    const offset=enabled?YouTubeLyricSync.getOffset(selectedVideoId):0;
    slider.value=offset;
    value.textContent=`${offset>=0?'+':''}${offset.toFixed(1)} s`;
  }
  function seekTime(seconds){t=Math.max(0,Math.min(duration(),seconds));if(audioSource==='youtube'&&ytReady&&ytPlayer&&selectedVideoId)ytPlayer.seekTo(t,true);if(audioSource==='local'&&audio)audio.currentTime=t;updateBar();}
  function select(i,jump=true){if(!lyrics.length)return;selected=Math.max(0,Math.min(lyrics.length-1,i));Object.assign(S,getStyle(selected));syncUI();if(jump){pause();const start=lyrics[selected].at-(S.lyricOffset||0),span=Math.max(.001,(lyrics[selected+1]?.at??duration())-lyrics[selected].at);seekTime(start+Math.min(.8,span/2));lastLine=currentLine().idx;}updateTimeline();}
  function resetLyrics(){edits.clear();lastLine=null;selected=0;if(ready){Object.assign(S,base);syncUI();buildTimeline();}}
  function buildTimeline(){for(const id of ['segment','rangeStart','rangeEnd'])$(id).replaceChildren(...lyrics.map((l,i)=>new Option(`${fmt(l.at)} · ${l.text||'(간주)'}`,i)));$('rangeEnd').value=lyrics.length-1;const box=$('timeline');box.replaceChildren(...lyrics.map((l,i)=>{const btn=document.createElement('button');btn.type='button';btn.textContent=`${fmt(l.at)} ${l.text||'간주'}`;btn.title=btn.textContent;btn.onclick=()=>select(i);btn.dataset.index=i;btn.style.flexGrow=Math.max(.5,(lyrics[i+1]?.at??duration())-l.at);return btn}));updateTimeline();}
  function updateTimeline(){if(!ready)return;const scope=$('scope').value,lo=Math.min(+$('rangeStart').value,+$('rangeEnd').value),hi=Math.max(+$('rangeStart').value,+$('rangeEnd').value);$('segment').value=selected;$('rangeControls').hidden=scope!=='range';$('applyAll').hidden=scope==='line';$('scopeLabel').textContent=scope==='all'?'전체 문장':scope==='range'?`${lo+1}–${hi+1}번 문장`:'현재 문장';$('segmentLabel').textContent=`${selected+1} / ${lyrics.length}`;for(const el of $('timeline').children){const i=+el.dataset.index;el.classList.toggle('active',i===selected);el.classList.toggle('inrange',scope==='all'||scope==='range'&&i>=lo&&i<=hi);}}
  function follow(i){if(!ready||i===lastLine)return;lastLine=i;if(i>=0&&i!==selected)select(i,false);}
  function applyTheme(th){pause();Object.assign(S,defaults,th,{speed:Math.min(3,(th.speed||3)/3),experimental:'none',textEffect:'solid',orientation:'horizontal',letterSpacing:0,entrance:th.display==='fill'?'none':th.display==='fade'?'fade':'none',exit:'none'});normalize();}
  function applyPreset(key){
    const preset=presets[key];if(!preset)return null;
    pause();
    const settings={...preset};delete settings.name;
    const compatible={...defaults,...settings};
    if(key==='karaoke')Object.assign(compatible,{experimental:'none',textEffect:'solid',orientation:'horizontal',letterSpacing:0,align:'center'});
    Object.assign(S,compatible);normalize();
    const applied=snap();

    // 편집 범위를 그대로 따라요: 현재 문장 / 여러 문장 / 전체 문장
    const scope=$('scope')?.value||'line';
    let lo=selected,hi=selected;
    if(scope==='all'){lo=0;hi=lyrics.length-1;}
    else if(scope==='range'){const a=+$('rangeStart').value,b=+$('rangeEnd').value;lo=Math.min(a,b);hi=Math.max(a,b);}
    for(let i=lo;i<=hi;i++)edits.set(i,{...applied});
    if(scope==='all')base={...applied};

    // 보고 있는 문장이 범위 밖이면, 그 문장은 원래 스타일로 되돌려요
    if(selected<lo||selected>hi)Object.assign(S,getStyle(selected));

    syncUI();refresh();updateTimeline();
    preloadLineFonts();
    return {themed:hi-lo+1};
  }
  function render(ctx,ln){const style=getStyle(ln.idx);const a={...style,fg:style.color,x:style.posX,y:style.posY,bg1:style.bgColor,basic:style.motion};
    if(['night','led','tv','palette'].includes(style.bg)){const saved=snap();Object.assign(S,style);try{drawBackground(ctx);}finally{Object.assign(S,saved);}}else AssetEngine.drawBackground(ctx,a,ln.localTime,ln.span);
    if(style.snow)AssetEngine.drawSnow(ctx,t,style.snowAmount);
    if(style.viz!=='none'){const saved=snap();Object.assign(S,style);try{drawViz(ctx);}finally{Object.assign(S,saved);}}
    const bassScale=style.bassOn?1+bass*style.bassAmt/100*.22:1;
    AssetEngine.drawType(ctx,a,ln.text,ln.localTime,ln.span,{karaoke:style.display==='fill',fill:ln.fill},bassScale);
    if(style.showNext&&ln.next){ctx.save();ctx.font=`${style.weight} ${Math.round(style.size*.48)}px "${style.font}", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffffbb';ctx.shadowColor='#000';ctx.shadowBlur=5;ctx.fillText(ln.next,W/2,Math.min(H-35,H*style.posY/100+style.size*.8+30),W*.92);ctx.restore();}
  }
  function init(){build();buildFontOptions();buildThemeButtons();bindControls();bindActions();normalize();base=snap();defaults={...base};ready=true;syncUI();buildTimeline();
    document.querySelectorAll('.tabs button').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===btn));document.querySelectorAll('.panel').forEach(x=>x.hidden=x.id!=='panel-'+btn.dataset.tab)});
    $('segment').onchange=e=>select(+e.target.value);$('prev').onclick=()=>select(selected-1);$('next').onclick=()=>select(selected+1);
    for(const id of ['scope','rangeStart','rangeEnd'])$(id).onchange=updateTimeline;
    $('ytLyricSyncOffset').addEventListener('input',e=>{
      if(audioSource!=='youtube'||!selectedVideoId||typeof YouTubeLyricSync==='undefined')return;
      const offset=YouTubeLyricSync.setOffset(selectedVideoId,e.target.value);
      $('ytLyricSyncValue').textContent=`${offset>=0?'+':''}${offset.toFixed(1)} s`;
    });
    $('ytLyricSyncReset').onclick=()=>{
      if(audioSource!=='youtube'||!selectedVideoId||typeof YouTubeLyricSync==='undefined')return;
      YouTubeLyricSync.reset(selectedVideoId);
      updateYouTubeSyncControl();
    };
    updateYouTubeSyncControl();
    // '편집 범위 초기화': 여러 문장/전체 문장 범위 안 모든 문장을 처음 기본 세팅으로 (id는 레이아웃 때문에 applyAll 그대로)
    $('applyAll').onclick=()=>{const r=scopeRange();if(!r)return;pause();for(let i=r.lo;i<=r.hi;i++)edits.set(i,{...defaults});if(r.all)base={...defaults};Object.assign(S,getStyle(selected));syncUI();preloadLineFonts();updateTimeline();$('scopeStatus').textContent=`${r.lo+1}–${r.hi+1}번 문장(${r.hi-r.lo+1}개)을 처음 기본 세팅으로 되돌렸어요.`;};
    $('reset').onclick=()=>{pause();Object.assign(S,defaults);syncUI();preloadLineFonts();$('scopeStatus').textContent='현재 문장을 처음 기본 세팅으로 되돌렸어요.';};
    $('upload').onchange=e=>{const file=e.target.files[0];if(!file)return;const target=selected,url=URL.createObjectURL(file),im=new Image();im.onload=()=>{const id=AssetEngine.addImage(im);edits.set(target,{...getStyle(target),imageId:id,bg:'image'});if(selected===target){S.imageId=id;S.bg='image';syncUI();}$('uploadMsg').textContent=file.name;URL.revokeObjectURL(url)};im.onerror=()=>{$('uploadMsg').textContent='이미지를 열 수 없습니다.';URL.revokeObjectURL(url)};im.src=url;};
    $('preset').onchange=e=>{pause();const presets={clean:{experimental:'none',textEffect:'solid',bg:'solid',font:'IBM Plex Sans KR',weight:700,color:'#242520',bgColor:'#e9e5dc',motion:'none'},type:{experimental:'stretch',textEffect:'solid',bg:'solid',font:'Black Han Sans',color:'#242520',bgColor:'#e9e5dc',motion:'none'},dream:{experimental:'echo',textEffect:'solid',bg:'airbrush',font:'Gowun Batang',color:'#fff3ef',bgColor:'#45466d',bg2:'#9b779b',bg3:'#d9a1a4',motion:'float',intensity:35,copies:4,spacing:8},print:{experimental:'fill & outline',textEffect:'solid',bg:'solid',font:'Black Han Sans',color:'#f1eee8',bgColor:'#181918',motion:'none',copies:4,spacing:14}};if(presets[e.target.value]){Object.assign(S,defaults,presets[e.target.value],{display:'whole',showNext:false});syncUI();}e.target.value='';};
    function screen(editor){$('setupScreen').hidden=editor;$('editorScreen').hidden=!editor;$('playerDock').hidden=audioSource!=='youtube';}
    $('enterEditor').onclick=()=>{screen(true);if(!playing)select(Math.max(0,currentLine().idx));};$('backSetup').onclick=()=>screen(false);
    $('sampleBtn').onclick=()=>{pause();pendingVideoId=null;if(audio)releaseAudio();audioSource='sample';updateYouTubeSyncControl();lyrics=SAMPLE_LYRICS;customLyrics=false;t=0;resetLyrics();screen(true);select(0);};
    $('ytDirect').onclick=()=>{const raw=$('ytUrl').value.trim();let id=raw;try{const u=new URL(raw);if(['youtu.be','www.youtu.be'].includes(u.hostname))id=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname))id=u.searchParams.get('v')||u.pathname.split('/')[2];else id='';}catch(e){}if(!/^[\w-]{11}$/.test(id)){setYt('올바른 YouTube 링크 또는 영상 ID를 입력해 주세요.');return;}selectYouTubeVideo(id,id);};
    $('ytKey').addEventListener('input',()=>{$('keyHint').textContent='현재 탭에서만 사용하는 키입니다. 저장하지 않습니다.';});
    loadFontFaces();
  }
  return {init,normalize,commit,refresh,resetLyrics,follow,render,applyTheme,applyPreset,pause,listPresets,loadFontFaces,updateYouTubeSyncControl};
})();
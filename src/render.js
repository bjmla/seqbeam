(function (root) {
  'use strict';
  const ink = '#2d3142', accent = '#bf4520', paper = '#f5f5f5';
  const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const pad = n => String(n).padStart(2, '0');

  const objects = typeof module==='object' ? require('./objects') : root.BeamObjects;

  function symbol({id, name, actor}) {
    const key = id + ' ' + name;
    if (/\bSeqbeam\b/i.test(key)) return 'route';
    if (/\bGitHub\b/i.test(key)) return 'globe';
    if (/\bEditor\b|编辑器/i.test(key)) return 'editor';
    if (/\bRenderer\b|渲染器/i.test(key)) return 'chip';
    if (actor || /user|person|用户|买家/i.test(key)) return 'person';
    if (/database|db\b|sql|数据库|stock|库存/i.test(key)) return 'store';
    if (/cache|redis|缓存/i.test(key)) return 'cache';
    if (/route|dispatch|gateway|网关|路由|分发/i.test(key)) return 'route';
    if (/http|wsgi|network|网络/i.test(key)) return 'globe';
    if (/sensor|传感器|检测仪/i.test(key)) return 'monitor';
    if (/motor|电机|马达/i.test(key)) return 'motor';
    if (/web|client|browser|\bapp\b|客户端|前端|应用|界面/i.test(key)) return 'screen';
    if (/agent|llm|model|controller|模型|控制器|处理器/i.test(key)) return 'chip';
    if (/api|server|service|服务|pay|支付/i.test(key)) return 'server';
    return 'box';
  }


  const orange='#ef632b', muted='#596d84';
  const round = n => Number(n.toFixed(5));
  // A deterministic width estimate for the CLI. Break at word boundaries
  // before shrinking the type, including for mixed English and Chinese labels.
  const units = text => Array.from(text).reduce((w,c)=>w+
    (/[^\x00-\x7f]|[MW@%]/.test(c)?1.04:/[iIl1. :,|!']/.test(c) ? .36 : .67),0);

  function lines(text, capacity, limit) {
    const chars=Array.from(text);
    const count=Math.min(limit,Math.ceil(units(text)/capacity));
    const out=[];
    for (let n=count;n>1;n--) {
      const target=units(chars.join(''))/n;
      let pos=1, width=units(chars[0]), best=1, score=Infinity;
      for (;pos<chars.length;pos++) {
        const penalty=/[A-Za-z0-9]/.test(chars[pos-1]) && /[A-Za-z0-9]/.test(chars[pos])?3:0;
        const distance=Math.abs(width-target)+penalty;
        if (distance<score) {score=distance;best=pos;}
        if (width>target+4) break;
        width+=units(chars[pos]);
      }
      out.push(chars.splice(0,best).join('').trim());
    }
    return out.concat(chars.join('').trim());
  }

  function label(text,x,y,size,max,attrs='') {
    const actual=Math.max(size*.78,Math.min(size,max/units(text)));
    const fit=actual*units(text)>max+.5?` textLength="${max}" lengthAdjust="spacingAndGlyphs"`:'';
    return `<text x="${x}" y="${y}" font-size="${round(actual)}"${fit} ${attrs}>${esc(text)}</text>`;
  }

  // The active connection is the only high route in view, so return trips
  // and self calls cannot cross old arrows. Horizontal paths join adjacent ports.
  function route(x,end,gap,scale) {
    const dir=Math.sign(end-x);
    const top=Math.round(155-66*scale);
    if (!dir) return `M${x-25} ${top}C${x-113} 4 ${x+113} 4 ${x+25} ${top}`;
    const margin=Math.round(62*scale);
    if (Math.abs(end-x)<gap*1.1 && gap>170)
      return `M${x+dir*margin} 157H${end-dir*(margin+4)}`;
    const h=gap<170 && Math.abs(end-x)<180?33:16;
    return `M${x} ${top}C${x} ${h} ${end} ${h} ${end} ${top}`;
  }

  function caption(m,i,count,from,to) {
    const title=from+(m.from===m.to?' ↻':'  →  '+to);
    const parts=lines(m.text,24,3);
    const fonts=[0,31,24,20];
    const starts=[0,375,357,343];
    const number=label(pad(i+1),37,368,43,65,'font-weight="700"')+
      label('/ '+pad(count),106,365,20,48,`fill="${muted}" font-weight="500"`);
    const text=parts.map((line,j)=>label(line,195,starts[parts.length]+j*(parts.length===2?29:23),
      fonts[parts.length],674,'font-weight="650"')).join('');
    return `<g text-anchor="start">
      ${number}
      <path d="M168 319v67" stroke="#d5dce4" stroke-width="1.5"/>
      <g class="sb-label">
        ${label(title,195,parts.length===3?316:328,19,674,`fill="${accent}" font-weight="600"`)}
        ${text}
      </g>
    </g>`;
  }

  // All tracks are phase-locked to the same loop. No JavaScript is required
  // inside an exported SVG, including the packet's curved trajectory.
  function stylesheet(messages,nodes,seconds,player) {
    const count=messages.length,duration=round(count*seconds);
    const at=t=>round(100*t/count)+'%';
    const track=(name,frames)=>`@keyframes ${name}{${frames.map(([t,values])=>at(t)+'{'+values+'}').join('')}}`;
    const common=`${duration}s linear infinite`;
    const nodeTracks=nodes.map((node,n)=>{
      const frames=[];
      function mark(t,h,c) {
        frames.push([t,`transform:translateY(${h}px);color:${c}`]);
      }
      for (const [i,m] of messages.entries()) {
        const sends=node.id===m.from,receives=node.id===m.to;
        if (!sends && !receives) continue;
        mark(i,0,ink);
        if (sends) {
          mark(i+.12,-7,orange);
          mark(i+.26,-5,orange);
          mark(i+.55,0,ink);
        }
        if (receives) {
          mark(i+.61,0,ink);
          mark(i+.76,-7,orange);
          mark(i+.88,-5,orange);
        }
        mark(i+1,0,ink);
      }
      if (!frames.length) return '';
      // Only the receiver's rotor turns, after the packet arrives.
      let rotor='';
      if (symbol(node)==='motor') {
        const spin=[];
        let turn=0;
        messages.forEach((m,i)=>{
          if(node.id===m.to || node.id===m.from) {
            spin.push([i+(node.id===m.to ? .62 : 0),'transform:rotate('+turn+'deg)']);
            spin.push([i+1,'transform:rotate('+(turn+=180)+'deg)']);
          }
        });
        rotor=track('sbRotor'+n,spin)+`.sb-unit${n} .rotor{animation:sbRotor${n} ${common}}`;
      }
      return track('sbLift'+n,frames)+`.sb-unit${n}{animation:sbLift${n} ${duration}s cubic-bezier(.33,0,.15,1) infinite}`+rotor;
    }).join('\n');
    return `
      @keyframes beamStep { 0% {opacity:1} ${at(1)} {opacity:0} 100% {opacity:0} }
      .beam-frame{opacity:0;animation:beamStep ${duration}s steps(1,end) infinite;animation-delay:var(--delay)}
      ${track('beamTravel',[[0,'offset-distance:0%;opacity:0'],[.09,'offset-distance:0%;opacity:0;animation-timing-function:cubic-bezier(.51,.025,.46,.98)'],[.16,'opacity:1'],[.68,'opacity:1'],[.76,'offset-distance:100%;opacity:0'],[1,'offset-distance:100%;opacity:0']])}
      ${track('sbInk',[[0,'stroke-dashoffset:1000'],[.09,'stroke-dashoffset:1000;animation-timing-function:cubic-bezier(.51,.025,.46,.98)'],[.76,'stroke-dashoffset:0'],[1,'stroke-dashoffset:0']])}
      ${track('sbPulse',[[0,'opacity:0;transform:scale(.55)'],[.62,'opacity:0;transform:scale(.55)'],[.73,'opacity:.88'],[.97,'opacity:0;transform:scale(1.17)'],[1,'opacity:0']])}
      ${track('sbText',[[0,'opacity:1;transform:translateY(4px)'],[.095,'opacity:1;transform:translateY(0)'],[.94,'opacity:1;transform:translateY(0)'],[1,'opacity:.9;transform:translateY(-2px)']])}
      ${track('sbRail',[[0,'opacity:1'],[.9,'opacity:1'],[1,'opacity:.84']])}
      .sb-cube{offset-rotate:0deg;offset-anchor:0 0;offset-position:0 0;animation:beamTravel ${common}}
      .sb-ink{animation:sbInk ${common}}
      .sb-pulse{animation:sbPulse ${common};animation-delay:var(--delay)}
      .sb-label{animation:sbText ${common}}
      .sb-rail{animation:sbRail ${common}}
      .beam-frame *{animation-delay:var(--delay)}
      ${nodeTracks}
      @media(prefers-reduced-motion:reduce){
        .beam-frame *,.sb-figure,.rotor,.sb-pulse{animation:none!important}
        .sb-pulse,.sb-cube{display:none}
        ${player?'':'.beam-frame{animation:none!important}.beam-frame.first{opacity:1}'}
      }`;
  }

  function render({nodes,messages}, {seconds=2,frame=null,player=false}={}) {
    if (!Number.isFinite(seconds) || seconds < .25 || seconds > 10)
      throw new RangeError('Seconds per step must be between 0.25 and 10');
    if (frame!==null && (!Number.isInteger(frame)||!messages[frame])) throw new RangeError('Invalid frame');
    const count=messages.length,animated=frame===null;
    const gap=Math.min(390,Math.floor(890/nodes.length));
    const scale=nodes.length<=2?1.17:nodes.length===3?1.12:nodes.length===6 ? .9 : 1;
    const positions=new Map(nodes.map((n,i)=>[n.id,450+(i-(nodes.length-1)/2)*gap]));
    const x=id=>positions.get(id), name=id=>nodes.find(n=>n.id===id).name;
    const included=animated?messages:[messages[frame]];
    const description=included.map(m=>`${name(m.from)} → ${name(m.to)}: ${m.text}`).join('\n');
    const style=animated?`<style>${stylesheet(messages,nodes,seconds,player)}</style>`:'';
    const items=nodes.map((n,i)=>{
      const parts=lines(n.name,(gap-20)/23,2);
      const names=parts.map((v,j)=>label(v,0,(parts.length===1?254:244)+j*24,parts.length===1?23:19,gap-15,'font-weight="600"')).join('');
      return `<g transform="translate(${x(n.id)} 0)">
        <g transform="translate(0 155) scale(${scale})">
          <ellipse cy="46" cx="4" rx="70" ry="22" fill="url(#sb-shadow)"/>
          <g class="sb-figure sb-unit${i}" color="${ink}">${objects.draw(symbol(n))}</g>
        </g>${names}
      </g>`;
    }).join('');
    const connections=[];
    for(let i=0;i<nodes.length-1;i++) {
      if(gap<=170) break;
      const left=nodes[i].id,right=nodes[i+1].id;
      if(included.some(m=>(m.from===left&&m.to===right)||(m.from===right&&m.to===left)))
        connections.push(`<path d="M${x(left)+Math.round(62*scale)} 157H${x(right)-Math.round(62*scale)}" stroke="#c4cdd7" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>`);
    }
    const ripples=animated?messages.map((m,i)=>
      `<g transform="translate(${x(m.to)} ${155+46*scale}) scale(${scale})"><ellipse class="sb-pulse" style="--delay:${round(i*seconds)}s" rx="61" ry="19" fill="none" stroke="${orange}" stroke-width="2.5" opacity="0"/></g>`).join(''):'';
    const frames=messages.map((m,i)=>{
      if (!animated && i!==frame) return '';
      const a=x(m.from),b=x(m.to),d=route(a,b,gap,scale);
      const dotted=m.dashed?'stroke-dasharray="6 6"':'';
      const motion=animated?`<path class="sb-ink" d="${d}" fill="none" stroke="${orange}" stroke-width="3.5" pathLength="1000" stroke-dasharray="1000 1000" ${m.dashed?'stroke-opacity=".24"':''}/>
        <g class="sb-cube" style="offset-path:path('${d}')" opacity="0">
          <path d="M0-12 11-6V6L0 12-11 6V-6Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
          <path d="M0-12 11-6 0 0-11-6Z" fill="#ffac63"/>
          <path d="M-11-6 0 0V12L-11 6Z" fill="#f66022"/>
          <path d="M11-6 0 0V12L11 6Z" fill="#bd3b10"/>
        </g>`:'';
      return `<g class="beam-frame${i===0?' first':''}" opacity="${animated&&i?0:1}" style="--delay:${round(i*seconds)}s">
        <g class="sb-rail">
          <path d="${d}" fill="none" stroke="${accent}" stroke-width="3" ${dotted} marker-end="url(#sb-tip)"/>
          ${motion}
        </g>
        ${caption(m,i,count,name(m.from),name(m.to))}
        <rect y="414" width="${round(900*(i+1)/count)}" height="6" fill="${accent}"/>
      </g>`;
    }).join('');
    const partitions=messages.slice(1).map((_,i)=>`M${round(900*(i+1)/count)} 414v6`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420" role="img" aria-labelledby="beam-title beam-desc" text-anchor="middle" fill="${ink}" font-family="system-ui, sans-serif">
    <title id="beam-title">${esc(messages[frame??0].text)}</title>
    <desc id="beam-desc">${esc(description)}</desc>
    <defs>
      ${objects.defs}
      <marker id="sb-tip" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1 13 7 1 13 4 7Z" fill="${accent}"/></marker>
      <pattern id="sb-grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1" fill="#d7dee5"/></pattern>
    </defs>
    ${style}
    <rect width="900" height="420" fill="#fff"/>
    <rect width="900" height="292" fill="${paper}"/>
    <rect width="900" height="292" fill="url(#sb-grid)"/>
    <path d="M0 292H900" stroke="#dae0e6"/>
    <rect y="414" width="900" height="6" fill="#e4e9ee"/>
    ${connections.join('')}
    ${ripples}
    ${items}
    ${frames}
    <path d="${partitions}" stroke="white" stroke-width="1.5"/>
  </svg>\n`.replace(/^ +$/gm,'');
  }
  if (typeof module==='object') module.exports={render};
  else root.Sequence.render=render;
})(globalThis);

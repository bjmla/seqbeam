// Orthographic parts share the same 2:1 ground plane. All paint lives in the SVG.
(function(root) {
  'use strict';
  const dark='#273346', edge='#738399', snow='#fafcff';
  const fill=id=>'url(#sb-'+id+')';
  const slab=(y,r,h,top=fill('lid'),front=fill('front'),side=fill('side'),line=edge)=>{
    const b=r/2;
    return `<g transform="translate(0 ${y})" stroke="${line}" stroke-width="1.3" stroke-linejoin="round">
      <path fill="${front}" d="M-${r} 0 0 ${b}v${h}l-${r} -${b}Z"/>
      <path fill="${side}" d="M${r} 0 0 ${b}v${h}l${r} -${b}Z"/>
      <path fill="${top}" d="M-${r} 0 0 -${b} ${r} 0 0 ${b}Z"/>
      <path fill="none" stroke="#fff" opacity=".74" d="M${2-r} 2 0 ${b+1} ${r-2} 2"/>
    </g>`;
  };
  const pad=()=>slab(25,55,7);
  const channel=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="${c}"/>`;
  const dots=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const topPlane=(y,art)=>`<g transform="matrix(1 .5 -1 .5 0 ${y})">${art}</g>`;
  const rack=y=>slab(y,51,17)+`<g transform="matrix(1 .5 0 1 -51 ${y})">
    ${channel(5,5,41,9,dark)}${channel(9,8,14,3,'#94a6bd')}${channel(34,7,4,4,'currentColor')}${channel(40,7,3,4,'#f8fafc')}</g>
    <g transform="matrix(1 -.5 0 1 0 ${y+25.5})">${dots(10,i=>channel(6+i*4,5,1.7,8,'#6b7d95'))}</g>`;
  const disk=y=>`<g transform="translate(0 ${y})" stroke="${edge}" stroke-width="1.3">
    <path d="M-45 0v20a45 19 0 0 0 90 0V0Z" fill="${fill('steel')}"/>
    <ellipse rx="45" ry="19" fill="${fill('lid')}"/>
    <path d="M-44 2a44 19 0 0 0 88 0" stroke="white" opacity=".8" fill="none"/>
    <g transform="translate(-30 22) skewY(12)" stroke="none">${channel(0,0,11,4,'currentColor')}${channel(14,0,4,4,dark)}</g>
  </g>`;
  const screen=(content)=>`<g stroke-linejoin="round" stroke="${dark}" stroke-width="1.6">
    <path d="M-49 16 -42 -52 -35 -55 48 -20 42 48 35 51Z" fill="#9daec2"/>
    <path d="M-49 16 -42 -52 41 -17 35 51Z" fill="#1e2c40"/>
    <g transform="matrix(1 .42 -.1 1 -37 -44)" stroke="none">
      <rect width="73" height="55" rx="2" fill="#344860"/>
      <path fill="#52657b" d="M0 0H73V10H0Z"/>
      <g fill="#e7eef5">${dots(3,i=>`<circle cx="${5+i*5}" cy="5" r="1.25"/>`)}</g>
      ${content}
    </g>
    <path d="M-49 16 35 51 55 38 55 43 35 57 -49 21Z" fill="#8c9bb0"/>
    <path d="M-49 16 35 51 55 38 41 32 35 46 -43 13Z" fill="#cad4df"/>
  </g>`;
  const terminal=`<path d="M10 21l6 5-6 5m10 0h9" fill="none" stroke="#ffe6c6" stroke-width="3" stroke-linecap="round"/>${channel(9,39,38,3,'#abc2d8')}${channel(51,39,8,3,'#ff8852')}`;
  const board=()=>pad()+slab(9,43,12,'#334357',dark,'#4b5e73',dark);
  const icons={
    server:()=>rack(9)+rack(-15)+rack(-39)+topPlane(-39,`<g fill="#a2b1c3">${dots(4,i=>channel(-14,-12+i*5,28,2,'#9caab9'))}</g>`),
    store:()=>disk(7)+disk(-17)+disk(-41)+`<ellipse cy="-41" rx="32" ry="12" fill="#d8e2eb" stroke="#bac6d4"/><ellipse cy="-39" rx="30" ry="10" fill="${fill('lid')}"/>`,
    cache:()=>slab(14,52,9)+slab(-10,52,9,fill('lid'),'currentColor',dark,dark)+slab(-34,52,9)+
      topPlane(-34,`<path d="M-1-19 -15 3h11v15L15-5H4l5-14Z" fill="currentColor"/>`),
    screen:()=>screen(terminal),
    editor:()=>screen(`<path d="M20 22 11 30 20 38M51 22 60 30 51 38M40 18 31 42" fill="none" stroke="#ffd1a4" stroke-width="4" stroke-linejoin="round"/>`),
    monitor:()=>screen(`<path d="M5 32H19L26 19 36 44 44 27 49 32H67" stroke="#ffad71" stroke-width="3" fill="none" stroke-linejoin="round"/>`),
    chip:()=>board()+topPlane(8,dots(6,i=>`<path d="M-19 ${-13+i*5}h38M${-13+i*5} -19v38" fill="none" stroke="#bcc8d7" stroke-width="2.5"/>`))+
      slab(-6,29,11,'#728399',dark,'#435368',dark)+slab(-14,21,7,'currentColor',dark,dark,dark)+
      topPlane(-14,`<path d="M-6 0H6M0-6V6" stroke="#fff" stroke-width="3"/>`),
    globe:()=>pad()+`<ellipse cy="23" rx="31" ry="12" fill="#8fa4bd"/>
      <g transform="translate(0 -15) rotate(-18)">
        <circle r="43" fill="${fill('orb')}" stroke="#506178" stroke-width="2"/>
        <g stroke="#5c708a" stroke-width="1.8" fill="none">
          <ellipse rx="25" ry="43"/><path d="M0-43V43M-43 0H43M-36-23Q0-14 36-23M-36 23Q0 14 36 23"/>
        </g>
        <ellipse rx="53" ry="14" fill="none" transform="rotate(-12)" stroke="currentColor" stroke-width="3"/>
        <circle cx="46" cy="-17" r="5" fill="currentColor" stroke="#fff" stroke-width="1.5"/>
      </g>`,
    person:()=>pad()+`<g stroke="${dark}" stroke-width="1.6">
      <path d="M-33 19Q-33-12 0-12T33 19V24Q0 49-33 24Z" fill="${fill('jacket')}"/>
      <path d="M-15-7 0 12 15-7Q0-15-15-7" fill="#fff"/>
      <path d="M0 8v24" stroke="currentColor" stroke-width="4"/>
      <circle cy="-32" r="23" fill="${fill('orb')}"/>
      </g>`,
    route:()=>pad()+`<path d="M0-19V-3L-32 11M0-3 32 11" stroke="currentColor" stroke-width="6" stroke-linejoin="round" fill="none"/>`+
      [-32,32].map(x=>`<g transform="translate(${x} 8)">${slab(-3,18,13)}</g>`).join('')+
      slab(-41,28,20,fill('lid'),'currentColor',dark,dark)+topPlane(-41,channel(-7,-3,14,6,'currentColor')),
    motor:()=>pad()+`<g transform="translate(0 -13)" stroke="${dark}" stroke-width="2">
      <path d="M-41-26 0-45A30 35 0 0 1 40 8L-1 30Z" fill="${fill('motor')}"/>
      ${dots(5,i=>`<path d="M${-9+i*5} ${-29+i*9}l31-15" stroke="#7a8ba1" fill="none"/>`)}
      <ellipse cx="-13" rx="31" ry="36" fill="${fill('front')}"/>
      <g transform="translate(-13 0) scale(.83 1)"><circle r="27" fill="#3b4b60"/>
        <g class="rotor" stroke="none" fill="#ccd8e3">${dots(6,i=>`<path transform="rotate(${60*i})" d="M-2-9Q-14-26 3-23L5-9Z"/>`)}</g>
        <circle r="10" fill="currentColor"/>
      </g></g>`,
    box:()=>slab(-34,49,59)+topPlane(-34,`<rect x="-6" y="-24" width="12" height="48" fill="currentColor"/>`)+
      `<g transform="matrix(1 .5 0 1 -49 -34)">${channel(18,2,12,16,'currentColor')}${channel(8,37,22,3,dark)}${channel(8,43,15,3,dark)}</g>`
  };
  const stops={
    lid:['#ffffff','#e6edf5'],front:['#eef3f9','#c7d3e2'],side:['#b0bfd1','#8294ad'],
    steel:['#b1c0d3','#f8fbfe','#e1e9f1','#9aacc1','#7488a1'],
    motor:['#8ea0b7','#eff5fb','#8297ae'],jacket:['#536780','#26374e']
  };
  const defs=Object.entries(stops).map(([id,palette])=>`<linearGradient id="sb-${id}" x2="${id==='steel'?1:0.35}" y2="${id==='steel'?0:1}">${palette.map((c,i)=>`<stop offset="${i/(palette.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`).join('')+
    '<radialGradient id="sb-orb" cx=".3" cy=".2" r=".85"><stop stop-color="#fff"/><stop offset=".6" stop-color="#e0e9f2"/><stop offset="1" stop-color="#99abc1"/></radialGradient>'+
    '<radialGradient id="sb-shadow"><stop stop-color="#1c314f" stop-opacity=".26"/><stop offset="1" stop-color="#1c314f" stop-opacity="0"/></radialGradient>';
  const api={defs,draw:key=>icons[key]()};
  if(typeof module==='object') module.exports=api;
  else root.BeamObjects=api;
})(globalThis);

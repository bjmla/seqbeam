const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {spawnSync} = require('node:child_process');
const {parse, SequenceError} = require('../src/sequence');
const {render} = require('../src/render');

const flow = text => parse('sequenceDiagram\n' + text);
const cache = readFileSync('examples/cache.mmd','utf8');

test('cache demo is reproducible', () => {
  assert.equal(render(parse(cache)), readFileSync('examples/cache.svg','utf8').replace(/\r\n/g,'\n'));
});

test('cache still shows the database query', () => {
  const still = readFileSync('examples/cache-still.svg','utf8').replace(/\r\n/g,'\n');
  assert.equal(still,render(parse(cache),{frame:3}));
  assert.doesNotMatch(still,/@keyframes/);
});

for (const [file,name] of [['README.md','seqbeam'],['README.zh-CN.md','seqbeam-zh']]) {
  test(file+' round-trips through repository analysis with correct citations', async () => {
    const {inspect} = require('../src/repository');
    const doc = readFileSync(file,'utf8').replace(/\r\n/g,'\n');
    const flow = await inspect('https://github.com/example/seqbeam',{fetcher:async url=>{
      if (url.includes('/git/trees/')) return Response.json({tree:[{type:'blob',path:'README.md',size:doc.length}]});
      assert.equal(url,'https://raw.githubusercontent.com/example/seqbeam/HEAD/README.md');
      return new Response(doc);
    }});
    assert.equal(flow.kind,'diagram');
    const sequence = parse(flow.source);
    assert.equal(sequence.messages.length,7);
    sequence.messages.forEach((m,i)=>assert.ok(doc.split('\n')[flow.refs[i].line-1].endsWith(m.text)));
    for(const [suffix,opts] of [['',{}],['-still',{frame:3}]]) {
      const path = 'examples/'+name+suffix+'.svg';
      assert.ok(doc.includes((suffix?'srcset':'src')+'="'+path+'"'));
      assert.equal(readFileSync(path,'utf8').replace(/\r\n/g,'\n'),render(sequence,opts));
    }
  });
}

test('offline samples match their source files', () => {
  const {window} = {window:{}};
  require('node:vm').runInNewContext(readFileSync('src/examples.js','utf8'),{window});
  for (const [name,text] of Object.entries(window.examples)) {
    assert.equal(text, readFileSync('examples/'+name+'.mmd','utf8').trim().replace(/\r\n/g,'\n'));
    assert.ok(parse(text).messages.length);
  }
});

test('preserves aliases, Chinese characters, dashed arrows, and line numbers', () => {
  const doc = flow('%% sample\r\nactor 买家\r\nparticipant S as 商店\r\n买家->>+S: a: b\r\nS-->>-买家: OK');
  assert.equal(doc.nodes[1].name,'商店');
  assert.equal(doc.nodes[0].actor,true);
  assert.equal(doc.messages[0].text,'a: b');
  assert.equal(doc.messages[1].line,6);
  assert.equal(doc.messages[1].dashed,true);
});

test('self messages and hyphenated names',()=>{
  const doc = flow('my-api-->>my-api: retry');
  assert.equal(doc.nodes.length,1);
  assert.match(render(doc),/M425 [0-9]+C337 4 563 4 475 [0-9]+/);
});

test('each packet follows its own arrow, including returns and self calls',()=>{
  const svg=render(flow('A->>B: 发出\nB->>C: 传递\nC-->>A: 返回\nA->>A: 保存'),{seconds:1.5});
  const paths=[...svg.matchAll(/<path d="([^"]+)"[^>]+marker-end=/g)].map(m=>m[1]);
  assert.equal(paths.length,4);
  assert.match(paths[0],/H/);
  assert.match(paths[2],/C/);
  assert.deepEqual([...svg.matchAll(/offset-path:path\('([^']+)'\)/g)].map(m=>m[1]),paths);
  assert.match(svg,/stroke-dasharray="6 6"/);
  assert.match(svg,/beamTravel 6s/);
  assert.doesNotMatch(svg,/<script/);
});

test('reduced motion holds the first exported step and permits manual steps in the editor',()=>{
  const sequence=parse(cache);
  assert.match(render(sequence),/\.beam-frame\.first\{opacity:1\}/);
  const player=render(sequence,{player:true});
  assert.doesNotMatch(player,/\.beam-frame\.first\{opacity:1\}/);
  assert.match(player,/\.sb-pulse,\.sb-cube\{display:none\}/);
});

test('rejects unsupported control flow at the source line',()=>{
  assert.throws(()=>flow('A->>B: begin\nalt ok'),e=>e instanceof SequenceError && e.line===3);
  assert.throws(()=>flow('A->>B:   '),SequenceError);
  assert.throws(()=>parse('A->>B: missing header'),SequenceError);
  assert.throws(()=>flow('participant A\nparticipant A'),SequenceError);
});

test('bounds input, speed and still frame',()=>{
  assert.throws(()=>flow('A->>B: hello\n'.repeat(41)),/40/);
  assert.throws(()=>flow('ABCDEFG'.split('').map(x=>x+'->>A: hi').join('\n')),/6 participants/);
  assert.throws(()=>flow('A->>B: '+'x'.repeat(101)),/100/);
  assert.throws(()=>render(parse(cache),{seconds:NaN}),RangeError);
  assert.throws(()=>render(parse(cache),{frame:-1}),RangeError);
});

test('text stays inert and comments stay private',()=>{
  const svg=render(flow('%% private comment\nparticipant A as <img>\nA->>B: </text><script>alert(1)</script>&'));
  assert.doesNotMatch(svg,/<script|<img|private comment/);
  assert.match(svg,/&lt;script&gt;/);
  assert.match(svg,/&amp;/);
});

test('still has no motion or other message bodies',()=>{
  const svg=render(parse(cache),{frame:2});
  assert.match(svg,/Cache miss/);
  assert.doesNotMatch(svg,/@keyframes|200 OK|GET \/products/);
});

test('CLI accepts stdin, checks flags and emits actionable errors',()=>{
  const run = (...args)=>spawnSync(process.execPath,['cli.js','-',...args],{input:cache,encoding:'utf8'});
  assert.match(run('--seconds','1').stdout,/beamStep 7s/);
  assert.match(run('--step','3').stdout,/Cache miss/);
  assert.equal(run('--bogus').status,1);
  assert.equal(run('--step','0').status,1);
});

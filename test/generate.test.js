const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {describe}=require('../src/flow');
const {parse}=require('../src/sequence');
const {render}=require('../src/render');
const {address,inspect,expressDemo}=require('../src/repository');
const {create,decode,context}=require('../src/intelligence');

function routes(input) {
  const {nodes,messages}=parse(describe(input).source);
  const names=new Map(nodes.map(n=>[n.id,n.name]));
  return messages.map(m=>names.get(m.from)+'→'+names.get(m.to));
}
test('Chinese clauses preserve send and reply directions',()=>{
  assert.deepEqual(routes('用户向商城提交订单，商城调用库存系统检查库存，库存系统返回结果，商城通知用户。'),
    ['用户→商城','商城→库存系统','库存系统→商城','商城→用户']);
  assert.deepEqual(routes('传感器把数据发送给控制器，控制器驱动电机，电机反馈转速'),
    ['传感器→控制器','控制器→电机','电机→控制器']);
  assert.deepEqual(routes('用户提出问题，后端调用大模型，模型返回答案，后端回复用户'),
    ['用户→后端','后端→大模型','大模型→后端','后端→用户']);
});
test('English sentences and a directed pipeline',()=>{
  assert.deepEqual(routes('The client sends a request to the API. The API queries the database. The database returns rows. The API returns JSON to the client.'),
    ['client→API','API→database','database→API','API→client']);
  assert.deepEqual(routes('Camera → Processor → Display'),['Camera→Processor','Processor→Display']);
});
test('topic examples are distinguished from supplied steps',()=>{
  assert.equal(describe('解释一下 RAG 的工作原理').kind,'example');
  assert.equal(describe('浏览器请求服务器，服务器查询数据库').kind,'rules');
  assert.throws(()=>describe(''),/description/);
  assert.throws(()=>describe('A→B→C→D→E→F→G'),/tooMany/);
});
test('CLI supports inline text and Mermaid output',()=>{
  const run=spawnSync(process.execPath,['cli.js','--text','A→B→C','--mermaid'],{encoding:'utf8'});
  assert.equal(run.status,0);
  assert.equal(parse(run.stdout).messages.length,2);
});
test('repository inputs are restricted to github.com project roots',()=>{
  assert.equal(address('https://github.com/abc/repo.git/'),'abc/repo');
  assert.equal(address('https://github.com/a/b?tab=readme-ov-file'),'a/b');
  for (const url of ['https://github.com/abc/repo/issues','https://github.com.other/abc/repo','file:///a','https://github.com/a/..'])
    assert.throws(()=>address(url),/url/);
});

const repoURL='https://github.com/example/widget';
test('Express preview is bilingual and all five source links target the same commit',()=>{
  const english=expressDemo(),chinese=expressDemo(true);
  assert.equal(english.kind,'snapshot');
  assert.match(english.revision,/^[a-f0-9]{40}$/);
  assert.deepEqual(english.refs,chinese.refs);
  assert.deepEqual(english.refs.map(r=>r.line),[599,605,38,166,177]);
  for(const ref of english.refs) {
    assert.equal(ref.href,'https://github.com/expressjs/express/blob/'+english.revision+'/'+ref.path+'#L'+ref.line);
  }
  for(const demo of [english,chinese]) {
    const doc=parse(demo.source);
    assert.equal(doc.messages.length,5);
    assert.deepEqual(doc.nodes.map(n=>n.name),['App','HTTP','Router']);
  }
  assert.match(english.source,/Dispatch through router/);
  assert.match(chinese.source,/将请求交给路由/);
});

test('real analysis of the example URL still uses the fetched files',async()=>{
  const flow=await inspect('https://github.com/expressjs/express',{fetcher:async url=>
    url.includes('/git/trees/')?Response.json({tree:[{type:'blob',path:'main.js',size:40}]}):
      new Response('function main() {\n  loadData();\n  saveResult();\n}')});
  assert.equal(flow.kind,'operations');
  assert.match(flow.source,/saveResult/);
  assert.equal(flow.refs.length,2);
  assert.ok(flow.refs.every(r=>r.path==='main.js'));
});
function fake(files,requested=[]) {
  return async (url,options)=>{
    assert.equal(options.credentials,'omit');
    requested.push(url);
    if (url.startsWith('https://api.github.com/repos/example/widget/git/trees/HEAD')) {
      return Response.json({tree:Object.keys(files).map(path=>({path,type:'blob',size:files[path].length}))});
    }
    const path=decodeURIComponent(url.split('/HEAD/')[1]);
    return Object.hasOwn(files,path)?new Response(files[path]):new Response(null,{status:404});
  };
}
test('uses the exact documented diagram with line numbers before reading code',async()=>{
  const requested=[];
  const out=await inspect(repoURL,{fetcher:fake({
    'README.md':'# I/O\n\n\x60\x60\x60mermaid\nsequenceDiagram\n A->>B: First\n B-->>A: Done\n\x60\x60\x60',
    'main.py':'print("not fetched")'
  },requested)});
  assert.equal(out.kind,'diagram');
  assert.equal(requested.length,2);
  assert.deepEqual(out.refs.map(r=>r.line),[5,6]);
  assert.match(out.refs[1].href,/README\.md#L6$/);
});
test('uses the package entry and ignores demo code',async()=>{
  const requested=[];
  const out=await inspect(repoURL,{fetcher:fake({
    'package.json':'{"main":"./src/start.js"}','src/start.js':"const lib = require('./util');\nlib.launch()",
    'src/util.js':'exports.launch = () => 42','sandbox/demo.js':'readFile(x)\nparse(y)\nprint(z)'
  },requested)});
  assert.equal(out.kind,'modules');
  assert.match(out.source,/lib.launch\(\)/);
  assert.equal(out.refs[0].line,2);
  assert(!requested.some(u=>u.includes('sandbox')));
});
test('independent entry functions produce project-specific calls',async()=>{
  const out=await inspect(repoURL,{fetcher:fake({'app.py':'def main():\n    d = read_records()\n    summarize(d)\n    show_report(d)\n\ndef other():\n    ignored()'})});
  assert.match(out.source,/summarize/);
  assert.doesNotMatch(out.source,/ignored/);
  assert.deepEqual(out.refs.map(r=>r.line),[2,3,4]);
  assert.match(render(parse(out.source)),/beamTravel/);
});
test('reports inaccessible, limited and insufficiently documented repos',async()=>{
  for(const [status,msg] of [[404,/missing/],[403,/limit/],[429,/limit/],[500,/network/]]) {
    await assert.rejects(inspect(repoURL,{fetcher:async()=>new Response(null,{status})}),msg);
  }
  await assert.rejects(inspect(repoURL,{fetcher:fake({'README.md':'# Title','main.js':'const a=0'})}),/noEvidence/);
});
test('explicit documentation has priority over low-level helper operations',async()=>{
  const flow=await inspect(repoURL,{fetcher:fake({
    'README.md':'# Project\n## How it works\n1. Read source\n2. Process data\n3. Export animation\n## Tests\n1. Run tests',
    'main.ts':'const data = read()\nparse(data)'
  })});
  assert.equal(flow.kind,'document');
  assert.deepEqual(flow.refs.map(r=>r.line),[3,4,5]);
  assert.doesNotMatch(flow.source,/Run tests/);
});
test('request flow avoids an unrelated error handler',async()=>{
  const flow=await inspect(repoURL,{fetcher:fake({
    'app.py':[
      'return self.finalize_request(ctx, server_error)',
      'ctx = self.request_context(environ)',
      'response = self.full_dispatch_request(ctx)',
      'rv = self.preprocess_request(ctx)',
      'rv = self.dispatch_request(ctx)',
      'return self.finalize_request(ctx, rv)'
    ].join('\n')
  })});
  assert.equal(flow.kind,'lifecycle');
  assert.deepEqual(flow.refs.map(r=>r.line),[2,3,4,5,6]);
});
test('repository analysis bounds file sampling and skips oversized sources',async()=>{
  const paths=Object.fromEntries(Array.from({length:30},(_,i)=>['file'+i+'.py','print(1)']));
  const urls=[];
  const flow=await inspect(repoURL,{fetcher:fake({...paths,'app.py':'read_file(x)\nprint(x)','main.py':'X'.repeat(300001)},urls)});
  assert.equal(flow.files.length,7);
  assert(!urls.some(u=>u.endsWith('main.py')));
});
test('model output can cite selected lines only and stays inert',()=>{
  const files=context({'app.js':'start();'});
  const step={from:'<script>',to:'Sink',text:'A & B',path:'app.js',line:1};
  const out=decode(JSON.stringify({steps:[step,{...step,line:10}]}),files);
  assert.equal(out.refs[0].line,1);
  assert.equal(out.refs[1],null);
  assert.doesNotMatch(render(parse(out.source)),/<script>/);
  assert.throws(()=>decode('{"steps":[]}'),/modelOutput/);
});
test('explicit Ollama mode requests structured output from loopback',async()=>{
  const enhance=create({zh:true,model:'local-test',fetcher:async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    const input=JSON.parse(options.body);
    assert.equal(input.model,'local-test');
    assert.equal(input.format.type,'object');
    return Response.json({message:{content:JSON.stringify({steps:[{from:'A',to:'B',text:'通知'}]})}});
  }});
  const out=await enhance({description:'A通知B'});
  assert.match(out.source,/通知/);
  assert.equal(out.kind,'model');
});

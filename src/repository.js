// Read-only inspection of a bounded sample. Repository files are never executed.
(function(root) {
  'use strict';
  const {draft,cut} = typeof module === 'object' ? require('./flow') : root.Flow;
  const {parse} = typeof module === 'object' ? require('./sequence') : root.Sequence;
  function address(input) {
    const m=input.trim().match(/^(?:https:\/\/(?:www\.)?github\.com\/)([a-z0-9-]{1,39})\/([a-z0-9_.-]{1,100})\/?(?:[?#].*)?$/i);
    const repo=m?.[2].replace(/\.git$/i,'');
    if (!repo || /^\.+$/.test(repo)) throw new Error('url');
    return m[1]+'/'+repo;
  }
  const encodePath = p=>p.split('/').map(encodeURIComponent).join('/');
  const code=/\.(?:[cm]?[jt]sx?|py|go|rs|java|cs|cpp|c|rb|php|vue)$/i;
  const omit=/(?:^|\/)(?:\.[^/]+|__tests__|__mocks__|test[s]?|demo|sandbox|docs|samples?|playground|example[s]?|node_modules|vendor|target|dist|build|fixtures|benchmarks?|coverage|generated|third_party)(?:\/|$)|\.(?:min|test|spec|d)\.[^.]+$|_test\.go$/i;
  const stem=p=>p.split('/').at(-1).replace(/\.[^.]+$/,'');
  const normal=p=>{
    const parts=[];
    for(const item of p.split('/')){
      if (!item || item==='.') continue;
      if (item==='..') parts.pop();
      else parts.push(item);
    }
    return parts.join('/');
  };
  const rank = p => {
    const name=stem(p);
    const score=/^(?:main|__main__|cli|server|app|program|index|lib|application)$/i.test(name)?0:
      /^(?:api|core|router|client|handler|routes|requests?|sessions?|service|parser|controller|worker|run|start|engine|__init__)$/i.test(name)?3:10;
    return score + p.split('/').length + (p.startsWith('src/')?-1:0);
  };
  const lineAt=(text,i)=>text.slice(0,i).split('\n').length;
  function documented(path,body) {
    if (!body) return null;
    const blocks=/(?:^|\n)[ \t]*(?:\x60\x60\x60|~~~)(?:mermaid|mmd)?[ \t]*\r?\n([ \t]*sequenceDiagram[^\n]*\n[\s\S]*?)\n[ \t]*(?:\x60\x60\x60|~~~)/gi;
    for (const m of body.matchAll(blocks)) {
      try {
        const source=m[1].trim();
        const offset=lineAt(body,m.index+m[0].indexOf(m[1]))-1;
        const refs=parse(source).messages.map(msg=>({path,line:offset+msg.line}));
        return {kind:'diagram',source,refs};
      } catch { /* A later block may be linear. */ }
    }
    return null;
  }

  // Look for relative imports and for calls on their local names. Imports
  // alone form a separate fallback, never a claim about execution order.
  function imports(path,body,files) {
    const out=[], dir=path.split('/').slice(0,-1).join('/');
    const lines=body.split('\n');
    for (const [idx,line] of lines.entries()) {
      if (/^\s*(?:#|\/[/*]|\*)/.test(line) || line.length>800) continue;
      const js=line.match(/(?:from\s*|(?:require|import)\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/);
      const py=line.match(/^\s*(?:from\s+([\w.]+)\s+import\s+([\w]+)|import\s+([\w.]+))/);
      const rust=line.match(/^\s*(?:pub\s+)?mod\s+(\w+)\s*;/);
      const c=line.match(/#include\s*"([^"]+)"/);
      if (!js && !py && !rust && !c) continue;
      let name=js?.[1] || rust?.[1] || c?.[1];
      if (py) name=(py[1]==='.'?py[2]:(py[1]||py[3])).replaceAll('.','/');
      const target=normal(dir+'/'+name);
      const candidates=[target,target.replace(code,''),normal(name)];
      const dest=files.find(file=>{
        if (file===path) return false;
        const simple=file.replace(code,'').replace(/\/(?:index|__init__|mod)$/,'');
        return candidates.includes(file) || candidates.includes(simple) || (py && simple.endsWith('/'+normal(name)));
      });
      if (!dest) continue;
      const binding=line.match(/(?:const|var|let|import)\s+(?:\{\s*)?([\w$]+)/)?.[1] || py?.[2] || stem(dest);
      const call=/^[a-zA-Z_]\w*$/.test(binding) ? new RegExp('\\b'+binding+'(?:\\.\\w+)?\\s*\\(') : null;
      const use=call ? lines.findIndex((s,k)=>k>idx && !/^\s*(?:#|\/[/*]|\*)/.test(s) && call.test(s)) : -1;
      const action=use>=0 ? lines[use].match(call)[0].replace(/\s*\($/,'')+'()' : null;
      out.push({path:dest,ref:{path,line:(use>=0?use:idx)+1},action});
    }
    return out.sort((a,b)=>Number(!!b.action)-Number(!!a.action)||a.ref.line-b.ref.line);
  }

  // Prefer an identifiable request lifecycle to isolated calls in helpers.
  // Every stage needs a separate source match, even in a recognized family.
  function lifecycle(files,paths,zh) {
    const patterns=[
      [
        [/return self\.wsgi_app\(/, 'WSGI','App','Enter the application','进入应用'],
        [/\bctx\s*=\s*self\.request_context\(/,'App','Context','Create request context','创建请求上下文'],
        [/self\.full_dispatch_request\(/,'App','Dispatch','Start dispatch','开始分发请求'],
        [/self\.preprocess_request\(/,'Dispatch','Dispatch','Run pre-request hooks','执行请求前置处理'],
        [/self\.dispatch_request\(/,'Dispatch','View','Dispatch to the view','分发到视图'],
        [/return self\.finalize_request\((?:ctx,\s*)?rv\b/,'Dispatch','App','Finalize response','整理响应'],
        [/return response\(environ/,'App','WSGI','Send response','返回响应']
      ],
      [
        [/return session\.request\(/,'API','Session','Pass request to session','将请求交给会话'],
        [/self\.prepare_request\(/,'Session','Request','Prepare request','构造请求'],
        [/self\.merge_environment_settings\(/,'Session','Session','Merge environment settings','合并环境配置'],
        [/\bself\.send\(prep\b/,'Session','Session','Send prepared request','发送准备好的请求'],
        [/adapter\s*=\s*self\.get_adapter\(/,'Session','Adapter','Choose transport adapter','选择传输适配器'],
        [/\badapter\.send\(/,'Session','Adapter','Send via adapter','交给适配器发送'],
        [/dispatch_hook\(["']response/,'Session','Hooks','Run response hooks','执行响应钩子']
      ],
      [
        [/this\._request\(/,'Client','Request','Prepare request','准备请求'],
        [/\bconfig\s*=\s*mergeConfig\(/,'Request','Request','Merge defaults and options','合并请求配置'],
        [/interceptors\.request\.forEach/,'Request','Interceptors','Collect request interceptors','收集请求拦截器'],
        [/interceptors\.response\.forEach/,'Request','Interceptors','Collect response interceptors','收集响应拦截器'],
        [/\bdispatchRequest(?:\.call)?\(/,'Request','Dispatch','Dispatch request','分发请求'],
        [/\badapter\(config\)/,'Dispatch','Adapter','Invoke transport adapter','调用传输适配器']
      ],
      [
        [/(?:http\.)?createServer\(this\)/,'App','HTTP','Create HTTP server','创建 HTTP 服务器'],
        [/server\.listen(?:\.apply)?\(/,'HTTP','HTTP','Listen for connections','监听连接'],
        [/app\.handle\(req,\s*res/,'HTTP','App','Pass incoming request to app','把请求交给应用'],
        [/res\.req\s*=\s*req/,'App','App','Link request and response','关联请求和响应'],
        [/(?:this\.)?router\.handle\(req,\s*res/,'App','Router','Dispatch through router','将请求交给路由']
      ]
    ];
    const rows=paths.flatMap(path=>files[path].split('\n').map((s,i)=>({s:s.trim(),path,line:i+1}))
      .filter(r=>r.s.length<400 && !/^(?:#|\/[/*]|\*|def |function )/.test(r.s)));
    for (const stages of patterns) {
      const steps=[];
      for (const [pattern,from,to,en,cn] of stages) {
        const hit=rows.find(r=>pattern.test(r.s));
        if (hit) steps.push({from,to,text:zh?cn:en,ref:{path:hit.path,line:hit.line}});
      }
      if (steps.length>=4) return draft(steps,'lifecycle');
    }
    return null;
  }

  function operations(path,body,zh) {
    // Show a cohesive function or a documented usage example when possible.
    const lines=body.split('\n');
    const marks=[
      [/\b(?:readFileSync|readFile|read_file|read_to_string|read_csv|read_text|read_bytes|ReadFile|open|load_data|read)\s*\(/,'Read input','读取输入','Input','输入'],
      [/\b(?:parse\w*|decode\w*|deserialize|unmarshal|loads|tokenize)\s*\(/i,'Parse data','解析数据'],
      [/\b(?:transliterate|normalize|deburr|decamelize|toLowerCase|toUpperCase|strip|trim)\s*\(/,'Normalize text','规范化文本'],
      [/\b(?:replace|replaceAll|split|join|sub)\s*\(/,'Transform text','转换文本'],
      [/\b(?:validate\w*|check\w*|verify\w*)\s*\(/i,'Validate','校验数据'],
      [/\b(?:transform\w*|convert\w*|compile\w*|process\w*|calculate\w*|compute\w*|generate\w*|build\w*|predict|forward|train|fit|inference)\s*\(/i,'Process','处理数据'],
      [/\b(?:fetch|http\.Get|requests\.(?:get|post)|axios\.\w+|urlopen|http\.request)\s*\(/,'Make HTTP request','发起网络请求','HTTP','HTTP'],
      [/\b(?:router|app|server|api)\.(?:get|post|put|delete|route|use|add_route|register_blueprint)\s*\(/i,'Register route or middleware','注册路由或中间件'],
      [/\b(?:router|app|handler|middleware|self|this)\.(?:handle|dispatch|full_dispatch_request|handle_request|dispatch_request|dispatchRequest|process_request)\s*\(/,'Dispatch request','分发请求'],
      [/\b(?:listen|ListenAndServe|serve_forever|start_server|createServer|run_server|app\.run|uvicorn\.run)\s*\(/,'Set up server','启动服务'],
      [/\b(?:db|database|cursor|collection|prisma|repository)\.(?:save|persist|insert|execute|query|findOne|findMany|commit)\s*\(/i,'Access storage','访问存储','Store','存储'],
      [/\b(?:render\w*|encode\w*|serialize|stringify|dumps|format\w*)\s*\(/i,'Format result','生成输出'],
      [/\b(?:writeFileSync|writeFile|write_file|write_text|write_bytes|print|println|console\.log|stdout\.write|res\.(?:send|json|end)|send_response)\s*\(/,'Send output','输出结果','Output','输出']
    ];
    const hits=[];
    for (const [i,line] of lines.entries()) {
      if (line.length>500 || /^\s*(?:#|\/\/|\*|\/\*|import |from |(?:async )?def |(?:export )?(?:async )?function |func |fn )/.test(line)) continue;
      for (const [re,en,cn,other,cnOther] of marks) {
        const match=re.exec(line);
        if (!match || hits.at(-1)?.key===en) continue;
        hits.push({key:en,line:i+1,other:zh?cnOther:other,
          text:(zh?cn:en)+' · '+match[0].replace(/\s*\($/,'')+'()',path});
        break;
      }
    }
    let best=[];
    for (let start=0;start<hits.length;start++) {
      const slice=hits.slice(start,start+6).filter(h=>h.line-hits[start].line<=55);
      if (new Set(slice.map(h=>h.key)).size>new Set(best.map(h=>h.key)).size) best=slice;
    }
    return best;
  }

  function mainFlow(paths,files,zh) {
    // A linear reading of an explicit entry function. Only include calls
    // found inside that function, and stop at its first top-level return.
    const head=/^(?:(?:export\s+)?(?:public\s+)?(?:static\s+)?(?:async\s+)?(?:def|function|fn|func|int|void|Task)\s+(main|run|start|bootstrap)|export\s+default\s+(?:async\s+)?function\s+(\w+))\s*\(/i;
    for(const path of paths) {
      const lines=files[path].split('\n');
      const start=lines.findIndex(l=>head.test(l.trim()));
      if (start<0) continue;
      const indent=lines[start].search(/\S/), entry=lines[start].trim().match(head).slice(1).find(Boolean)+'()';
      const steps=[];
      for(let i=start+1;i<Math.min(start+80,lines.length);i++) {
        const l=lines[i].trim();
        if (!l || /^(?:#|\/\/|\/\*|\*|\{)/.test(l)) continue;
        if (lines[i].search(/\S/)<=indent && !/^(?:\}\s*(?:=|\))|\)\s*\{)/.test(l)) break;
        if (/^(?:if|else|for|while|switch|try|match|except)\b/.test(l)) break;
        const hit=l.match(/(?:^|=\s*|:\s*|\breturn\s+)(?:await\s+|new\s+)?([a-zA-Z_][\w.:]*)\s*\(/);
        if (hit) {
          const fn=hit[1]+'()';
          const target=hit[1].split(/\.|::/)[0];
          if (target!==entry.slice(0,-2) && !/^(?:len|str|int|log|assert|range|require)$/.test(target)) {
            steps.push({from:entry,to:target,text:(zh?'调用 ':'Call ')+fn,ref:{path,line:i+1}});
          }
        }
        if (steps.length===5 || /^return\b/.test(l)) break;
      }
      if (steps.length>=2) return draft(steps,'operations');
    }
    return null;
  }

  function infer(repo,files,entry,zh) {
    const paths=Object.keys(files).filter(p=>code.test(p));
    const cycle=lifecycle(files,paths,zh);
    if (cycle) return cycle;
    const main=mainFlow(paths,files,zh);
    if (main) return main;
    const names=new Map();
    for (const path of paths) {
      let name=stem(path);
      if (paths.some(p=>p!==path && stem(p)===name)) name=path.split('/').slice(-2).join('/');
      names.set(path,cut(name,24));
    }
    const edges=[], seen=new Set();
    function walk(path) {
      if (!files[path] || seen.has(path) || seen.size>=6) return;
      seen.add(path);
      for (const link of imports(path,files[path],paths)) {
        if (seen.has(link.path) || seen.size>=6) continue;
        edges.push({from:names.get(path),to:names.get(link.path),ref:link.ref,
          text:link.action || (zh?'引入 ':'Import ')+link.path,call:!!link.action});
        walk(link.path);
      }
    }
    walk(entry);
    const candidates=paths.map(p=>operations(p,files[p],zh)).filter(hits=>
      hits.some(h=>!['Normalize text','Transform text'].includes(h.key)) || hits[0]?.path===entry);
    const score=hits=>new Set(hits.map(h=>h.key)).size;
    const best=candidates.sort((a,b)=>score(b)-score(a))[0] || [];
    if (score(best)>=2) {
      const path=best[0].path;
      const moduleName=names.get(path);
      const steps=[];
      let current=entry;
      const chain=[];
      for(let p=path;p!==entry;) {
        const edge=edges.find(e=>e.to===names.get(p));
        if (!edge || chain.includes(edge)) break;
        chain.unshift(edge);
        p=edge.ref.path;
        current=p;
      }
      if (current===entry && chain.length<=2) steps.push(...chain);
      for (const h of best) {
        const input=h.key==='Read input';
        const other=h.other || moduleName;
        if (new Set([...steps.flatMap(s=>[s.from,s.to]),moduleName,other]).size>6) continue;
        steps.push({from:input?other:moduleName,to:input?moduleName:other,
          text:h.text,ref:{path,line:h.line}});
      }
      return draft(steps,'operations');
    }
    if (edges.length) return draft(edges,'modules');
    return null;
  }

  function usage(readme,body,repo,zh) {
    if (!body) return null;
    const lines=body.split('\n');
    const heading=lines.findIndex(line=>/^#{1,5}\s*(?:how (?:it|\S+) works|request flow|data flow|workflow|工作原理|工作流程|运行流程|处理流程|核心流程|执行流程)\s*[:：]?\s*$/i.test(line.trim()));
    if (heading>=0) {
      const steps=[];
      const project=repo.split('/')[1];
      for(let i=heading+1;i<Math.min(heading+35,lines.length);i++) {
        const line=lines[i].trim();
        if (/^#/.test(line) || /^(\x60\x60\x60|~~~)/.test(line)) break;
        const step=line.match(/^(?:\d+[.)、]|[-*])\s+(.+)$/);
        if (!step) continue;
        const text=step[1].replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_\x60]/g,'');
        steps.push({from:project,to:project,text,ref:{path:readme,line:i+1}});
        if (steps.length===10) break;
      }
      if (steps.length>=2) return draft(steps,'document');
    }
    const blocks=/(?:^|\n)[ \t]*\x60\x60\x60(?:js|javascript|ts|typescript|python|py|go|rust|java|sh|shell|bash|console)?\s*\n([\s\S]*?)\n[ \t]*\x60\x60\x60/gi;
    for(const m of body.matchAll(blocks)) {
      const steps=[];
      const offset=lineAt(body,m.index+m[0].indexOf(m[1]));
      for(const [i,line] of m[1].split('\n').entries()) {
        const trimmed=line.trim().replace(/^\$\s*/,'');
        if (/^(?:import |from |#|\/\/|npm (?:i|install)|pip |git |yarn |brew |cd |go get|cargo install)/.test(trimmed)) continue;
        const target=trimmed.match(/\b([\w]+\.[\w.]+|[a-zA-Z_]\w*)\s*\(/)?.[1];
        if (!target || /^(?:require|if|for|while|function|def|class|assert)$/.test(target)) continue;
        const output=/^(print|console.log|println|fmt.Print\w*)$/.test(target);
        const caller=zh?'调用方':'Caller',project=repo.split('/')[1];
        steps.push({from:output?project:caller,to:output?caller:project,
          text:(zh?'示例 · ':'Example · ')+target+'()',ref:{path:readme,line:offset+i},reply:output});
        if (steps.length===6) break;
      }
      if (new Set(steps.map(s=>s.text)).size>=2) return draft(steps,'usage');
    }
    return null;
  }

  async function request(url,signal,limit,fetcher) {
    const res=await fetcher(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (res.status===403 || res.status===429) throw new Error('limit');
    if (res.status===404 || res.status===409) throw new Error('missing');
    if (!res.ok) throw new Error('network');
    if (Number(res.headers.get('content-length'))>limit) throw new Error('large');
    const reader=res.body.getReader(),decoder=new TextDecoder();
    let size=0,text='';
    for (;;) {
      const part=await reader.read();
      if (part.done) break;
      size+=part.value.length;
      if (size>limit) { await reader.cancel(); throw new Error('large'); }
      text+=decoder.decode(part.value,{stream:true});
    }
    return text+decoder.decode();
  }

  async function inspect(input,{zh=false,signal,fetcher=fetch,progress=()=>{},enhance}={}) {
    const repo=address(input);
    const api='https://api.github.com/repos/'+repo;
    progress('tree');
    const tree=JSON.parse(await request(api+'/git/trees/HEAD?recursive=1',signal,12000000,fetcher));
    const paths=tree.tree.filter(f=>f.type==='blob' && f.mode!=='120000' && f.size<=300000
      && !/(^|\/)\.{1,2}(\/|$)|[\\\x00-\x1f]/.test(f.path)).map(f=>f.path);
    const readme=paths.find(p=>/^readme(?:\.(?:md|rst|txt|markdown))?$/i.test(p));
    const source=paths.filter(p=>code.test(p)&&!omit.test(p)).sort((a,b)=>rank(a)-rank(b));
    const files=Object.create(null),failed=new Set();
    const read=async path=>{
      if (!path || path in files || failed.has(path)) return;
      progress('files',path);
      const url='https://raw.githubusercontent.com/'+repo+'/HEAD/'+encodePath(path);
      try { files[path]=await request(url,signal,350000,fetcher); }
      catch (e) {
        if (signal?.aborted) throw e;
        failed.add(path);
      }
    };
    const done=result=>{
      if (!result) throw new Error(failed.size?'network':'noEvidence');
      return {...result,repo,files:Object.keys(files),partial:!!tree.truncated || !!failed.size,
        refs:result.refs.map(r=>r && ({...r,href:'https://github.com/'+repo+'/blob/HEAD/'+encodePath(r.path)+'#L'+r.line}))};
    };
    await Promise.all([read(readme),read(paths.includes('package.json')?'package.json':null)]);
    const existing=documented(readme,files[readme]);
    if (existing && !enhance) return done(existing);
    let entry=source[0];
    try {
      const pkg=JSON.parse(files['package.json']);
      const bin=typeof pkg.bin==='string'?pkg.bin:Object.values(pkg.bin||{})[0];
      const targets=[bin,pkg.source,pkg.main,pkg.module].filter(v=>typeof v==='string').map(normal);
      entry=targets.find(p=>source.includes(p)) || entry;
    } catch { /* No package manifest. */ }
    await read(entry);
    const priority=entry?[entry]:[];
    for (let wave=0;wave<3;wave++) {
      const front=priority.flatMap(p=>files[p]?imports(p,files[p],source).map(x=>x.path):[]);
      const important=source.filter(p=>/\/(?:api|sessions?|dispatchRequest)\.\w+$/.test(p));
      const next=[...new Set([...important,...front,...source])].filter(p=>!priority.includes(p)).slice(0,2);
      if (!next.length) break;
      await Promise.all(next.map(read));
      priority.push(...next);
    }
    const ordered=Object.fromEntries([readme,...priority].filter(p=>files[p]).map(p=>[p,files[p]]));
    progress('analyze');
    const example=usage(readme,files[readme],repo,zh);
    const result=existing || (example?.kind==='document'?example:infer(repo,ordered,entry,zh) || example);
    if (enhance) return done(await enhance({repo,files:ordered,hint:result?.source},signal));
    return done(result);
  }
  // The bundled demo is a fixed snapshot. It never participates in inference.
  function expressDemo(zh=false) {
    const repo='expressjs/express';
    const revision='43fca52d28a422c8be48fd489cbd4f2d6152bab6';
    const steps=[
      ['App','HTTP','Create HTTP server','创建 HTTP 服务器',599],
      ['HTTP','HTTP','Listen for connections','监听连接',605],
      ['HTTP','App','Pass incoming request to app','把请求交给应用',38,'lib/express.js'],
      ['App','App','Link request and response','关联请求和响应',166],
      ['App','Router','Dispatch through router','将请求交给路由',177]
    ];
    return draft(steps.map(([from,to,en,cn,line,path='lib/application.js'])=>({
      from,to,text:zh?cn:en,
      ref:{path,line,href:'https://github.com/'+repo+'/blob/'+revision+'/'+path+'#L'+line}
    })),'snapshot',{repo,revision});
  }
  const api={inspect,address,documented,imports,infer,usage,expressDemo};
  if(typeof module==='object') module.exports=api;
  else root.Repository=api;
})(globalThis);

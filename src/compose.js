'use strict';
(function() {
  let mode='prose', job, result;
  const repoMode=()=>mode==='repo';
  const field=()=>$(repoMode()?'repo':'prompt');
  const sample=()=>repoMode()?'https://github.com/expressjs/express':
    t('The client sends a request to the API. The API queries the database. The database returns rows. The API returns JSON to the client.',
      '用户向商城提交订单，商城调用库存系统检查库存，库存系统返回结果，商城通知用户。');
  const errors={
    url:['Paste a repository root like https://github.com/owner/repo.','请输入仓库首页地址，例如 https://github.com/owner/repo。'],
    description:['Include the actors and what happens next. Try the sample below.','请写明谁做了什么，再用逗号分隔步骤。也可以点击「填入示例」。'],
    tooMany:['Use up to 6 participants and 40 steps. Shorten the input.','最多 6 个参与者和 40 步，请缩短描述。'],
    missing:['Repository unavailable. Check that it is public and has files.','未找到仓库，请检查地址、公开状态和仓库内容。'],
    limit:['GitHub denied the request or the public API limit was reached. Try later.','GitHub 拒绝请求或已达到访问限额，请稍后再试。'],
    large:['Repository tree exceeds 12 MB. Try describing one workflow.','仓库目录超过 12 MB，请改用文字描述其中一条流程。'],
    network:['Could not read GitHub. Check your connection to api.github.com and raw.githubusercontent.com.','无法获取 GitHub 文件，请检查是否能访问 api.github.com 和 raw.githubusercontent.com。'],
    noEvidence:['These files did not establish a flow. Try a description or a configured model.','所读文件不足以判断流程。可以改用文字描述，或选择已配置的 AI 模型。'],
    modelUnavailable:['Model unavailable. Check its name and local service, or switch to local rules.','所选模型不可用，请检查本机服务、模型名称或浏览器语言支持，也可以切回本地规则。'],
    modelOutput:['The model returned an invalid sequence. Try a shorter request.','模型输出无法转换为时序图，请缩短输入后重试。'],
    timeout:['Timed out. The current diagram is unchanged.','请求超时，原有动画已保留。'],
    invalid:['Could not generate a diagram. Try the sample or simplify the input.','未能生成动画，请简化输入或试用示例。']
  };
  function feedback(text='',failed=false) {
    $('feedback').hidden=!text;
    $('feedback').textContent=text;
    $('feedback').className=failed?'failed':'';
  }
  function stop() {
    if(job) job.abort();
    job=null;
    $('cancel').hidden=true;
    $('generate').hidden=false;
    $('composer').removeAttribute('aria-busy');
    feedback();
  }
  document.addEventListener('sequencechange',()=>{
    stop();
    result=null;
    $('report').hidden=true;
  });
  function report() {
    if (!result) return;
    const kinds={
      snapshot:['Bundled example inferred from source. Generate to read the latest files.','内置示例，根据指定版本的源码推断。点「生成动画」读取最新文件。'],
      example:['Illustrative example · details assumed.','主题示例，具体步骤为预设假设。'],
      rules:['Inferred from your description. Check direction and order.','已按文字推断，请核对方向和顺序。'],
      diagram:['From a sequence in the README.','来自 README 中已有的时序图。'],
      document:['Ordered process described in the README.','根据 README 的流程说明生成。'],
      modules:['Module dependencies only. Order follows imports.','模块依赖示意。按引入关系排列，不代表实际调用顺序。'],
      lifecycle:['Inferred request path. Check the cited calls.','根据源码调用推断的请求路径，请核对依据。'],
      operations:['Selected code operations in source order. Execution may differ.','按源码位置展示部分操作，实际执行顺序可能不同。'],
      usage:['Based on a usage example in the README.','根据 README 用法示例推断。'],
      model:['AI draft. Confirm inferred steps and references.','AI 草稿，请检查推断步骤和引用。']
    };
    $('report').hidden=false;
    $('origin').textContent=result.repo ? result.repo+(result.revision?' @ '+result.revision.slice(0,7):'') : t('Generated sequence','已生成动画');
    $('notice').textContent=t(...kinds[result.kind])+(result.files?t(' Sampled '+result.files.length+' files.',' 已读取 '+result.files.length+' 个文件。'):'')
      +(result.partial?t(' Some files were unavailable.',' 部分目录或文件未能读取。'):'');
    $('proof').hidden=!result.repo;
    $('evidence').replaceChildren();
    if (!result.repo) return;
    result.refs.forEach((ref,i)=>{
      const li=document.createElement('li');
      const step=document.createElement('button');
      step.textContent=data.messages[i].text;
      step.type='button';
      step.onclick=()=>jump(i);
      li.append(step);
      if (ref) {
        const link=document.createElement('a');
        link.href=ref.href;
        link.target='_blank';
        link.rel='noopener noreferrer';
        link.textContent=ref.path+'#L'+ref.line;
        li.append(link);
      } else li.append(t('Inference only','仅为推断'));
      $('evidence').append(li);
    });
  }
  function refresh() {
    const github=repoMode();
    $('proseMode').setAttribute('aria-pressed',!github);
    $('repoMode').setAttribute('aria-pressed',github);
    $('prompt').hidden=github;
    $('repo').hidden=!github;
    $('prompt').placeholder=github?'':sample();
    const engine=$('engine').value;
    $('model').hidden=engine!=='ollama';
    $('hint').textContent=(github?t('Reads public GitHub files. ','只读访问公开仓库。 '):'')+
      (engine==='rules'?(github?t('Static analysis only.','静态分析，不运行仓库代码。'):t('Runs offline. Use short sentences in order.','离线解析。按顺序写短句，用逗号分隔。')):
        engine==='browser'?t('Requires an installed browser model.','需浏览器已安装支持当前语言的模型。'):
        t('Installed model name · 127.0.0.1:11434','填入本机模型名 · 127.0.0.1:11434'));
    report();
  }
  function switchMode(value) {
    stop();
    mode=value;
    refresh();
    field().focus();
  }
  $('repoMode').onclick=()=>switchMode('repo');
  $('proseMode').onclick=()=>switchMode('prose');
  $('language').addEventListener('click',()=>{
    examples.express=Repository.expressDemo(zh).source;
    // A manual edit clears result, so changing language never overwrites work.
    if(result?.kind==='snapshot' && !job) {
      const saved=position;
      result=Repository.expressDemo(zh);
      source.value=result.source;
      load();
      draw(saved);
    }
    refresh();
  });
  $('engine').onchange=()=>{stop(); refresh();};
  $('try').onclick=()=>{stop(); field().value=sample(); field().focus();};
  $('cancel').onclick=stop;
  for (const el of [$('repo'),$('prompt'),$('model')]) el.addEventListener('input',stop);
  $('prompt').onkeydown=e=>{
    if ((e.ctrlKey||e.metaKey) && e.key==='Enter') {
      e.preventDefault();
      $('composer').requestSubmit();
    }
  };
  $('composer').onsubmit=async e=>{
    e.preventDefault();
    if (job) return;
    const input=field().value.trim();
    if (!repoMode() && /^https?:\/\//i.test(input)) {
      $('repo').value=input;
      switchMode('repo');
    }
    const engine=$('engine').value;
    const model=engine==='browser'?'browser':$('model').value.trim();
    if (engine==='ollama' && !model) {
      feedback(t(...errors.modelUnavailable),true);
      $('model').focus();
      return;
    }
    const ctrl=job=new AbortController();
    const signal=ctrl.signal;
    const timer=setTimeout(()=>ctrl.abort(),engine==='rules'?35000:120000);
    $('cancel').hidden=false;
    $('generate').hidden=true;
    $('composer').setAttribute('aria-busy','true');
    const progress=(stage,path)=>{
      if (job!==ctrl) return;
      feedback(stage==='tree'?t('Reading project tree…','正在读取项目目录…'):
        stage==='files'?t('Reading ','正在读取 ')+path:
        engine==='rules'?t('Tracing steps…','正在整理步骤…'):t('Waiting for the model…','正在等待模型生成…'));
    };
    try {
      const enhance=engine==='rules'?undefined:Intelligence.create({model,zh});
      progress('analyze');
      if (!input) throw new Error(repoMode()?'url':'description');
      const fresh=repoMode()?await Repository.inspect(input,{zh,signal,progress,enhance}):
        enhance?await enhance({description:input},signal):Flow.describe(input);
      if (job!==ctrl) return;
      if (signal.aborted) throw new Error('timeout');
      stop();
      playing=!reduced;
      replace(fresh.source,'custom');
      result=fresh;
      $('proof').open=false;
      report();
      if (innerWidth<=960) $('report').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
    } catch(err) {
      if(job!==ctrl) return;
      const code=signal.aborted?'timeout':err.message;
      stop();
      feedback(t(...(Object.hasOwn(errors,code)?errors[code]:repoMode()?errors.network:errors.invalid)),true);
    } finally {clearTimeout(timer);}
  };
  // Register the same example for the picker and the README shortcut.
  // Only an explicit submission starts a fetch.
  examples.express=Repository.expressDemo(zh).source;
  $('example').add(new Option('Express · GitHub','express'),$('example').querySelector('[value="custom"]'));
  function showDemo(){
    mode='repo';
    $('repo').value=sample();
    result=Repository.expressDemo(zh);
    $('proof').open=false;
  }
  $('example').addEventListener('change',()=>{
    if($('example').value==='express'){
      showDemo();
      refresh();
    }
  });
  if(location.hash==='#github'){
    replace(examples.express,'express');
    showDemo();
  }
  refresh();
})();

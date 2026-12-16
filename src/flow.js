// A deterministic, offline path for descriptions, lists and short topic prompts.
(function(root) {
  'use strict';
  const {parse} = typeof module === 'object' ? require('./sequence') : root.Sequence;
  const clean = value => String(value).replace(/[\x00-\x1f\x7f\uFFFE\uFFFF]+/g,' ').trim();
  const cut = (value,n) => {
    const chars = Array.from(clean(value));
    return chars.length > n ? chars.slice(0,n-1).join('')+'…' : chars.join('');
  };
  function draft(steps,kind,extra={}) {
    if (!steps.length) throw new Error('noFlow');
    if (steps.length > 40) throw new Error('tooMany');
    const ids = new Map();
    function id(name) {
      const key = clean(name).toLowerCase();
      if (!key) throw new Error('noFlow');
      if (!ids.has(key)) ids.set(key,{id:'P'+(ids.size+1),name:cut(name,24)});
      if (ids.size>6) throw new Error('tooMany');
      return ids.get(key).id;
    }
    const rows = steps.map(({from,to,text,reply}) => {
      if (!clean(text)) throw new Error('noFlow');
      return `    ${id(from)}${reply?'-->>':'->>'}${id(to)}: ${cut(text,100)}`;
    });
    const declarations = [...ids.values()].map(n=>`    participant ${n.id} as ${n.name}`);
    const source = ['sequenceDiagram',...declarations,...rows].join('\n');
    parse(source);
    return {source,kind,refs:steps.map(s=>s.ref || null),...extra};
  }

  // Only used when the user asks for an illustration of a topic, never for a repo.
  const topics = [
    [/登录|登陆|sign in|log[ -]?in/i,
      '用户|应用|用户服务|数据库','User|App|Account service|Database',
      ['01 提交登录请求/Start sign-in','12 验证用户/Check account','23 查询用户记录/Find user record','32!返回记录/Return record','21!验证通过/Confirm identity','10!显示个人主页/Show dashboard']],
    [/下单|网购|购物|订单|淘宝|checkout|place an order/i,
      '买家|商城|库存|支付平台','Buyer|Shop|Inventory|Payments',
      ['01 提交订单/Place order','12 预留商品/Reserve items','21!预留成功/Items reserved','13 发起支付/Request payment','31!支付成功/Payment confirmed','10!显示订单详情/Show order']],
    [/缓存|cache miss/i,'客户端|API|缓存|数据库','Client|API|Cache|Database',
      ['01 请求商品/Request product','12 查询缓存/Lookup','21!未命中/Miss','13 查询商品/Fetch product','31!返回商品/Return product','12 写入缓存/Fill cache','10!返回结果/Return result']],
    [/\brag\b|知识库|检索增强/i,'用户|助手|向量库|模型','User|Assistant|Vector store|Model',
      ['01 提出问题/Ask a question','12 检索相关文档/Search documents','21!返回相关片段/Return excerpts','13 提交问题和上下文/Send question and context','31!生成回答/Generate answer','10!展示回答和来源/Show answer and sources']],
    [/智能体|agent|工具调用|天气|weather/i,'用户|智能体|模型|工具','User|Agent|Model|Tool',
      ['01 提出问题/Ask a question','12 分析任务/Plan next action','21!选择工具/Choose tool','13 执行查询/Run query','31!返回数据/Return data','12 整理结果/Summarize result','21!生成回答/Generate reply','10!展示回答/Show answer']],
    [/大模型|机器人对话|聊天机器人|客服机器人|AI\s*客服|ChatGPT|chatbot|llm/i,'用户|应用|模型','User|App|Model',
      ['01 发送问题/Send question','11 组装对话上下文/Prepare conversation','12 提交提示词/Submit prompt','22 逐步生成文本/Generate tokens','21!返回文本片段/Stream text','10!展示回复/Display reply']],
    [/图像识别|图片识别|image classification/i,'用户|应用|预处理|模型','User|App|Preprocessor|Model',
      ['01 上传图片/Upload image','12 缩放与归一化/Resize and normalize','23 输入图像张量/Pass tensor','31!输出类别和分数/Return class scores','10!显示识别结果/Show prediction']],
    [/浏览器|访问网站|网页加载|page load/i,'用户|浏览器|DNS|服务器','User|Browser|DNS|Server',
      ['01 输入网址/Enter URL','12 解析域名/Resolve domain','21!返回地址/Return address','13 请求页面/Fetch page','31!返回网页/Return HTML','10!渲染页面/Render page']]
  ];
  function topic(input,zh) {
    const found=topics.find(([pattern])=>pattern.test(input));
    if (!found) return null;
    const actors=found[zh?1:2].split('|');
    const steps=found[3].map(row=>({from:actors[row[0]], to:actors[row[1]],
      reply:row[2]==='!',text:row.slice(3).split('/')[zh?0:1]}));
    return draft(steps,'example');
  }

  const cnVerb = /发送给|发送|发给|提交|发起|下单|登录|请求|调用|查询|访问|查找|查阅|检索|获取|读取|加载|写入|存入|保存|存储|推送|通知|交给|传递|传给|传输|转发|上传|下载|检查|验证|校验|返回|响应|回传|回复|反馈|接收|采集|检测|捕获|识别|处理|解析|计算|执行|触发|更新|显示|展示|生成|渲染|控制|驱动|启动|停止|打印|输出|输入|选择|点击|打开|创建|分析|提取|转换|进行|完成|支付|扣款|分配|收集|接到|接收到|收到|连接|调度|分发|提供|给/;
  const enVerb = /\b(sends?|posts?|submits?|places?|requests?|asks?|calls?|queries|query|fetch(?:es)?|reads?|loads?|writes?|saves?|stores?|checks?|validates?|returns?|responds?|replies|reply|receives?|captures?|collects?|process(?:es)?|generates?|renders?|displays?|shows?|notifies|notify|triggers?|starts?|runs?|executes?|creat(?:es|e)|updates?|forwards?|uploads?|downloads?|connects?|passes?|transmits?|detects?|converts?|analyzes?|looks? up|clicks?|opens?)\b/i;
  const service = /^(?:[A-Z][A-Za-z0-9_.-]*|[\p{Script=Han}]{1,8}?(?:系统|中心|服务|平台|模块|控制器|传感器|处理器|网关|电机|终端|机器人)|数据库|客户端|服务端|服务器|前端|后端|缓存|浏览器|用户|买家|商家|商城|仓库|网页|模型|助手|相机|机械臂|控制器|电机|传感器|屏幕|界面|应用|接口|网关|消息队列|向量库|支付平台|库存|订单服务|订单系统|支付系统|库存系统|物流系统)/u;
  const trimName = name => name.trim().replace(/^(the|an?)\s+/i,'').replace(/^(再|由|并|让|当|接着|此时|先|将)/,'').trim();
  const clauses = input => input.replace(/(?:然后|接着|随后|最后|之后|并且|并将|再由|接下来|紧接着|\b(?:and\s+)?then\b|\bfinally\b)/gi,'，')
    .split(/[，。；、！？,;!?\n]+|\.(?=\s|$)/).map(s=>s.trim().replace(/^(?:[-*•]|\d+[.)、])\s*/,'').trim()).filter(Boolean);

  function describe(input) {
    input=input.trim();
    if (!input || input.length>4000) throw new Error('description');
    const zh=/[\u3400-\u9fff]/.test(input);
    const parts=clauses(input);
    if (parts.length===1 && /(?:→|->|=>)/.test(input)) {
      const chain=input.split(/\s*(?:→|->|=>)\s*/).map(trimName);
      if (chain.some(x=>!x)) throw new Error('description');
      return draft(chain.slice(1).map((to,i)=>({from:chain[i],to,text:zh?'传递给'+to:'Pass to '+to})),'rules');
    }
    if (parts.length===1 && !/调用|查询|提交|驱动|发送|请求|上传|下单给|sends?|queries|calls?/i.test(input.replace('工具调用','')) && (input.length<22 || /原理|流程|怎么|如何|描述|演示|解释|动画|how |explain |show me|workflow/i.test(input))) {
      const example=topic(input,zh);
      if (example && !/向|发给|发送给|\bto\b/i.test(input)) return example;
    }
    const parsed=parts.map(raw=>{
      const cn=/[\u3400-\u9fff]/.test(raw);
      let s=raw.replace(/^(?:请|帮我|演示|展示一下|首先|先|再|并|然后|first\s+|next\s+|and\s+)/i,'').trim();
      const verb=cn?cnVerb:enVerb;
      const directed=cn && s.match(/^(.{0,18}?)(?:向|从|给|对)(.{1,18}?)(发送|提交|发起|请求|查询|读取|获取|返回|推送|传递|上传|调用|转发|写入|下载|回复|反馈|传输|回传|索取|报告)(.+)?$/);
      if (directed) return {raw,from:trimName(directed[1]),to:trimName(directed[2]),text:directed[3]+(directed[4]||'')};
      const moved=cn && s.match(/^(.{0,16}?)(?:把|将)(.+?)(发送给|发送到|发给|传给|传到|转发给|转交给|传递给|提交给|交给|返回给|推送给|上传到|存入|写入|保存到|输出到|传输到|送到|交由)(.+)$/);
      if (moved) return {raw,from:trimName(moved[1]),to:trimName(moved[4]),text:moved[3].replace(/[给到]$/,'')+moved[2]};
      const prefix=cn && s.match(/^(用户|买家|商家|商城|控制器|电机|传感器|机器人|支付平台|支付系统|库存系统|订单系统|订单服务|库存服务|支付服务|查询服务|登录服务|用户服务|消息队列|客户端|浏览器|服务器|服务端|应用|系统|数据库|接口|模型|网关|缓存|前端|后端|助手|相机|机械臂|屏幕|界面|API|[A-Za-z][\w.-]*)/);
      const first=prefix?.[0] || (cn?s.match(service)?.[0]:'');
      const skip=first && verb.test(s.slice(first.length)) ? first.length : 0;
      const match=verb.exec(s.slice(skip));
      if (!match) {
        if (prefix && prefix[0].length<s.length) return {raw,from:prefix[0],to:'',text:s.slice(prefix[0].length)};
        return {raw,from:'',to:'',text:s};
      }
      const pos=match.index+skip;
      let from=trimName(s.slice(0,pos)).replace(/(?:把|将|在|通过|发货后|收到后).*$/,'').trim();
      const v=match[0], rest=s.slice(pos+v.length).trim();
      let text=s.slice(pos),to='';
      const destination=cn?rest.match(/^(.+?)(?:发送给|发给|传给|给|到|至)([^，。]+)$/):rest.match(/^(.+?)\s+(?:to|from|into|via)\s+(.+)$/i);
      if (!cn && /^to\s+/i.test(rest)) {
        to=trimName(rest.slice(3));
      } else if (cn && /^给.+/.test(rest)) {
        to=trimName(rest.slice(1));
      } else if (destination) {
        to=trimName(destination[2]);
        text=cn?v+destination[1]:v+' '+destination[1];
      } else if (cn && /^(调用|查询|访问|请求|通知|读取|检查|连接|驱动|控制|交给|传给|写入|存入|给|发送给|发给|触发|调度)$/.test(v)) {
        const target=rest.match(/^(?:控制器|电机|传感器|用户|商城|客户端|API)(?=发送|获取|传输|请求|提交|启动|接收|处理|控制|调用|查询|读取|$)/)?.[0] || rest.match(service)?.[0] || (/^(调用|访问|通知|连接|驱动|控制|交给|传给|给|发送给|发给|触发)$/.test(v)?rest.split(cnVerb)[0]:'');
        if (target) {
          to=target;
          const suffix=rest.slice(target.length);
          if (suffix) text=suffix.replace(/^的/,'') || text;
        }
      } else if (!cn && /^(?:call|quer|check|ask|notif|connect|trigger|fetch|read|request|send)/i.test(v)) {
        const target=trimName(rest.replace(/^to\s+/i,'').split(/\s+(?:for|to|about|with|and)\s+/i)[0]);
        if (target && (/^(?:call|quer|ask|notif|connect|trigger)/i.test(v) || /api|server|cache|database|store|service|client|worker|gateway|model/i.test(target))) to=target;
      }
      return {from,to,text,raw};
    });
    const steps=[];
    const initial=parsed.find(p=>p.from)?.from || (zh?'用户':'User');
    const system=zh?'系统':'System';
    const callers=new Map();
    for (const [i,p] of parsed.entries()) {
      const last=steps.at(-1);
      const reply=/^(返回|响应|回传|回复|反馈|显示|展示|returns?|repl|respond|display|show)/i.test(p.text);
      let from=p.from || last?.to || initial;
      if (from==='模型' && last?.to==='大模型') from=last.to;
      const next=parsed[i+1]?.from;
      const same=(a,b)=>a?.toLowerCase()===b?.toLowerCase();
      let to=p.to;
      if (to && next && next.startsWith(to) && /^(系统|平台|服务|模块)$/.test(next.slice(to.length))) to=next;
      if (!to && reply) to=callers.get(from.toLowerCase()) || (same(from,initial)?system:initial);
      if (!to && next && !same(next,from)) to=next;
      if (!to) to=(!i && same(from,initial) && !same(from,system) && !/^(?:接收|收到|采集|检测|receives?|collects?)/i.test(p.text))?system:from;
      if (!same(from,to) && !reply) callers.set(to.toLowerCase(),from);
      steps.push({from,to,text:p.text,reply});
    }
    if (steps.length===1 && !parsed[0].to && !parsed[0].from) throw new Error('description');
    return draft(steps,'rules');
  }

  const api={draft,describe,cut};
  if (typeof module==='object') module.exports=api;
  else root.Flow=api;
})(globalThis);

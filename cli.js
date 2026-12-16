#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {parse} = require('./src/sequence');
const {render} = require('./src/render');

const usage = [
  'node cli.js <input.mmd|-> [output.svg] [--seconds 2] [--step 1]',
  'node cli.js --text "A sends data to B. B returns a result." [output.svg]',
  'node cli.js --github https://github.com/owner/repo [output.svg] [--zh]',
  'Add --mermaid for editable source instead of SVG. Use --ollama MODEL for local AI.'
].join('\n');
async function main() {
try {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log(usage);
    process.exit(0);
  }
  const options = {}, files = [];
  let mode, value, model, zh=false, mermaid=false;
  while (args.length) {
    const arg = args.shift();
    if (arg === '--seconds') options.seconds = Number(args.shift());
    else if (arg === '--step') options.frame = Number(args.shift()) - 1;
    else if (arg === '--text' || arg === '--github') {
      if (mode) throw new Error(usage);
      mode=arg;
      value=args.shift();
      if (!value) throw new Error(usage);
    }
    else if (arg === '--mermaid') mermaid=true;
    else if (arg === '--zh') zh=true;
    else if (arg === '--ollama') {
      model=args.shift();
      if (!model) throw new Error(usage);
    }
    else if (arg.startsWith('-') && arg !== '-') throw new Error(usage);
    else files.push(arg);
  }
  const input=mode?value:files.shift(), output=files.shift();
  const extension=mermaid?/\.mmd$/i:/\.svg$/i;
  if (!input || files.length || (output && !extension.test(output)) || (!mode && (model || zh || mermaid))) throw new Error(usage);
  if (!mode && output && path.resolve(input) === path.resolve(output)) throw new Error('Choose a separate output file');
  let source;
  if (mode) {
    const signal=AbortSignal.timeout(model?120000:35000);
    const enhance=model?require('./src/intelligence').create({zh,model}):undefined;
    const flow=mode==='--github'
      ? await require('./src/repository').inspect(input,{zh,signal,enhance})
      : enhance?await enhance({description:input},signal):require('./src/flow').describe(input);
    source=flow.source;
    console.error('seqbeam · '+flow.kind+(flow.repo?' · '+flow.repo:''));
    flow.refs.forEach((ref,i)=>{if (ref?.href) console.error((i+1)+' '+ref.href);});
  } else source=fs.readFileSync(input==='-'?0:input,'utf8');
  const result = mermaid ? source+'\n' : render(parse(source), options);
  if (output) fs.writeFileSync(output, result);
  else process.stdout.write(result);
} catch (error) {
  console.error('seqbeam · ' + error.message);
  process.exitCode = 1;
}
}
main();

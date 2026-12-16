// Create a standalone file from the same assets as the static site.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const icon = Buffer.from(read('mark.svg')).toString('base64');
const html = read('index.html')
  .replaceAll('"mark.svg"', `"data:image/svg+xml;base64,${icon}"`)
  .replace('<link rel="stylesheet" href="studio.css">', () => `<style>${read('studio.css')}</style>`)
  .replace(/^[ \t]*<script defer src="src\/\w+\.js"><\/script>\r?\n/gm,'')
  .replace('</body>', () => ['sequence','objects','render','examples','flow','repository','intelligence','studio','compose']
    .map(name => '<script>\n'+read('src/'+name+'.js').replace(/<\/script/gi,'<\\/script')+'\n</script>')
    .join('\n')+'\n</body>');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/seqbeam.html',html);

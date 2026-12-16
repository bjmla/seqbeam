// A local origin for browsers that restrict file:// access to localhost.
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const html=readFileSync(__dirname+'/dist/seqbeam.html');
const server=createServer((req,res)=>{
  if (req.method!=='GET'|| !['/','/index.html'].includes(req.url)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(html);
});
server.listen(4173,'127.0.0.1',()=>console.log('Seqbeam · http://127.0.0.1:4173'));

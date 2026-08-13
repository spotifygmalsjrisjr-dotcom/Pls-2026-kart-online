const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const WebSocket=require("ws");
const PORT=process.env.PORT||3000;
const players=new Map(), requests=new Map();

const server=http.createServer((req,res)=>{
 let p=req.url.split("?")[0]; if(p==="/")p="/index.html";
 const file=path.join(__dirname,p);
 if(!file.startsWith(__dirname)){res.writeHead(403);return res.end();}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end("Not found");}
  res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(data);
 });
});
const wss=new WebSocket.Server({server});
const send=(ws,m)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m))};
function broadcast(){const list=[...players.values()].map(p=>({id:p.id,name:p.name}));for(const p of players.values())send(p.ws,{type:"players",players:list});}
function uniqueName(name){let n=name,i=2;while([...players.values()].some(p=>p.name.toLowerCase()===n.toLowerCase()))n=name+" "+i++;return n}
function score(){return Math.floor(Math.random()*5)}
wss.on("connection",ws=>{
 let me=null;
 ws.on("message",raw=>{
  let m;try{m=JSON.parse(raw)}catch{return}
  if(m.type==="join"){
   const name=uniqueName(String(m.name||"Oyuncu").slice(0,18));
   me={id:crypto.randomUUID(),name,ws,rights:20};players.set(me.id,me);
   send(ws,{type:"rights",rights:20});send(ws,{type:"notice",text:"Hoş geldin "+name+"! Diğer oyuncular aşağıda görünecek."});broadcast();return;
  }
  if(!me)return;
  if(m.type==="pack_open"){
   if(me.rights<=0){send(ws,{type:"notice",text:"20 kart hakkını kullandın."});return}
   me.rights--;send(ws,{type:"rights",rights:me.rights});return;
  }
  if(m.type==="match_request"){
   const target=players.get(m.to);if(!target)return;
   const id=crypto.randomUUID();requests.set(id,{from:me.id,to:target.id});
   send(target.ws,{type:"match_request",requestId:id,from:me.name});return;
  }
  if(m.type==="match_decline"){requests.delete(m.requestId);return}
  if(m.type==="match_accept"){
   const r=requests.get(m.requestId);if(!r||r.to!==me.id)return;
   const a=players.get(r.from),b=players.get(r.to);requests.delete(m.requestId);if(!a||!b)return;
   const sa=score(),sb=score();
   const result={type:"match_result",a:a.name,b:b.name,scoreA:sa,scoreB:sb};
   send(a.ws,result);send(b.ws,result);return;
  }
 });
 ws.on("close",()=>{if(me){players.delete(me.id);for(const [id,r] of requests)if(r.from===me.id||r.to===me.id)requests.delete(id);broadcast()}});
});
server.listen(PORT,()=>console.log("PLS 2026 online on port "+PORT));
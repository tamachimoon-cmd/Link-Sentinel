import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanSite } from './scanner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
function json(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(data));}
async function bodyJson(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>32000)throw new Error('Corpo da requisição excede 32 KB.');chunks.push(chunk);}if(!chunks.length)return{};try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new Error('JSON inválido.');}}
async function staticFile(pathname,res){const relative=pathname==='/'?'index.html':pathname.slice(1);const filePath=path.resolve(publicDir,relative);if(!filePath.startsWith(publicDir))return false;try{const data=await fs.readFile(filePath);res.writeHead(200,{'content-type':mime[path.extname(filePath)]??'application/octet-stream'});res.end(data);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}}
export function createLinkSentinelServer({scanner=scanSite}={}){return http.createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');try{if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{status:'ok',version:'0.1.0'});if(req.method==='POST'&&url.pathname==='/api/scan'){const body=await bodyJson(req);return json(res,200,await scanner(body.url,{maxPages:body.maxPages,maxLinks:body.maxLinks}));}if((req.method==='GET'||req.method==='HEAD')&&await staticFile(url.pathname,res))return;return json(res,404,{error:'Rota não encontrada.'});}catch(error){return json(res,400,{error:error.message||'Falha inesperada.'});}});}

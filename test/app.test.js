import test from 'node:test';
import assert from 'node:assert/strict';
import { createLinkSentinelServer } from '../src/app.js';
async function withServer(scanner,fn){const server=createLinkSentinelServer({scanner});await new Promise(r=>server.listen(0,'127.0.0.1',r));const {port}=server.address();try{await fn(`http://127.0.0.1:${port}`)}finally{await new Promise(r=>server.close(r))}}
test('health check responde',async()=>{await withServer(async()=>({}),async(base)=>{const response=await fetch(`${base}/api/health`);assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:'ok',version:'0.1.0'})})});
test('POST /api/scan devolve relatório',async()=>{const fake={rootUrl:'https://example.com/',summary:{checked:1},results:[]};await withServer(async()=>fake,async(base)=>{const response=await fetch(`${base}/api/scan`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'https://example.com'})});assert.equal(response.status,200);assert.deepEqual(await response.json(),fake)})});

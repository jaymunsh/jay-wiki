import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {WebSocket} from 'ws';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('socket origin check accepts the canonical and extra origins only',{timeout:10000},async()=>{
 const dataDir=await mkdtemp(join(tmpdir(),'omok-origin-'));
 const port=32000+Math.floor(Math.random()*10000);
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),DATA_DIR:dataDir,PUBLIC_ORIGIN:'https://game.leneu.store',EXTRA_ORIGINS:'https://game.leneu.cloud'}});
 try{
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Server startup timed out')),3000);server.stdout.on('data',raw=>{if(raw.toString().includes('"event":"listening"')){clearTimeout(timeout);resolve();}});server.once('error',reject);});
  const opens=origin=>new Promise(resolve=>{const ws=new WebSocket(`ws://localhost:${port}/`,{origin});ws.on('open',()=>{ws.close();resolve(true);});ws.on('error',()=>resolve(false));});
  assert.equal(await opens('https://game.leneu.store'),true);
  assert.equal(await opens('https://game.leneu.cloud'),true);
  assert.equal(await opens('https://game.leneu.store.evil'),false);
  assert.equal(await opens(`http://localhost:${port}`),false);
 }finally{server.kill();await rm(dataDir,{recursive:true,force:true});}
});

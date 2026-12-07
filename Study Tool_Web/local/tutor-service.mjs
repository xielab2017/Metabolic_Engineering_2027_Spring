// Same-origin, request-scoped recommendations for the local FluxLab preview.
// This module has no student database. The browser supplies an evidence snapshot.
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadTutorIndex,tutorCandidates} from '../js/tutor-retrieval.js';
const defaultData = fileURLToPath(new URL('../data/',import.meta.url));
const ollamaChat = 'http://127.0.0.1:11434/api/chat';
const bodyLimit = 12*1024;
const localHosts = new Set(['localhost','127.0.0.1','[::1]']);

function reply(res,status,body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(body));
}
async function evidence(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) throw Object.assign(new Error('Expected JSON'),{status:415});
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>bodyLimit) throw Object.assign(new Error('Evidence payload too large'),{status:413});
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function isLocal(req) {
  try {
    const host=new URL('http://'+req.headers.host);
    if (!localHosts.has(host.hostname) || host.username || host.password || host.pathname!=='/') return false;
    if (req.headers['sec-fetch-site']==='cross-site') return false;
    return !req.headers.origin || req.headers.origin===host.origin;
  } catch { return false; }
}
async function chooseSupport(model,fetchImpl,signal,evidence,lesson,index) {
  const metadata=await fetchImpl('http://127.0.0.1:11434/api/show',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({model})});
  if (!metadata.ok) throw Error('Model unavailable');
  const info=await metadata.json();
  // A locally named alias can refer to a hosted model. Require a GGUF weight blob
  // before sending even the limited course evidence to the local chat endpoint.
  if (info.remote_model || info.remote_host || info.details?.format!=='gguf' ||
      !/^FROM\s+[^\r\n]*[\\/]blobs[\\/]sha256-[0-9a-f]{64}\s*$/mi.test(info.modelfile||'')) throw Error('Local weights not confirmed');
  // The model selects an existing concept; generated free text never becomes course material.
  const choices=lesson.supporting.map((card,index)=>({index,title:card.title,summary:card.summary}));
  const schema={type:'object',properties:{index:{type:'integer',enum:choices.map(c=>c.index)}},required:['index'],additionalProperties:false};
  const event={stage:lesson.reason,studied:evidence.activities||[],
    question:lesson.triggerId?index.questions.get(lesson.triggerId).title[evidence.lang]:null,
    firstReading:lesson.primary.title,choices};
  const response=await fetchImpl(ollamaChat,{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({
      model,stream:false,format:schema,options:{temperature:0,seed:7,num_predict:32},
      messages:[{role:'system',content:'You are selecting a second textbook passage for a third-year student. Pick the candidate that best explains the question and complements the first reading. Return JSON with the integer index from the provided choices.'},
        {role:'user',content:JSON.stringify(event)}]
    })});
  if (!response.ok) throw Error('Model unavailable');
  const answer=JSON.parse((await response.json()).message.content);
  if (!answer || Object.keys(answer).length!==1 || !Number.isInteger(answer.index) || !lesson.supporting[answer.index]) throw Error('Invalid model selection');
  return lesson.supporting[answer.index];
}
export async function createTutorHandler({dataDir=defaultData,model=process.env.FLUXLAB_TUTOR_MODEL || '',timeoutMs=30000,fetchImpl=fetch}={}) {
  if (typeof model!=='string' || model && (!/^[\w][\w.:-]{0,127}$/.test(model) || /(?:^|[-:])cloud(?:$|[-:])/i.test(model))) throw Error('Choose a local Ollama model tag.');
  if (!Number.isInteger(timeoutMs) || timeoutMs<1 || timeoutMs>180000) throw Error('Invalid model time budget');
  const index=await loadTutorIndex(async name=>JSON.parse(await readFile(path.join(dataDir,name+'.json'),'utf8')));
  let active=0;
  return async function tutorRequest(req,res) {
    const route=req.url?.split('?')[0];
    if (!route?.startsWith('/api/tutor/')) return false;
    if (!isLocal(req)) { reply(res,403,{error:'local_origin_required'}); return true; }
    if (route==='/api/tutor/status' && req.method==='GET') {
      reply(res,200,{version:1,modelConfigured:Boolean(model),retention:'none'}); return true;
    }
    if (route!=='/api/tutor/recommend' || req.method!=='POST') {
      const known=['/api/tutor/status','/api/tutor/recommend'].includes(route);
      reply(res,known?405:404,{error:known?'method_not_allowed':'unknown_route'}); return true;
    }
    let snapshot,lesson;
    try {
      snapshot=await evidence(req);lesson=tutorCandidates(index,snapshot);
    } catch (err) { reply(res,err.status||400,{error:'invalid_evidence'});return true; }
    let mode='rules',fallback=null,second=lesson.supporting[0];
    if (model && active<2) {
      const client=new AbortController();
      const disconnect=()=>client.abort();
      res.once('close',disconnect);
      const signal=AbortSignal.any([client.signal,AbortSignal.timeout(timeoutMs)]);
      active++;
      try {second=await chooseSupport(model,fetchImpl,signal,snapshot,lesson,index);mode='ollama';}
      catch {fallback='model_unavailable_or_invalid';}
      finally {res.removeListener('close',disconnect);active--;}
    } else if (model) fallback='model_busy';
    reply(res,200,{mode,modelConfigured:Boolean(model),fallback,reason:lesson.reason,triggerId:lesson.triggerId,cards:[lesson.primary,second]});
    return true;
  };
}

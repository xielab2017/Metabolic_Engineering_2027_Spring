#!/usr/bin/env node
import http from 'node:http';
import {createTutorHandler} from './tutor-service.mjs';
import fs from 'node:fs';
import {realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../', import.meta.url));
const reading = path.resolve(site, '../reading');
const siteName = path.basename(site);
const sitePath = '/' + siteName + '/';
const siteUrl = '/' + encodeURIComponent(siteName) + '/';
const pages = /^(?:index|account|lab|example|experiment|figure|sources|week[1-8])\.html$/;
const assetFolders = new Set(['assets', 'css', 'data', 'js', 'materials', 'vendor']);

const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const port = Number(portIndex >= 0 ? args[portIndex + 1] : process.env.FLUXLAB_PORT || 8765);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use --port with an integer from 1024 to 65535.');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.csv': 'text/csv; charset=utf-8', '.r': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.zip': 'application/zip', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
async function publishedFile(root, components) {
  // Resolve symlinks before serving files from the two public directories.
  const base = await realpath(root);
  const file = await realpath(path.join(base, ...components));
  if (!file.startsWith(base + path.sep)) return null;
  const info = await stat(file);
  return info.isFile() ? {file, info} : null;
}

async function locate(pathname) {
  const parts = pathname.split('/').slice(1);
  if (parts.some(p => !p || p.startsWith('.') || p.includes('\\'))) return null;
  const [mount, ...tail] = parts;
  if (mount === siteName) {
    const publicPage = tail.length === 1 && (pages.test(tail[0]) || tail[0] === 'build-info.json');
    if (publicPage || (tail.length >= 2 && assetFolders.has(tail[0]))) return publishedFile(site, tail);
  }
  if (mount === 'reading' && tail.length === 2 && ['en', 'zh'].includes(tail[0]) && /\.docx$/i.test(tail[1])) {
    return publishedFile(reading, tail);
  }
  return null;
}

// Prefer the small installed bilingual model. A clean machine starts in reading-match mode.
let model=process.env.FLUXLAB_TUTOR_MODEL;
if(model===undefined){
  try{
    const tags=new URL('/api/tags','http://127.0.0.1:11434');
    const response=await fetch(tags,{signal:AbortSignal.timeout(1000),redirect:'error'});
    const installed=(await response.json()).models;
    if(installed?.some(item=>item.name==='qwen2.5:0.5b'))model='qwen2.5:0.5b';
  }catch{}
}
const tutor=await createTutorHandler({model});
const server = http.createServer(async (req, res) => {
  try {
    if (await tutor(req,res)) return;
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, {Allow: 'GET, HEAD'}); return res.end('Method not allowed'); }
    let pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname.includes('\0') || pathname.includes('\\') || pathname.split('/').includes('..')) {
      res.writeHead(400); return res.end('Invalid path');
    }
    if (pathname === '/' || pathname === '/' + siteName) { res.writeHead(302, {Location: siteUrl}); return res.end(); }
    if (pathname === '/api/classroom/session') {
      res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'});
      return res.end(req.method === 'HEAD' ? undefined : JSON.stringify({status:'guest',ready:false}));
    }
    if (pathname === sitePath + 'tutor-runtime.json') {
      res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'});
      return res.end(req.method === 'HEAD' ? undefined : JSON.stringify({api:true,modelConfigured:Boolean(model)}));
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const result = await locate(pathname);
    if (!result) { res.writeHead(404); return res.end('File not found'); }
    const {file, info} = result;
    res.writeHead(200, {'Content-Type':mime[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length':info.size, 'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff'});
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    const missing = error.code === 'ENOENT' || error.code === 'ENOTDIR';
    if (!res.headersSent) res.writeHead(missing ? 404 : 400);
    res.end(missing ? 'File not found' : 'Invalid request');
  }
});
server.on('error', (error) => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Stop the previous preview, or explicitly choose another port (a different port has separate browser progress).` : error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`FluxLab: http://127.0.0.1:${port}${siteUrl}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));

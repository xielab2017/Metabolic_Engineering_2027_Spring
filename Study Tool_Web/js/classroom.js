import { chooseLanguage, textOf } from './i18n.js';
import { STATE_KEY } from './state.js';
import { classroomUrl } from './classroom-entry.js';

const $ = id => document.getElementById(id);
const copy = {
  skip:['跳至班级','Skip to class'],overview:['学习总览','Course overview'],
  title:['我的班级','My class'],course:['代谢工程 · 2027 春季','Metabolic Engineering · Spring 2027'],
  join:['进入课程班级','Enter your class'],joinDesc:['使用微信登录，查看自己的 A2 草稿和提交回执。','Sign in with WeChat to open your A2 draft and submission receipt.'],
  login:['微信登录','Sign in with WeChat'],demoLogin:['进入本机演示','Open local demo'],
  guest:['以访客身份浏览课程','Browse the course as a guest'],
  unavailable:['此入口暂未接通班级登录。你仍可进入课程阅读教材、操作模拟器，或向任课教师索取班级入口。','Class sign-in is unavailable here. You can explore the course as a guest or ask your instructor for the class link.'],
  demo:['本机演示 · 请使用虚构资料','Local demo · Use fictitious details'],
  enrol:['首次登录登记','First-time registration'],
  enrolDesc:['请填写选课时使用的姓名、学号，以及本人可以接收课程通知的邮箱和电话。所有项目均为必填。','Enter your name and student number as enrolled, and an email address and phone number where course staff can reach you. All fields are required.'],
  showLink:['已登记过？关联此微信入口','Already registered? Link this WeChat sign-in'],
  showEnrol:['返回首次登录登记','Back to first-time registration'],
  linkTitle:['关联已有班级身份','Link your existing enrolment'],
  linkHelp:['如果你已在另一端登记，请向任课教师核验身份后索取专属关联码，在这里关联同一份课程档案。','If you enrolled through a different WeChat sign-in, ask your instructor to verify your identity and issue a personal linking code for your existing class record.'],
  linkCode:['个人关联码','Personal linking code'],linkButton:['关联并进入班级','Link and enter class'],
  invalid_link:['请核对学号和专属关联码，或联系教师。','Check your student number and personal linking code, or contact your instructor.'],
  oauthRetry:['微信授权未完成，请重新登录。','WeChat authorisation did not complete. Please sign in again.'],
  provider_unavailable:['暂时无法连接微信，请稍后重试。','WeChat is temporarily unavailable. Please try again later.'],
  invalid_oauth_state:['此次微信登录已失效，请重新发起登录。','This sign-in has expired. Start a new WeChat sign-in.'],
  name:['姓名','Full name'],studentId:['学号','Student number'],email:['电子邮件','Email address'],phone:['联系电话','Phone number'],
  invite:['个人选课邀请码','Personal enrolment code'],inviteHelp:['使用任课教师单独发给你的邀请码。','Use the enrolment code sent to you individually by your instructor.'],
  privacy:['姓名、学号和联系方式用于核对选课身份及课程联系。课程后台保存登记资料、登录记录和你保存或提交的 A2 内容。只有获授权的课程管理人员可查看学生记录。','Course staff use these details to match your enrolment and contact you about the course. The course service stores your profile, sign-in records and A2 work you save or submit. Access to student records is restricted to authorised course staff.'],
  enrolButton:['登记并进入班级','Register and enter class'],logout:['退出登录','Sign out'],
  assignment:['A2 · 遗传设计卡','A2 · Genetic design card'],
  task:['记录你的干预方案、对照和预期结果，说明哪些证据会改变你的判断。保存草稿可在其他设备继续编辑；正式提交后会生成回执。','Record your proposed interventions, controls and expected results. Explain which evidence would change your judgement. Save a draft to continue on another device, or submit it for a receipt.'],
  workbench:['打开第二周工作台','Open the week 2 workbench'],importTitle:['带入自己的工作台记录','Bring in your workbench notes'],
  importInfo:['先预览这台设备上的 A2 记录，或选择你从工作台导出的 A2 JSON 文件。确认是自己的记录后，可以把文字加入下方草稿。','Preview A2 work on this device or select an A2 JSON file exported from your workbench. Check that the work is yours before adding it to your draft.'],
  preview:['预览本机 A2','Preview A2 on this device'],chooseFile:['选择 A2 导出文件','Choose an A2 export file'],insert:['把预览内容加入草稿','Add preview to draft'],
  answer:['我的 A2 内容','My A2 work'],save:['保存班级草稿','Save class draft'],submit:['正式提交 A2','Submit A2'],retry:['重新读取草稿','Retry loading draft'],
  conflict:['其他页面已更新这份草稿。请先比较两个版本。','Another page has updated this draft. Compare the two versions before continuing.'],
  compare:['显示服务器版本','View server version'],useRemote:['使用服务器版本','Use server version'],keepLocal:['保留我的编辑继续修改','Keep my edits and continue'],
  loading:['正在检查登录状态…','Checking sign-in…'],loadDraft:['正在读取班级草稿…','Loading class draft…'],
  signedOut:['已退出登录。','You are signed out.'],saved:['已保存班级草稿。','Class draft saved.'],submitted:['A2 已正式提交。','A2 submitted.'],
  dirty:['有尚未保存的修改。','You have unsaved changes.'],loadFailed:['草稿读取失败，请重试。','The draft could not be loaded. Please retry.'],
  recover:['连接中断。请保留本页并重试刚才的操作。','Connection interrupted. Keep this page open and retry your action.'],
  noNotes:['未找到可带入的 A2 文字。','No A2 text was found to import.'],badFile:['请选择工作台导出的 A2 JSON 文件（最大 2 MB）。','Choose an A2 JSON export from your workbench (up to 2 MB).'],
  tooLong:['草稿最多可保存 20,000 个字符。请先缩短内容。','A draft can hold up to 20,000 characters. Shorten the text first.'],
  blank:['请先填写 A2 内容再正式提交。','Write your A2 response before submitting.'],emptyRemote:['服务器上的草稿为空。','The server draft is empty.'],
  reauthenticate:['登录状态已改变，请重新登录账号。','Your sign-in has changed. Please sign in again.'],
  unsavedExit:['退出后将放弃当前页面尚未保存的输入，确定退出吗？','Sign out and discard unsaved input on this page?'],
  workbenchNotes:['教材观察','Reading observations'],readyRegister:['已完成登记。','Registration complete.'],
  invalid_name:['请填写有效姓名（最多 80 个字符）。','Enter your name (up to 80 characters).'],
  invalid_student_id:['请检查学号，可使用字母、数字、短横线和下划线。','Check your student number. Use letters, numbers, hyphens or underscores.'],
  invalid_email:['请检查电子邮件地址。','Check your email address.'],invalid_phone:['请输入有效电话。座机请加区号，境外号码请加国家区号。','Enter a valid phone number. Include the area code for a landline or the country code for an international number.'],
  invalid_invite:['请核对本人的学号和邀请码，或联系教师补发。','Check your student number and enrolment code, or ask your instructor for a new code.'],
  already_registered:['该选课身份已绑定，请联系教师核对。','This enrolment is already linked. Contact your instructor.'],
  too_many_attempts:['尝试次数过多，请稍后再试。','Too many attempts. Please try again later.'],
  login_unavailable:['微信登录暂不可用，请联系教师。','WeChat sign-in is unavailable. Contact your instructor.'],
  submission_conflict:['此次提交标识与已有版本冲突，请重新读取草稿。','This submission conflicts with an existing version. Reload the draft.'],
  failed:['操作未完成，请稍后重试。','The request did not complete. Please try again.']
};
let storage;
try { storage = window.localStorage; } catch {}
let lang = chooseLanguage(storage, navigator);
let session = null, classWork = null, remote = null, pendingSubmission = null;
let registeredBusy = false, needsCompare = false, locked = false;
let importTexts = null;
const notices = new Map();
const tr = key => copy[key][lang === 'zh' ? 0 : 1];
const apiBase = '/api/classroom';
let sessionChannel;
try { sessionChannel = new BroadcastChannel('fluxlab-classroom-session'); } catch {}
const ownPortal = new URL(classroomUrl(), location.href);
const externalPortal = ownPortal.origin !== location.origin || ownPortal.pathname !== location.pathname;
const t = (zh,en) => lang === 'zh' ? zh : en;

function say(id,key='',error=false) {
  notices.set(id,{key,error});
  $(id).textContent = key ? tr(key) : '';
  $(id).dataset.error = error ? 'true' : 'false';
}
function renderPersonal() {
  const name = session?.profile?.name || '';
  $('welcome').textContent = t(name+'的班级','Welcome, '+name);
  const receipt = classWork?.receipt;
  $('receipt').hidden = !receipt;
  if (receipt) {
    const date = new Date(receipt.submittedAt);
    const when = Number.isNaN(date.getTime()) ? '' : date.toLocaleString(lang === 'zh'?'zh-CN':'en-GB');
    $('receipt').textContent = t('最近提交回执 · A2 第 '+receipt.version+' 版 · ','Latest submission receipt · A2 version '+receipt.version+' · ')+when;
  }
}
function language() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  document.title = tr('title')+' · FluxLab';
  document.querySelectorAll('[data-copy]').forEach(el => {el.textContent=tr(el.dataset.copy);});
  document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===lang)));
  for(const [id,notice] of notices) say(id,notice.key,notice.error);
  $('switch-link').textContent=tr($('link-form').hidden?'showLink':'showEnrol');
  if(session?.demo) $('login').textContent=tr('demoLogin');
  if(importTexts) $('preview-text').textContent = importTexts[lang];
  if(remote) $('remote-text').textContent = remote.draft.text || tr('emptyRemote');
  renderPersonal();
}
document.querySelectorAll('[data-lang]').forEach(el => {
  el.onclick=()=>{lang=el.dataset.lang;try{storage?.setItem('me2027-lang',lang);}catch{} language();};
});
function reveal(status) {
  for(const [id,stage] of [['guest','guest'],['enrolment','needs_registration'],['registered','registered']]) $(id).hidden = status!==stage;
  $('demo').hidden = !session?.demo;
}
function guest() {
  reveal('guest');
  $('login').hidden = !session?.ready && !externalPortal;
  $('login').href = externalPortal ? ownPortal.href : apiBase+'/login';
  $('login').textContent = session?.demo ? tr('demoLogin') : tr('login');
  $('unavailable').hidden = !$('login').hidden;
}
async function api(path,method='GET',data) {
  let response;
  try{
    response=await fetch(apiBase+path,{method, credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'Accept':'application/json',...(method==='GET'?{}:{'Content-Type':'application/json','X-CSRF-Token':session?.csrf||''})},
      ...(method==='GET'?{}:{body:JSON.stringify(data||{})})});
  }catch{throw new Error('recover');}
  const result=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(result.error || (response.status===401?'login_required':'failed'));
  return result;
}
function clearPrivate() {
  session=null; classWork=null; remote=null; pendingSubmission=null; importTexts=null; needsCompare=false;
  setLinkMode(false);$('student-form').reset();$('link-form').reset(); $('answer').value=''; $('preview-text').textContent=''; $('remote-text').textContent='';
  $('import-file').value=''; $('transfer').open=false;
  for(const id of ['receipt','preview-panel','remote-panel','conflict','retry-load']) $(id).hidden=true;
  $('welcome').textContent='';$('receipt').textContent='';
  say('draft-state');say('import-message');
}
function sessionError(err,id) {
  if(['login_required','registration_required','invalid_csrf','invalid_origin'].includes(err.message)) {
    clearPrivate(); guest(); say('status','reauthenticate',true);
    refreshSession('reauthenticate');
  } else say(id,Object.hasOwn(copy,err.message)?err.message:'failed',true);
}
function buttons() {
  $('answer').disabled = registeredBusy || !classWork;
  $('save').disabled = $('submit').disabled = !classWork || registeredBusy || needsCompare;
  $('insert').disabled = !classWork || registeredBusy;
  for(const id of ['retry-load','compare','keep-local','use-remote']) $(id).disabled=registeredBusy;
  for(const el of document.querySelectorAll('[data-logout]')) el.disabled=locked||registeredBusy;
}
function adopt(data) {
  classWork=data;
  $('answer').value=data.draft.text;
  pendingSubmission=null;needsCompare=false;remote=null;
  $('conflict').hidden=true;$('remote-panel').hidden=true;$('retry-load').hidden=true;
  renderPersonal();
}
async function loadDraft() {
  if(registeredBusy) return;
  registeredBusy=true;buttons();say('draft-state','loadDraft');
  try {adopt(await api('/a2'));say('draft-state');}
  catch(err) {if(err.message==='login_required')sessionError(err,'draft-state');else {say('draft-state','loadFailed',true);$('retry-load').hidden=false;}}
  finally {registeredBusy=false;buttons();}
}
async function refreshSession(notice='') {
  if(externalPortal || location.hostname.endsWith('.github.io') || !['http:','https:'].includes(location.protocol)) {
    guest();say('status',notice);return;
  }
  try{session=await api('/session');}catch{session=null;}
  if(!['needs_registration','registered'].includes(session?.status)) guest();
  else {
    reveal(session.status);
    if(session.status==='registered') {renderPersonal();await loadDraft();}
  }
  say('status',notice==='readyRegister' && session?.status!=='registered'?'recover':notice);
}
function setLinkMode(link) {
  $('link-form').hidden=!link;
  $('student-form').hidden=link;
  $('registration-intro').hidden=link;
  $('enrolment').querySelector('h2').dataset.copy=link?'linkTitle':'enrol';
  language();
}
$('switch-link').onclick=()=>{if(!locked){setLinkMode($('link-form').hidden);say('status');}};
async function enrolStudent(event){
  event.preventDefault();
  if(locked) return;
  const form=event.currentTarget;
  const body=Object.fromEntries(new FormData(form));
  locked=true;
  for(const el of form.elements)el.disabled=true;
  buttons();say('status');
  try{await api(form.id==='link-form'?'/link':'/register','POST',body);form.reset();await refreshSession('readyRegister');}
  catch(err){if(form.id==='link-form'&&err.message==='invalid_invite')say('status','invalid_link',true);else sessionError(err,'status');const field=({invalid_name:'name',invalid_student_id:'studentId',invalid_email:'email',invalid_phone:'phone',invalid_invite:'inviteCode'})[err.message];if(field)setTimeout(()=>form.elements.namedItem(field)?.focus(),0);}
  finally{locked=false;for(const el of form.elements)el.disabled=false;buttons();}
}
$('student-form').onsubmit=enrolStudent;
$('link-form').onsubmit=enrolStudent;
function changed() {
  return (session?.status==='registered' && classWork && classWork.draft.text!==$('answer').value) ||
    (session?.status==='needs_registration' && [...$('enrolment').querySelectorAll('input')].some(el=>el.value));
}
document.querySelectorAll('[data-logout]').forEach(el=>el.onclick=async()=>{
  if(locked || registeredBusy || (changed() && !window.confirm(tr('unsavedExit'))))return;
  locked=true;buttons();
  try{await api('/logout','POST');sessionChannel?.postMessage('signed-out');clearPrivate();await refreshSession('signedOut');}
  catch(err){sessionError(err,'status');}
  finally{locked=false;buttons();}
});
window.addEventListener('beforeunload',event=>{if(changed()){event.preventDefault();event.returnValue='';}});
// A shared computer may switch accounts in another tab. Discard the old view
// immediately on sign-out; checking again on return also covers OAuth changes.
if(sessionChannel)sessionChannel.onmessage=event=>{
  if(event.data==='signed-out'){clearPrivate();reveal(null);location.reload();}
};
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState!=='visible' || !session?.csrf || locked || registeredBusy)return;
  const active=session;
  try{
    const current=await api('/session');
    if(active===session && (current.csrf!==active.csrf || current.status!==active.status)){
      clearPrivate();reveal(null);location.reload();
    }
  }catch{}
});
window.addEventListener('pageshow',event=>{if(event.persisted){clearPrivate();reveal(null);refreshSession();}});
$('answer').oninput=()=>{pendingSubmission=null;say('draft-state',changed()?'dirty':'');};
async function persist(submit) {
  if(registeredBusy || locked || !classWork || needsCompare)return;
  const text=$('answer').value,revision=classWork.draft.revision;
  if(submit && !text.trim()){say('draft-state','blank',true);$('answer').focus();return;}
  const data={text,revision};
  if(submit){
    pendingSubmission ??= crypto.randomUUID();
    data.submissionId=pendingSubmission;
  }
  registeredBusy=true;buttons();
  try{
    const updated=await api(submit?'/a2/submit':'/a2/draft',submit?'POST':'PUT',data);
    adopt(updated);say('draft-state',submit?'submitted':'saved');
  }catch(err){
    if(['revision_conflict','submission_conflict'].includes(err.message)){
      pendingSubmission=null;needsCompare=true;$('conflict').hidden=false;
      say('draft-state');$('compare').focus();
    } else sessionError(err,'draft-state');
  }finally{registeredBusy=false;buttons();}
}
$('save').onclick=()=>persist(false);$('submit').onclick=()=>persist(true);$('retry-load').onclick=loadDraft;
$('compare').onclick=async()=>{
  if(registeredBusy)return;
  registeredBusy=true;buttons();
  try{remote=await api('/a2');$('remote-text').textContent=remote.draft.text||tr('emptyRemote');$('remote-panel').hidden=false;}
  catch(err){sessionError(err,'draft-state');}
  finally{registeredBusy=false;buttons();}
};
$('use-remote').onclick=()=>{if(remote){adopt(remote);buttons();say('draft-state');}};
$('keep-local').onclick=()=>{if(remote){const text=$('answer').value;adopt(remote);$('answer').value=text;buttons();$('answer').oninput();}};

let curriculum;
async function preparePreview(record) {
  importTexts=null;$('preview-panel').hidden=true;$('preview-text').textContent='';
  if(!record || typeof record!=='object') {say('import-message','noNotes');return;}
  if(!curriculum) {
    const response=await fetch('./data/curriculum.json');
    if(!response.ok)throw new Error('recover');
    curriculum=await response.json();
  }
  const assignment=curriculum.assignments.find(item=>item.id==='A2');
  const format=locale=>{
    const blocks=[];
    for(const field of assignment.fields){
      const value=record.fields?.[field.id];
      if(typeof value==='string' && value.trim())blocks.push(textOf(field.label,locale)+'\n'+value.trim());
    }
    if(Array.isArray(record.chapterEvidence))for(const entry of record.chapterEvidence){
      const note=textOf(entry?.observation,locale);
      if(typeof note==='string' && note.trim())blocks.push(copy.workbenchNotes[locale==='zh'?0:1]+'\n'+note.trim());
    }
    return blocks.join('\n\n');
  };
  const texts={zh:format('zh'),en:format('en')};
  if(!texts[lang]){say('import-message','noNotes');return;}
  if(texts[lang].length>20000){say('import-message','tooLong',true);return;}
  if(session?.status!=='registered')return;
  importTexts=texts;$('preview-text').textContent=texts[lang];$('preview-panel').hidden=false;say('import-message');
}
$('preview-device').onclick=async()=>{
  try{const saved=JSON.parse(storage?.getItem(STATE_KEY)||'null');await preparePreview(saved?.bench?.A2);}
  catch{say('import-message','noNotes',true);}
};
$('import-file').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  importTexts=null;$('preview-panel').hidden=true;$('preview-text').textContent='';
  try{
    if(file.size>2000000)throw new Error();
    const record=JSON.parse(await file.text());
    if(record.assignment!=='A2')throw new Error();
    await preparePreview(record);
  }catch{say('import-message','badFile',true);}
  finally{$('import-file').value='';}
};
$('insert').onclick=()=>{
  if(!importTexts || !classWork || registeredBusy)return;
  const combined=[$('answer').value,importTexts[lang]].filter(Boolean).join('\n\n');
  if(combined.length>20000){say('import-message','tooLong',true);return;}
  $('answer').value=combined;$('answer').oninput();$('transfer').open=false;$('answer').focus();
};

const query=new URL(location.href);
const failure=query.searchParams.get('login_error');
let loginNotice='';
if(failure!==null){
  loginNotice=['invalid_oauth_state','provider_unavailable','login_unavailable','too_many_attempts'].includes(failure)?failure:'oauthRetry';
  query.searchParams.delete('login_error');history.replaceState(null,'',query);
}
language();buttons();say('status','loading');refreshSession(loginNotice);

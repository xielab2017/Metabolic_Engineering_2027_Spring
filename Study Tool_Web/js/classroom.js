import {courseStorage} from './course-storage.js';
import { chooseLanguage, textOf } from './i18n.js';
import { STATE_KEY } from './state.js';
import { classroomUrl } from './classroom-entry.js';

const $ = id => document.getElementById(id);
const assignments = ['A1','A2','A3','A4','A5'];
let selected = new URLSearchParams(location.search).get('assignment');
try {
  if (!assignments.includes(selected)) selected = sessionStorage.getItem('fluxlab-classroom-assignment');
} catch {}
if (!assignments.includes(selected)) selected = 'A2';
try { sessionStorage.setItem('fluxlab-classroom-assignment',selected); } catch {}
const workPath = '/' + selected.toLowerCase();
const copy = {
  accessCode:['教师发放的个人登录码','Personal access code from your instructor'],
  numberLogin:['凭学号登录','Sign in with student number'],
  invalid_login:['学号或个人登录码无效，请向教师核对。','Check your student number and personal access code with your instructor.'],
  not_admitted:['该学号目前未获准进入本班。','This student number is not currently admitted.'],
  previewFlow:['查看班级使用流程','How class access works'],
  flowIdentity:['首次用微信登录，填写姓名、学号、邮箱和电话。教师核对选课身份后，即可进入私有班级。','Sign in with WeChat and enter your name, student number, email and phone. Your instructor checks your enrolment and opens class access.'],
  flowStudy:['登录后打开各周课程、完成自测，可在我的班级查看每周访问和作答次数。','Open lessons and complete self-checks while signed in to see weekly visits and attempts in My class.'],
  flowArchive:['在 A1–A5 工作台保存草稿并正式提交，可查看版本、提交时间和私有仓库归档状态。','Save an assignment draft, then submit to receive a version, timestamp and private archive status.'],
  studyRecord:['我的学习记录','My learning record'],refreshRecord:['刷新记录与归档状态','Refresh activity and archive status'],
  skip:['跳至班级','Skip to class'],overview:['学习总览','Course overview'],
  title:['我的班级','My class'],course:['代谢工程 · 2027 春季','Metabolic Engineering · Spring 2027'],
  scanTitle:['用微信扫码进入班级','Sign in with WeChat'],
  scanInfo:['点击下方按钮打开微信官方二维码。用手机微信扫一扫并确认后，回到这里填写首次登记资料。','Open the official WeChat QR code below. Scan it in WeChat and confirm on your phone to continue to registration.'],
  scanAction:['显示微信登录二维码','Show WeChat sign-in QR code'],
  mobileTitle:['微信授权登录','Sign in within WeChat'],
  mobileInfo:['点击下方按钮，在微信中确认授权后即可继续。','Continue below and authorise access in WeChat.'],
  mobileAction:['在微信中授权','Continue in WeChat'],
  portalTitle:['进入私有班级','Enter your private class'],
  portalInfo:['前往班级服务，使用微信完成身份确认。','Open the class portal to sign in with WeChat.'],
  portalAction:['前往班级登录','Open class sign-in'],
  publicTitle:['公开课程 · 班级登录尚未开放','Public course · Class sign-in is not open yet'],
  publicInfo:['八周课程和自测可直接浏览。正式入班请使用任课教师发放的班级登录网址。','Browse all eight weeks and their self-checks. To enrol, use the class sign-in link from your instructor.'],
  unavailableTitle:['此入口暂未开通微信登录','WeChat sign-in is unavailable here'],
  unavailableInfo:['首次登记需等待微信登录开通。已入班且持有个人登录码的学生可以使用下方的学号登录入口。','First-time registration opens when WeChat sign-in is connected. Returning students with a personal access code can use the student-number sign-in below.'],
  offlineTitle:['暂时无法连接班级服务','The class service is unavailable'],
  offlineInfo:['请稍后刷新，或使用教师提供的班级网址。你仍然可以浏览公开课程。','Refresh later or use the class link from your instructor. The public course is available below.'],
  demoTitle:['体验首次入班','Preview first-time registration'],
  demoInfo:['进入演示后可填写四项虚构资料，体验首次登记。演示记录仅保存在这台电脑上。','Enter the demo and use fictional details to try the four-field registration form. Demo records stay on this computer.'],
  demoLogin:['进入本机演示','Open local demo'],
  guest:['以游客身份浏览课程','Browse the course as a guest'],returning:['已入班学生 · 使用个人登录码','Returning students · Use a personal access code'],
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
  wechat_required:['请先用微信登录，然后登记。','Sign in with WeChat before registering.'],pending_approval:['已收到登记，正在等待教师核对。','Your registration is awaiting instructor review.'],
  pendingTitle:['登记已收到，等待教师核对','Registration received · Waiting for review'],pendingDesc:['教师将按选课名单核对你的资料。你可以先浏览公开课程，之后用同一微信回来查看结果。资料填错请联系任课教师。','Your instructor will check your details against the class list. Explore the public course while you wait, then return with the same WeChat account. Contact your instructor to correct a detail.'],
  privacy:['姓名、学号和联系方式用于核对选课身份及课程联系。课程后台保存登记资料、登录、周访问、自测次数及作业草稿和提交。审核通过后，姓名、学号、邮箱、电话、正式提交和按周学习计数会按课程编号归档到教师的私有 GitHub 仓库。只有获授权的课程管理人员可查看学生记录。','Course staff use these details to match your enrolment and contact you about the course. The course service stores your profile, sign-ins, weekly lesson visits, self-check counts and coursework. After approval, your name, student number, email, phone, submitted work and weekly counts are archived together under a course alias in the instructors’ private GitHub repository. Access to student records is restricted to authorised course staff.'],
  enrolButton:['提交入班登记','Submit registration'],logout:['退出登录','Sign out'],refreshEnrolment:['查看审核状态','Check registration status'],
  chooseWork:['选择要提交的作业','Choose an assignment'],
  workbench:['打开对应工作台','Open the assignment workbench'],importTitle:['带入自己的工作台记录','Bring in your workbench notes'],
  importInfo:['先预览这台设备上的 {assignment} 记录，或选择你从工作台导出的 {assignment} JSON 文件。确认是自己的记录后，可以把文字加入下方草稿。','Preview {assignment} work on this device or select an {assignment} JSON file exported from your workbench. Check that the work is yours before adding it to your draft.'],
  preview:['预览本机 {assignment}','Preview {assignment} on this device'],chooseFile:['选择 {assignment} 导出文件','Choose an {assignment} export file'],insert:['把预览内容加入草稿','Add preview to draft'],
  answer:['我的 {assignment} 内容','My {assignment} work'],save:['保存班级草稿','Save class draft'],submit:['正式提交 {assignment}','Submit {assignment}'],retry:['重新读取草稿','Retry loading draft'],
  conflict:['其他页面已更新这份草稿。请先比较两个版本。','Another page has updated this draft. Compare the two versions before continuing.'],
  compare:['显示服务器版本','View server version'],useRemote:['使用服务器版本','Use server version'],keepLocal:['保留我的编辑继续修改','Keep my edits and continue'],
  loading:['正在检查登录状态…','Checking sign-in…'],loadDraft:['正在读取班级草稿…','Loading class draft…'],
  signedOut:['已退出登录。','You are signed out.'],saved:['已保存班级草稿。','Class draft saved.'],submitted:['{assignment} 已正式提交。','{assignment} submitted.'],
  dirty:['有尚未保存的修改。','You have unsaved changes.'],loadFailed:['草稿读取失败，请重试。','The draft could not be loaded. Please retry.'],
  recover:['连接中断。请保留本页并重试刚才的操作。','Connection interrupted. Keep this page open and retry your action.'],
  noNotes:['未找到可带入的 {assignment} 文字。','No {assignment} text was found to import.'],badFile:['请选择工作台导出的 {assignment} JSON 文件（最大 2 MB）。','Choose an {assignment} JSON export from your workbench (up to 2 MB).'],
  tooLong:['草稿最多可保存 20,000 个字符。请先缩短内容。','A draft can hold up to 20,000 characters. Shorten the text first.'],
  blank:['请先填写 {assignment} 内容再正式提交。','Write your {assignment} response before submitting.'],emptyRemote:['服务器上的草稿为空。','The server draft is empty.'],
  reauthenticate:['登录状态已改变，请重新登录账号。','Your sign-in has changed. Please sign in again.'],
  unsavedSwitch:['切换作业会放弃当前未保存的编辑。继续吗？','Switch assignments and discard your unsaved edits?'],
  unsavedExit:['退出后将放弃当前页面尚未保存的输入，确定退出吗？','Sign out and discard unsaved input on this page?'],
  workbenchNotes:['教材观察','Reading observations'],readyRegister:['已进入班级。','Class access confirmed.'],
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
const tr = key => copy[key][lang === 'zh' ? 0 : 1].replaceAll('{assignment}', selected);
const apiBase = '/api/classroom';
let sessionChannel;
try { sessionChannel = new BroadcastChannel('fluxlab-classroom-session'); } catch {}
const ownPortal = new URL(classroomUrl(), location.href);
ownPortal.searchParams.set('assignment',selected);
const externalPortal = ownPortal.origin !== location.origin || ownPortal.pathname !== location.pathname;
const t = (zh,en) => lang === 'zh' ? zh : en;

function say(id,key='',error=false) {
  notices.set(id,{key,error});
  $(id).textContent = key ? tr(key) : '';
  $(id).dataset.error = error ? 'true' : 'false';
}
let progressData=null, curriculum=null;
function renderAssignment() {
  $('assignment-choice').value=selected;
  const work=curriculum?.assignments.find(item=>item.id===selected);
  $('assignment-title').textContent=work ? selected+' · '+textOf(work.title,lang) : selected;
  $('assignment-task').textContent=work ? textOf(work.description,lang) : '';
  if(work) $('selected-workbench').href='week'+work.release+'.html?assignment='+selected+'#workbench';
}
$('assignment-choice').onchange=event=>{
  const next=event.target.value;
  if(changed() && !window.confirm(tr('unsavedSwitch'))){event.target.value=selected;return;}
  const url=new URL(location.href);
  url.searchParams.set('assignment',next);
  // The learner has explicitly chosen to leave this draft.
  if(classWork)$('answer').value=classWork.draft.text;
  location.assign(url.href);
};
async function loadCurriculum() {
  if (!curriculum) {
    const response=await fetch('./data/curriculum.json');
    if(!response.ok)throw new Error('recover');
    curriculum=await response.json();
  }
  renderAssignment();
}
function renderPersonal() {
  const name = session?.profile?.name || '';
  $('welcome').textContent = t(name+'的班级','Welcome, '+name);
  const weeks=progressData?.weeks;
  $('my-progress').textContent=weeks?.length ? weeks.map(w=>t('第 '+w.week+' 周 · 访问 '+w.visits+' 次 · 自测作答 '+w.attempts+' 次','Week '+w.week+' · '+w.visits+' visits · '+w.attempts+' self-check attempts')).join('\n') : (weeks?t('尚无周学习记录。','No weekly activity yet.'):'');
  const labels={unconfigured:t('GitHub 私有归档待连接','GitHub private archive is not configured'),ready:t('已配置私有归档，正式提交后排队','Private archiving configured; submissions are queued'),pending:t('班级已收件，等待归档至 GitHub','Received by the class; GitHub archive pending'),archived:t('此版本已归档至 GitHub 私有仓库','This version is archived in the private GitHub repository')};
  $('archive-status').textContent=labels[classWork?.archiveStatus]||'';
  const receipt = classWork?.receipt;
  $('receipt').hidden = !receipt;
  if (receipt) {
    const date = new Date(receipt.submittedAt);
    const when = Number.isNaN(date.getTime()) ? '' : date.toLocaleString(lang === 'zh'?'zh-CN':'en-GB');
    $('receipt').textContent = t('最近提交回执 · '+selected+' 第 '+receipt.version+' 版 · ','Latest submission receipt · '+selected+' version '+receipt.version+' · ')+when;
  }
}
function language() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  document.title = tr('title')+' · FluxLab';
  document.querySelectorAll('[data-copy]').forEach(el => {el.textContent=tr(el.dataset.copy);});
  document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===lang)));
  for(const [id,notice] of notices) say(id,notice.key,notice.error);
  $('switch-link').textContent=tr($('link-form').hidden?'showLink':'showEnrol');
  if (!$('guest').hidden) renderGuest();
  if(importTexts) $('preview-text').textContent = importTexts[lang];
  if(remote) $('remote-text').textContent = remote.draft.text || tr('emptyRemote');
  renderPersonal();renderAssignment();
}
document.querySelectorAll('[data-lang]').forEach(el => {
  el.onclick=()=>{lang=el.dataset.lang;try{storage?.setItem('me2027-lang',lang);}catch{} language();};
});
const publicHome = $('guest').querySelector('[data-course-home]').href;
function reveal(status) {
  for(const [id,stage] of [['guest','guest'],['enrolment','needs_registration'],['pending','pending_approval'],['registered','registered']]) $(id).hidden = status!==stage;
  for (const link of document.querySelectorAll('[data-course-home]')) {
    link.href = status === 'registered' || session?.privateClass === false ? 'index.html' : publicHome;
  }
  $('demo').hidden = !session?.demo;
}
function guestContent() {
  if (externalPortal) return ['portalTitle','portalInfo','portalAction',ownPortal.href];
  if (session?.demo) return ['demoTitle','demoInfo','demoLogin',apiBase+'/login'];
  if (session?.ready) {
    return /MicroMessenger/i.test(navigator.userAgent)
      ? ['mobileTitle','mobileInfo','mobileAction',apiBase+'/login']
      : ['scanTitle','scanInfo','scanAction',apiBase+'/login'];
  }
  if (session?.studentLogin) return ['unavailableTitle','unavailableInfo'];
  if (location.hostname.endsWith('.github.io') || location.protocol==='file:') return ['publicTitle','publicInfo'];
  return ['offlineTitle','offlineInfo'];
}
function renderGuest() {
  const [title, instructions, action, url] = guestContent();
  $('join-title').textContent=tr(title);
  $('join-instructions').textContent=tr(instructions);
  const login=$('login');
  login.hidden=!url;
  login.textContent=action ? tr(action) : '';
  if(url) login.href=url;
  else login.removeAttribute('href');
  $('returning').hidden=!session?.studentLogin;
}
function guest() {
  reveal('guest');
  renderGuest();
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
  progressData=null;$('my-progress').textContent='';$('archive-status').textContent='';$('number-login').reset();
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
  $('assignment-choice').disabled = registeredBusy || locked;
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
  try {const [work,stats]=await Promise.all([api(workPath),api('/progress'),loadCurriculum()]);progressData=stats;adopt(work);say('draft-state');}
  catch(err) {if(err.message==='login_required')sessionError(err,'draft-state');else {say('draft-state','loadFailed',true);$('retry-load').hidden=false;}}
  finally {registeredBusy=false;buttons();}
}
async function refreshSession(notice='') {
  if(externalPortal || location.hostname.endsWith('.github.io') || !['http:','https:'].includes(location.protocol)) {
    guest();say('status',notice);return;
  }
  try{session=await api('/session');}catch{session=null;}
  if(!['needs_registration','pending_approval','registered'].includes(session?.status)) guest();
  else {
    reveal(session.status);
    if(session.status==='registered') {renderPersonal();await loadDraft();}
  }
  say('status',notice);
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
  try{await api(form.id==='link-form'?'/link':'/register','POST',body);form.reset();await refreshSession(form.id==='link-form'?'readyRegister':'');}
  catch(err){if(form.id==='link-form'&&err.message==='invalid_invite')say('status','invalid_link',true);else sessionError(err,'status');const field=({invalid_name:'name',invalid_student_id:'studentId',invalid_email:'email',invalid_phone:'phone',invalid_invite:'inviteCode'})[err.message];if(field)setTimeout(()=>form.elements.namedItem(field)?.focus(),0);}
  finally{locked=false;for(const el of form.elements)el.disabled=false;buttons();}
}
$('number-login').onsubmit=async e=>{
  e.preventDefault();if(locked)return;locked=true;
  try{await api('/student-login','POST',Object.fromEntries(new FormData(e.currentTarget)));$('number-login').reset();await refreshSession();}
  catch(err){say('status',err.message==='invalid_login'?'invalid_login':'failed',true);}
  finally{locked=false;}
};
$('refresh-enrolment').onclick=()=>refreshSession();
$('refresh-record').onclick=async()=>{
  try{const [stats,work]=await Promise.all([api('/progress'),api(workPath)]);progressData=stats;
    if(classWork){classWork.receipt=work.receipt;classWork.archiveStatus=work.archiveStatus;}renderPersonal();}
  catch(err){sessionError(err,'status');}
};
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
    const updated=await api(workPath+(submit?'/submit':'/draft'),submit?'POST':'PUT',data);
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
  try{remote=await api(workPath);$('remote-text').textContent=remote.draft.text||tr('emptyRemote');$('remote-panel').hidden=false;}
  catch(err){sessionError(err,'draft-state');}
  finally{registeredBusy=false;buttons();}
};
$('use-remote').onclick=()=>{if(remote){adopt(remote);buttons();say('draft-state');}};
$('keep-local').onclick=()=>{if(remote){const text=$('answer').value;adopt(remote);$('answer').value=text;buttons();$('answer').oninput();}};

async function preparePreview(record) {
  importTexts=null;$('preview-panel').hidden=true;$('preview-text').textContent='';
  if(!record || typeof record!=='object') {say('import-message','noNotes');return;}
  await loadCurriculum();
  const assignment=curriculum.assignments.find(item=>item.id===selected);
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
    if(selected==='A1' && record.carbonMap){
      for(const [key,zh,en] of [['product','产品','Product'],['biomass','菌体','Biomass'],['co2','二氧化碳','CO₂'],['byproduct','副产物','By-products']]){
        const value=record.carbonMap[key];
        if(value!==undefined && value!=='' && Number.isFinite(Number(value))) blocks.push((locale==='zh'?zh:en)+' '+value+'%');
      }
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
  try{const saved=JSON.parse(courseStorage(session?.storageScope)?.getItem(STATE_KEY)||'null');await preparePreview(saved?.bench?.[selected]);}
  catch{say('import-message','noNotes',true);}
};
$('import-file').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  importTexts=null;$('preview-panel').hidden=true;$('preview-text').textContent='';
  try{
    if(file.size>2000000)throw new Error();
    const record=JSON.parse(await file.text());
    if(record.assignment!==selected)throw new Error();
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

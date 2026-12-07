const SIMPLE=/^\s*(?:≈|~|about\s+|approximately\s+)?([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)\s*([^\d;=,:\[\]<>]*)\s*$/i;
const normalize=u=>String(u||'').replace(/[（(][^）)]*[）)]/g,'').replace(/[·⋅\s]/g,'').replace(/−/g,'-').replace(/⁻¹/g,'^-1').replace(/μ/g,'µ').toLowerCase();
const unitTable={
  'g/l':['concentration',1], 'mg/l':['concentration',.001], 'g/ml':['concentration',1000], 'mg/ml':['concentration',1],
  'g/l/h':['productivity',1], 'g/l/h⁻¹':['productivity',1], 'mg/l/h':['productivity',.001],
  'g/g':['yield',1], 'mg/g':['yield',.001], 'h':['time',1], 'min':['time',1/60], 's':['time',1/3600],
  'mmol/g/h':['specific-rate',1],'µmol/g/h':['specific-rate',.001], 'µmol/g/s':['specific-rate',3.6],
  'mm':['molarity',1],'µm':['molarity',.001],'nm':['molarity',.000001],
  '':['dimensionless',1], 'dimensionless':['dimensionless',1], '/h':['rate',1], 'h^-1':['rate',1]
};
export function numericMode(answer) {
  if(!answer || answer.value==null)return null;
  const text=String(answer.value).replace(/\u2212/g,'-');
  const m=text.match(SIMPLE);if(!m)return null;
  const suffix=m[2].trim();
  if(/[a-z]{3,}/i.test(suffix)&&!['dimensionless','mol','mmol','µmol'].some(x=>suffix.includes(x)))return null;
  const value=Number(m[1]);if(!Number.isFinite(value))return null;
  const tolerance=String(answer.tolerance||'');
  const rel=tolerance.match(/±\s*([\d.]+)\s*%/);
  const abs=tolerance.match(/±\s*([\d.]+)(?![\d.]*\s*%)/);
  const exact=/精确|exact/i.test(tolerance);
  return {value,unit:String(suffix||answer.unit||'').replace(/[（(][^）)]*[）)]/g,'').trim(),relative:rel?Number(rel[1])/100:null,absolute:!rel&&abs?Number(abs[1]):null,exact,tolerance};
}
export function gradeNumeric(input,answer) {
  const mode=numericMode(answer);if(!mode)return {gradable:false,reason:'composite'};
  const m=String(input).replace(/−/g,'-').match(SIMPLE);if(!m)return {gradable:true,valid:false,reason:'number'};
  let value=Number(m[1]);if(!Number.isFinite(value))return {gradable:true,valid:false,reason:'number'};
  const expected=normalize(mode.unit),supplied=normalize(m[2]||mode.unit);
  if(supplied!==expected){const a=unitTable[supplied],b=unitTable[expected];if(!a||!b||a[0]!==b[0])return {gradable:true,valid:false,reason:'unit'};value=value*a[1]/b[1];}
  // No undocumented tolerance is added. Rounded published answers use half the last printed place.
  const digits=String(mode.value).split('.')[1]?.length||0;
  const rounding=mode.exact?1e-10:.5*10**(-digits);
  const limit=mode.relative!==null?Math.abs(mode.value)*mode.relative:mode.absolute!==null?mode.absolute:rounding;
  return {gradable:true,valid:true,correct:Math.abs(value-mode.value)<=limit+1e-12,value,limit};
}
export function shuffledIndices(length,previous=null,rng=Math.random) {
  const out=Array.from({length},(_,i)=>i);
  for(let i=length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  if(previous&&out.every((v,i)=>v===previous[i])&&length>1)out.push(out.shift());
  return out;
}

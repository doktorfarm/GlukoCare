// Words that must not appear in a variant they do not fit: an older adult living alone is never sent to a school or told
// about parents, a child at a camp or on a plane is not at a PE lesson, glucagon nobody gave is never "given", and an age
// reads "74 lata", not "74 lat". Shared by tests/consistency.mjs (module texts) and tests/variant-pages.mjs (the pages).
import {VARIANTS,contextOfCase} from '../lib/care-loop.mjs';

const L='(?<!\\p{L})';
/** For an adult patient: no child, no school, no parents. */
export const ADULT_WORDS=new RegExp(L+'(dzieci|dziecko|dziecka|dziecku|dzieckiem|dziecięc\\p{L}*|szkoł\\p{L}*|szkoln\\p{L}*|rodzic\\p{L}*|uczni\\p{L}*|uczennic\\p{L}*|nauczyciel\\p{L}*|WF(?!\\p{L})|pediatri\\p{L}*|lekcj\\p{L}*)','iu');
/** For a child who is not at school: no lesson, no teacher, no school as the place of the event. */
export const SCHOOL_WORDS=new RegExp(L+'(szkoł\\p{L}*|szkoln\\p{L}*|nauczyciel\\p{L}*|uczni\\p{L}*|WF(?!\\p{L})|lekcj\\p{L}*)','iu');
/** Ages with the wrong noun: 2–4, 22–24, … take "lata". */
export const BAD_AGE=/(?<!\d)(?:\d*[02-9])?[234] lat(?!\p{L})/u;

/**
 * Lines that list every place or every variant (the variant picker, the map legend, the rescue kits by place) name the
 * school as a place among others; they say nothing about this patient. Same for general advice for children, which
 * rightly names the school (a child goes to school even when the low happened at home).
 */
const LIST_LINES=[/^(Po lekcji WF w szkole|W szkole, glukagon przeterminowany|Szkoła, rodzic nieosiągalny|Szkoła|Zespół: szkoła)$/,/^Glukagon.* · (Szkoła|Zespół: szkoła)$/,/najbliższy ważny: Zespół: szkoła/,/^(Hipoglikemia|Kwasica ketonowa)$/];
const CHILD_ADVICE=[/edukacja rodziny i szkoły/,/szkolna portiernia, apteka, dworzec/,/w domu i w szkole/,/z rodziną i szkołą/,/u dziecka także w szkole/,/szkolenie bliskich/,/Zespół opiekunów: szkoła/,/zespół szkoła/,/szkolenie: /,/Szkolenie/];

/** Notes on the sources themselves (which age a guideline covers) are not about this patient. */
const SOURCE_NOTES=[/wytyczne w rejestrze dotyczą dzieci/,/dla dzieci nie ma zwalidowanych/,/ulotki dziecięce/];

/**
 * The problems of one text in one variant: a list of {rule, line}. scope "case" is text about this case; "page" is a whole
 * page, where lines listing all places or variants are left out.
 * @param {"hypo"|"dka"} scenario @param {string} id @param {string} text @param {"case"|"page"} [scope]
 */
export function wordProblems(scenario,id,text,scope='case'){
  const v=VARIANTS[scenario][id],cx=contextOfCase({scenario,variant:id}),out=[];
  for(const raw of String(text).split('\n')){
    const line=raw.trim();if(!line)continue;
    if(scope==='page'&&LIST_LINES.some(r=>r.test(line)))continue;
    if(cx.adult&&ADULT_WORDS.test(line)&&!SOURCE_NOTES.some(r=>r.test(line)))out.push({rule:'dorosły pacjent: słowo o dziecku, szkole albo rodzicach',line});
    else if(!cx.adult&&cx.setting!=='school'&&SCHOOL_WORDS.test(line)&&!CHILD_ADVICE.some(r=>r.test(line)))out.push({rule:'zdarzenie poza szkołą: słowo o szkole albo lekcji',line});
    if(BAD_AGE.test(line))out.push({rule:'wiek: „lata”, nie „lat”',line});
    if(scenario==='hypo'&&v.glucagon!=='given'&&/opiekun pod(ał|aje) (glukagon|zestaw)|glukagon pod(ał|aje)( wcześniej)? (opiekun|rodzic|nauczyciel)/i.test(line))out.push({rule:'glukagonu nikt nie podał, a tekst mówi, że podano',line});
    if(scenario==='hypo'&&v.glucagon==='given'&&/nikt na miejscu nie mógł (go )?poda/i.test(line))out.push({rule:'glukagon podano, a tekst mówi, że nikt nie mógł',line});
    if(cx.setting==='plane'&&/dojeżdża do szkoły|karetka dojeżdża/i.test(line))out.push({rule:'samolot: karetka nie dojeżdża na pokład',line});
  }
  return out;
}

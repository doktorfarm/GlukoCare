// Diabetes calculators (lib/diabetes-calc.mjs): known values from the sources, WHO reference outputs, input checks,
// and the owner's rule that nothing here computes a dose.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CALCULATORS,CalcError,estimatedA1c,mealExchanges,bodyMass,egfr,kidneyRisk,homaIr,lmsZ,gStage,aStage} from '../lib/diabetes-calc.mjs';
import {WHO_BMI_MALE,WHO_BMI_FEMALE,WHO_BMI_FIRST_MONTH} from '../lib/who-bmi.mjs';
const tables={male:WHO_BMI_MALE,female:WHO_BMI_FEMALE,firstMonth:WHO_BMI_FIRST_MONTH};

// eA1c (ADAG): HbA1c 7% ↔ eAG 154 mg/dL; GMI from the same mean.
let r=estimatedA1c({meanGlucose:154});
assert.equal(r.eA1c.value,7.0);assert.equal(r.eA1c.mmolMol,53);assert.equal(r.gmi.value,7.0);
assert.equal(estimatedA1c({meanGlucose:'8,55',unit:'mmol/L'}).eA1c.value,7.0,'mmol/L and a decimal comma');
assert.equal(estimatedA1c({meanGlucose:100}).eA1c.value,5.1);
assert.equal(estimatedA1c({meanGlucose:600}).eA1c.value,22.5,'slope 28.7 shows at high means');
assert.match(r.note,/Nie zastępuje oznaczenia HbA1c/);

// Exchanges: digestible carbs / 10; (4 × protein + 9 × fat) / 100.
r=mealExchanges({carbsG:60,fiberG:5,proteinG:20,fatG:10});
assert.deepEqual([r.ww.value,r.ww.grams,r.wbt.value,r.wbt.kcal],[5.5,55,1.7,170]);
assert.equal(r.kcal,55*4+170+10);
assert.throws(()=>mealExchanges({carbsG:5,fiberG:6}),CalcError);

// BMI: adults by WHO categories; children 5–19 by the WHO 2007 reference.
r=bodyMass({weightKg:70,heightCm:175});
assert.equal(r.bmi.value,22.9);assert.equal(r.category,'prawidłowa masa ciała');assert.match(r.note,/Bez wieku/);
assert.equal(bodyMass({weightKg:95,heightCm:175,ageMonths:400,sex:'M'}).category,'otyłość');
// Expected z-scores computed by WHO anthroplus (data-raw/survey_who2007_z.csv, commit 7cfcdb3): [sex, months, BMI, z].
const WHO_FIXTURES=[[1,172.42,27.6341028608322,2.23],[1,166.59,21.4615074952304,0.94],[2,176.4,21.207100591716,0.4],[2,141.04,37.0496897088487,3.81],[1,188.57,43.0254517332041,4.21],[1,78.74,12.4005620592104,-2.76],[1,144.13,13.1385227177864,-3.24],[2,133.88,22.331623163224,1.65],[1,150.95,14.8475245897994,-1.9]];
for(const [sex,age,bmi,z] of WHO_FIXTURES){
  const h=150,w=bmi*(h/100)**2;
  const out=bodyMass({weightKg:w,heightCm:h,ageMonths:age,sex:sex===1?'M':'K'},tables);
  assert.equal(out.who.z,z,'WHO z for '+[sex,age,bmi]);
}
// The median gives z = 0 and the 50th centile; categories follow the WHO 5–19 cut-offs.
const med=WHO_BMI_MALE[120-60][1];
r=bodyMass({weightKg:med*1.4**2,heightCm:140,ageMonths:120,sex:'M'},tables);
assert.equal(r.who.z,0);assert.equal(r.who.centile,50);assert.equal(r.category,'prawidłowa masa ciała');
assert.equal(bodyMass({weightKg:37.05*1.5**2,heightCm:150,ageMonths:141.04,sex:'K'},tables).category,'otyłość');
assert.equal(bodyMass({weightKg:27.6341028608322*1.5**2,heightCm:150,ageMonths:172.42,sex:'M'},tables).category,'otyłość','z 2.23 is above +2');
r=bodyMass({weightKg:60,heightCm:170,ageMonths:230,sex:'M'},tables);
assert.equal(r.who,undefined);assert.equal(r.category,'prawidłowa masa ciała');assert.match(r.note,/dorosłych/);
assert.ok(bodyMass({weightKg:60,heightCm:170,ageMonths:228.9,sex:'M'},tables).who,'last WHO month still on the chart');
assert.equal(bodyMass({weightKg:13.14*1.5**2,heightCm:150,ageMonths:144.13,sex:'M'},tables).category,'ciężka szczupłość');
assert.ok(Math.abs(lmsZ(WHO_BMI_FEMALE[0][1],WHO_BMI_FEMALE[0]))<1e-12);
assert.throws(()=>bodyMass({weightKg:15,heightCm:100,ageMonths:48,sex:'M'},tables),/poniżej 5 lat/);
assert.throws(()=>bodyMass({weightKg:30,heightCm:130,ageMonths:100},tables),/płeć/);

// eGFR: CKD-EPI 2021 (adults) and bedside Schwartz (children).
assert.equal(egfr({creatinine:1.0,ageYears:50,sex:'M'}).value,92);
assert.equal(egfr({creatinine:0.7,ageYears:50,sex:'K'}).value,105);
assert.equal(egfr({creatinine:88.42,unit:'µmol/L',ageYears:50,sex:'M'}).value,92,'µmol/L conversion');
assert.equal(egfr({creatinine:2.0,ageYears:70,sex:'K'}).value,26);
r=egfr({creatinine:0.5,ageYears:10,heightCm:140});
assert.equal(r.value,116);assert.equal(r.method,'Schwartz (przyłóżkowy)');
assert.throws(()=>egfr({creatinine:0.5,ageYears:10}),/wzrost/);
assert.deepEqual([95,60,59,45,44,30,29,15,14].map(gStage),['G1','G2','G3a','G3a','G3b','G3b','G4','G4','G5']);
assert.deepEqual([29,30,300,301].map(v=>aStage(v)),['A1','A2','A2','A3']);
assert.equal(aStage(3.5,'mg/mmol'),'A2');

// KDIGO risk grid.
assert.equal(kidneyRisk({egfrValue:95,uacr:10}).risk,'niskie');
assert.equal(kidneyRisk({egfrValue:95,uacr:50}).risk,'umiarkowane');
assert.equal(kidneyRisk({egfrValue:50,uacr:10}).risk,'umiarkowane');
assert.equal(kidneyRisk({egfrValue:50,uacr:50}).risk,'wysokie');
assert.equal(kidneyRisk({egfrValue:40,uacr:10}).risk,'wysokie');
assert.equal(kidneyRisk({egfrValue:20,uacr:5}).risk,'bardzo wysokie');

// HOMA-IR, refused with exogenous insulin.
assert.equal(homaIr({glucose:90,insulin:10}).value,2.22);
assert.equal(homaIr({glucose:5,unit:'mmol/L',insulin:10}).value,2.22);
assert.throws(()=>homaIr({glucose:90,insulin:10,onInsulin:true}),/nie ma sensu/);

// Input checks: Polish messages, CalcError only.
for(const bad of [()=>estimatedA1c({meanGlucose:'abc'}),()=>estimatedA1c({meanGlucose:5000}),()=>estimatedA1c({meanGlucose:100,unit:'mg'}),
  ()=>egfr({creatinine:1,ageYears:40}),()=>bodyMass({weightKg:-1,heightCm:170}),()=>mealExchanges({})]){
  assert.throws(bad,e=>e instanceof CalcError&&/Pole|dozwolone|nie może/.test(e.message));
}

// No doses: no calculator takes a ratio, factor or target, and no output mentions a dose or units of insulin.
const src=readFileSync(new URL('../lib/diabetes-calc.mjs',import.meta.url),'utf8');
assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,''),/\b(icr|isf|\w*ratio\w*|correction\w*|bolus\w*|basal\w*|dos(e|ing)\w*|sensitivity|target\w*)\b|przelicznik|współczynnik korekty/i);
const outputs=JSON.stringify([estimatedA1c({meanGlucose:180}),mealExchanges({carbsG:80,proteinG:30,fatG:20}),bodyMass({weightKg:40,heightCm:150,ageMonths:150,sex:'K'},tables),
  egfr({creatinine:1,ageYears:30,sex:'K'}),kidneyRisk({egfrValue:70,uacr:40}),homaIr({glucose:100,insulin:12})]);
assert.doesNotMatch(outputs.replace(/nie przelicza wymienników na insulinę/,''),/dawk|jednost\w* insuliny|\bj\.\s?m\.|\bIU\b|bolus/i);
assert.deepEqual(Object.keys(CALCULATORS),['a1c','meal','bmi','egfr','kidney','homa']);
console.log('PASS: calculators: eA1c/GMI, WW/WBT, BMI and WHO 2007 z-scores ('+WHO_FIXTURES.length+' WHO reference cases), eGFR CKD-EPI 2021 and Schwartz, KDIGO grid, HOMA-IR, input checks, no doses');

// Names pwa/build.mjs inlines into pwa/sw.js at the /*__CALC__*/ marker (its MODULES list), typed from their modules.
// Used only by the type check (pwa/tsconfig.json); nothing here runs.
declare const WHO_BMI_FIRST_MONTH: typeof import("../lib/who-bmi.mjs").WHO_BMI_FIRST_MONTH;
declare const WHO_BMI_MALE: typeof import("../lib/who-bmi.mjs").WHO_BMI_MALE;
declare const WHO_BMI_FEMALE: typeof import("../lib/who-bmi.mjs").WHO_BMI_FEMALE;
declare const CALCULATORS: typeof import("../lib/diabetes-calc.mjs").CALCULATORS;
declare const CalcError: typeof import("../lib/diabetes-calc.mjs").CalcError;
declare const evidenceFor: typeof import("../lib/evidence.mjs").evidenceFor;

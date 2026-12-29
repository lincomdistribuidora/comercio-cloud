import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..",import.meta.url));
const temp = join(root,"temp");
mkdirSync(temp,{recursive:true});
const sandbox = mkdtempSync(join(temp,"e2e-emulator-"));
const source=join(sandbox,"functions");
mkdirSync(source);
const project="demo-orbita-e2e";
try {
  if (!existsSync(join(root,"functions","node_modules"))) throw Error("Execute npm ci --prefix functions antes dos testes.");
  // Copy only code/configuration necessary for emulator, NEVER .env, service
  // account files, .secret.local, production exports or existing emulator data.
  for (const entry of ["src","vendor","package.json","package-lock.json"]) cpSync(join(root,"functions",entry),join(source,entry),{recursive:true});
  symlinkSync(resolve(root,"functions","node_modules"),join(source,"node_modules"),process.platform==="win32"?"junction":"dir");
  for (const entry of ["firestore.rules","firestore.indexes.json","storage.rules"]) cpSync(join(root,entry),join(sandbox,entry));
  const config=JSON.parse(readFileSync(join(root,"firebase.json"),"utf8"));
  config.emulators.ui={enabled:false};
  writeFileSync(join(sandbox,"firebase.json"),JSON.stringify(config,null,2));
  const params={META_APP_ID:"e2e-only",META_CONFIG_ID:"e2e-only",META_GRAPH_VERSION:"v26.0",META_REDIRECT_URI:"http://127.0.0.1:4178/callback",ORBITA_APP_URL:"http://127.0.0.1:4178"};
  writeFileSync(join(source,".env."+project),Object.entries(params).map(([k,v])=>k+"="+v).join("\n")+"\n");
  const secrets=["GITHUB_CHANGELOG_TOKEN","GITHUB_DEVELOPER_ADMIN_TOKEN","GITHUB_DEVELOPER_OAUTH_CLIENT_ID","GITHUB_DEVELOPER_OAUTH_CLIENT_SECRET","META_APP_SECRET","MP_ACCESS_TOKEN_TEST","MP_ACCESS_TOKEN_PROD","MP_WEBHOOK_SECRET_TEST","MP_WEBHOOK_SECRET_PROD"];
  writeFileSync(join(source,".secret.local"),secrets.map(k=>k+"=emulator-placeholder-no-access").concat([
    "INSTAGRAM_ENCRYPTION_KEY="+Buffer.alloc(32,9).toString("base64"),
    "PARTNER_DATA_ENCRYPTION_KEY="+Buffer.alloc(32,8).toString("base64"),
  ]).join("\n")+"\n");
  const env={...process.env};
  for (const key of Object.keys(env)) if (/^(VITE_|GOOGLE_APPLICATION_CREDENTIALS$|FIREBASE_CONFIG$|GCLOUD_PROJECT$|GOOGLE_CLOUD_PROJECT$|FIRESTORE_EMULATOR_HOST$|FIREBASE_AUTH_EMULATOR_HOST$|FIREBASE_STORAGE_EMULATOR_HOST$|FIREBASE_EMULATOR_HUB$|META_|MP_|GITHUB_.*TOKEN$|INSTAGRAM_ENCRYPTION_KEY$|PARTNER_DATA_ENCRYPTION_KEY$)/.test(key)) delete env[key];
  // Isolate ambient Firebase CLI login and ADC (including the credentials
  // cached by gcloud on a developer's machine). This disposable key belongs to
  // no actual account and cannot authenticate to any production project.
  const configHome=join(sandbox,"config-home");
  mkdirSync(configHome,{recursive:true});
  const {privateKey}=generateKeyPairSync("rsa",{modulusLength:2048,privateKeyEncoding:{type:"pkcs8",format:"pem"},publicKeyEncoding:{type:"spki",format:"pem"}});
  const credentials=join(sandbox,"fake-e2e-adc.json");
  writeFileSync(credentials,JSON.stringify({type:"service_account",project_id:project,
    private_key_id:"fake-e2e-only",private_key:privateKey,
    client_email:"e2e-only@"+project+".iam.gserviceaccount.com",client_id:"000000000000000000000",
    token_uri:"https://oauth2.googleapis.com/token"}),{mode:0o600});
  delete env.FIREBASE_TOKEN;
  delete env.CLOUDSDK_AUTH_CREDENTIAL_FILE_OVERRIDE;
  delete env.GOOGLE_CLOUD_QUOTA_PROJECT;
  env.XDG_CONFIG_HOME=configHome;
  env.CLOUDSDK_CONFIG=configHome;
  env.GOOGLE_APPLICATION_CREDENTIALS=credentials;
  // Firebase CLI runs the test in repository cwd; config is in the isolated sandbox.
  const win=process.platform==="win32";
  const result=spawnSync(win?"firebase.cmd":"firebase",["emulators:exec","--non-interactive","--project",project,"--config",relative(root,join(sandbox,"firebase.json")),"--only","auth,firestore,functions,storage",win?'"npm run test:e2e"':"npm run test:e2e"],{
    cwd:root,env,stdio:"inherit",shell:win,windowsHide:true,
  });
  if (result.error) throw result.error;
  process.exitCode=result.status??1;
} finally {
  rmSync(sandbox,{recursive:true,force:true});
}

/* Run the actual deterministic regression suite locally. Replay/export tools
   require user-supplied captures and are deliberately not test cases. */
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),exclude=new Set(['export-reports.cjs','replay-sensors.cjs','round3-replay.cjs']);
const queue=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.cjs')&&!exclude.has(f)).sort();
const total=queue.length,failed=[];let done=0;
async function worker(){while(queue.length){const name=queue.shift();await new Promise(resolve=>{
 const child=spawn(process.execPath,[path.join('tests',name)],{cwd:root,stdio:['ignore','pipe','pipe']});let log='';
 child.stdout.on('data',b=>{log=(log+b).slice(-24000)});child.stderr.on('data',b=>{log=(log+b).slice(-24000)});
 const timeout=setTimeout(()=>child.kill('SIGKILL'),120000);
 child.on('close',(code,signal)=>{clearTimeout(timeout);done++;if(code!==0){failed.push(name);console.error('FAIL '+name+' '+(signal||code)+'\n'+log)}else console.log('PASS '+name);resolve()});
 child.on('error',e=>{clearTimeout(timeout);failed.push(name);console.error('FAIL '+name,e.message);resolve()});
 });}}
Promise.all(Array.from({length:6},worker)).then(()=>{console.log((total-failed.length)+' / '+total+' passed.');if(failed.length){console.error('Failing: '+failed.join(', '));process.exitCode=1;}});

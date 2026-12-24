import {routeOwnerTask} from "./taskRouter";
export type RuntimePreference="auto"|"open_ai_api"|"codex_local"|"simulation";
export type TestTask={id:string;description:string;agent_id:string;routing_reason?:string|null;priority:"normal"|"high";runtime_preference:RuntimePreference;created_order:number;revision:number;requires_gui:boolean;status:string;attempts:{id:string;runtime:string;status:string}[];events:{task_id:string;task_revision:number;sequence:number;kind:{type:string;[key:string]:unknown}}[]};
type Store={version:1;next:number;tasks:TestTask[]};
const KEY="avp-ai-office-browser-test-v1";
const active=(s:string)=>["queued","running","awaiting_review","revision_requested"].includes(s);
function read():Store{
 const raw=localStorage.getItem(KEY);if(!raw)return{version:1,next:1,tasks:[]};
 const v=JSON.parse(raw) as Store;if(v.version!==1||!Array.isArray(v.tasks)||typeof v.next!=="number")throw new Error("Dữ liệu Browser Test Mode không hợp lệ.");
 let migrated=false;
 for(const t of v.tasks){
  if(t.status!=="queued"||t.agent_id!=="ceo"||t.routing_reason)continue;
  const route=routeOwnerTask(t.description);
  t.agent_id=route.agentId;
  t.routing_reason=route.reason;
  t.revision+=1;
  event(t,"agent_assigned",{from_agent_id:"ceo",to_agent_id:route.agentId,reason:route.reason,migrated:true});
  migrated=true;
 }
 if(migrated)save(v);
 return v;
}
function save(s:Store){localStorage.setItem(KEY,JSON.stringify(s));}
function event(t:TestTask,type:string,extra:Record<string,unknown>={}){t.events.push({task_id:t.id,task_revision:t.revision,sequence:t.events.length+1,kind:{type,...extra}});}
function touch(s:Store,t:TestTask,type:string,extra:Record<string,unknown>={}){t.revision++;event(t,type,extra);save(s);return t;}
function find(s:Store,id:string){const t=s.tasks.find(x=>x.id===id);if(!t)throw new Error("Không tìm thấy task test.");return t;}
export function listBrowserTestTasks(){return [...read().tasks].sort((a,b)=>a.created_order-b.created_order);}
export function createBrowserTestTask(input:{description:string;priority:"normal"|"high";runtimePreference:RuntimePreference}){
 const s=read();if(s.tasks.filter(t=>active(t.status)).length>=5)throw new Error("Đã đạt giới hạn 5 task đang hoạt động.");
 const description=input.description.trim();if(!description||description.length>20000)throw new Error("Mô tả task không hợp lệ.");
 const order=s.next++;const route=routeOwnerTask(description);const t:TestTask={id:"web-test-"+Date.now()+"-"+order,description,agent_id:"ceo",routing_reason:null,priority:input.priority,runtime_preference:input.runtimePreference,created_order:order,revision:0,requires_gui:false,status:"queued",attempts:[],events:[]};
 event(t,"created",{runtime_preference:t.runtime_preference});t.agent_id=route.agentId;t.routing_reason=route.reason;s.tasks.push(t);touch(s,t,"agent_assigned",{from_agent_id:"ceo",to_agent_id:route.agentId,reason:route.reason});return t;
}
export function assignBrowserTestTask(id:string,agent:string){const s=read(),t=find(s,id);if(t.status!=="queued")throw new Error("Chỉ phân công task đang chờ.");const from=t.agent_id;t.agent_id=agent;return touch(s,t,"agent_assigned",{from_agent_id:from,to_agent_id:agent});}
export function changeBrowserTestPriority(id:string,p:"normal"|"high"){const s=read(),t=find(s,id);if(t.status!=="queued")throw new Error("Chỉ đổi ưu tiên task đang chờ.");t.priority=p;return touch(s,t,"priority_changed",{priority:p});}
export function cancelBrowserTestTask(id:string){const s=read(),t=find(s,id);if(t.status!=="queued")throw new Error("Chỉ hủy task đang chờ.");t.status="cancelled";return touch(s,t,"cancelled");}
export function simulateBrowserTestTask(id:string){const s=read(),t=find(s,id);if(t.runtime_preference!=="simulation")throw new Error("Task không được chọn Simulation/Test.");if(t.status!=="queued"&&t.status!=="revision_requested")throw new Error("Task không ở trạng thái chờ mô phỏng.");const attempt="web-sim-"+Date.now()+"-"+t.attempts.length;t.status="running";t.attempts.push({id:attempt,runtime:"simulation",status:"running"});touch(s,t,"attempt_started",{attempt_id:attempt,runtime:"simulation"});t.attempts[t.attempts.length-1].status="succeeded";t.status="awaiting_review";return touch(s,t,"execution_succeeded",{attempt_id:attempt,simulated:true});}
export function decideBrowserTestTask(id:string,d:"accept"|"reject"|"request_revision"){const s=read(),t=find(s,id);if(t.status!=="awaiting_review")throw new Error("Task chưa chờ Owner duyệt.");t.status=d==="accept"?"accepted":d==="reject"?"rejected":"revision_requested";return touch(s,t,"owner_decision_applied",{decision:d,simulated:true});}
export function resetBrowserTestTasks(){localStorage.removeItem(KEY);}

import { useCallback, useEffect, useMemo, useState } from "react";

type ConnectionState = "not-configured" | "checking" | "offline" | "online" | "paired" | "session-expired" | "error";
type RemoteTask = { id:string; title?:string; prompt?:string; status:"queued"|"running"|"cancel_requested"|"completed"|"failed"|"cancelled"|"interrupted"; summary?:string };
type Snapshot = { desktop?:{name?:string}; runtime?:{status?:string;message?:string}; queue?:{active?:number;limit?:number}; tasks?:RemoteTask[] };
const HOST_KEY = "avp.remote.desktop-host.v1";
const API = "/api/v1";
const TASK_API_ENABLED = false;
const normalizeHost = (value:string) => {
  let url:URL;
  try { url = new URL(value.trim()); } catch { throw new Error("Địa chỉ Desktop không hợp lệ."); }
  if(url.protocol!=="https:" || !url.hostname.endsWith(".ts.net") || url.username || url.password || url.search || url.hash || url.pathname!=="/") throw new Error("Chỉ chấp nhận HTTPS Tailscale Serve dạng https://ten-may.ten-tailnet.ts.net.");
  return url.origin;
};
const errorText = (e:unknown) => e instanceof Error ? e.message : "Không thể kết nối Desktop.";
class BridgeError extends Error { constructor(message:string,readonly status:number,readonly code:string){super(message);} }
const statusLabel = (s:RemoteTask["status"]) => ({queued:"ĐANG CHỜ",running:"ĐANG CHẠY",cancel_requested:"ĐANG YÊU CẦU HỦY",completed:"HOÀN TẤT",failed:"THẤT BẠI",cancelled:"ĐÃ HỦY",interrupted:"BỊ GIÁN ĐOẠN"}[s]);

export default function PhoneControl({onClose}:{onClose:()=>void}) {
  const [hostInput,setHostInput] = useState(()=>window.localStorage.getItem(HOST_KEY)||"");
  const [host,setHost] = useState("");
  const [connection,setConnection] = useState<ConnectionState>("not-configured");
  const [desktopName,setDesktopName] = useState("");
  const [runtimeStatus,setRuntimeStatus] = useState("CHƯA XÁC ĐỊNH");
  const [runtimeMessage,setRuntimeMessage] = useState("");
  const [activeCount,setActiveCount] = useState(0);
  const [limit,setLimit] = useState(5);
  const [tasks,setTasks] = useState<RemoteTask[]>([]);
  const [lastSync,setLastSync] = useState("");
  const [pairCode,setPairCode] = useState("");
  const [token,setToken] = useState<string|null>(null);
  const [pendingAck,setPendingAck] = useState<{requestId:string;token:string;expiresInSeconds:number}|null>(null);
  const [expiry,setExpiry] = useState("");
  const [prompt,setPrompt] = useState("");
  const [pendingSubmissionId,setPendingSubmissionId] = useState<string|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [tab,setTab] = useState<"overview"|"tasks"|"connection">("overview");

  const request = useCallback(async(path:string,init:RequestInit={},auth=false,tokenOverride?:string) => {
    if(!host) throw new Error("Chưa cấu hình địa chỉ Desktop.");
    const headers = new Headers(init.headers);
    headers.set("Accept","application/json");
    if(init.body) headers.set("Content-Type","application/json");
    if(auth) { const bearer=tokenOverride||token; if(!bearer) throw new Error("Phiên điều khiển chưa được ghép đôi."); headers.set("Authorization","Bearer "+bearer); }
    const response = await fetch(host+API+path,{...init,headers,cache:"no-store",credentials:"omit",redirect:"error"});
    const body = await response.json().catch(()=>({}));
    if(!response.ok) throw new BridgeError(String(body?.error?.message||body?.message||("Desktop trả về HTTP "+response.status+".")),response.status,String(body?.error?.code||""));
    return body;
  },[host,token]);

  const applySnapshot = useCallback((data:Snapshot) => {
    setDesktopName(data.desktop?.name||"AVP AI OFFICE Desktop");
    setRuntimeStatus((data.runtime?.status||"UNKNOWN").toUpperCase());
    setRuntimeMessage(data.runtime?.message||"");
    const list = Array.isArray(data.tasks)?data.tasks:[];
    setTasks(list);
    setActiveCount(Number(data.queue?.active??list.filter(t=>t.status==="queued"||t.status==="running"||t.status==="cancel_requested").length));
    setLimit(Number(data.queue?.limit||5));
    setLastSync(new Date().toISOString());
  },[]);

  const refresh = useCallback(async() => {
    if(!host) return;
    try {
      const health = await request("/health");
      if(health?.status==="offline") throw new Error("Desktop đang ngoại tuyến.");
      if(token) { setConnection("paired"); }
      else { setDesktopName(health?.desktop?.name||"AVP AI OFFICE Desktop"); setConnection("online"); }
      setError("");
    } catch(e) { if(e instanceof BridgeError && (e.status===401 || e.code.startsWith("SESSION_"))) { setConnection("session-expired"); } else { setConnection("offline"); } setError(errorText(e)); }
  },[host,token,request,applySnapshot]);

  useEffect(()=>{ if(!host)return; void refresh(); const timer=window.setInterval(()=>void refresh(),15000); return ()=>window.clearInterval(timer); },[host,refresh]);

  const configure = async() => {
    setError("");setNotice("");
    try {
      const next=normalizeHost(hostInput);
      if(token && host && next!==host) {
        setToken(null);setExpiry("");
        setNotice("Đã xóa token cục bộ. Nếu cần thu hồi phiên cũ, hãy dùng nút thu hồi trên Desktop.");
      }
      setConnection("checking");
      window.localStorage.setItem(HOST_KEY,next);
      setHost(next);
      setNotice("Đã lưu địa chỉ riêng. Đang kiểm tra Desktop…");
    } catch(e) { setError(errorText(e)); }
  };

  const pair = async() => {
    if(!host)return;
    if(!/^\d{6}$/.test(pairCode.trim())){setError("Mã ghép đôi phải gồm đúng 6 chữ số.");return;}
    setBusy(true);setError("");setNotice("");
    try {
      const result=await request("/pair/exchange",{method:"POST",body:JSON.stringify({code:pairCode.trim(),clientName:"iPhone · Safari",clientRequestId:crypto.randomUUID()})});
      if(result?.status!=="pending"||typeof result?.requestId!=="string")throw new Error("Phản hồi yêu cầu ghép đôi không hợp lệ.");
      setNotice("Đã gửi yêu cầu. Hãy chấp thuận thiết bị trên Desktop…");
      const deadline=Date.now()+120000;
      let approved:any=null;
      while(Date.now()<deadline) {
        await new Promise(resolve=>window.setTimeout(resolve,1500));
        const poll=await request("/pair/poll",{method:"POST",body:JSON.stringify({requestId:result.requestId})});
        if(poll?.status==="approved"){approved=poll;break;}
      }
      if(!approved||typeof approved.sessionToken!=="string"||approved.sessionToken.length!==64)throw new Error("Hết thời gian chờ Desktop phê duyệt. Hãy tạo mã mới và thử lại.");
      const candidate={requestId:result.requestId,token:approved.sessionToken,expiresInSeconds:Number(approved.expiresInSeconds||28800)};
      setPendingAck(candidate);
      await request("/pair/ack",{method:"POST",body:JSON.stringify({requestId:candidate.requestId})},true,candidate.token);
      setPendingAck(null);
      setToken(candidate.token);
      setExpiry(new Date(Date.now()+candidate.expiresInSeconds*1000).toISOString());
      setPairCode("");
      setConnection("paired");
      setNotice("Đã ghép đôi và Desktop đã xác nhận phiên. Token chỉ được giữ trong bộ nhớ của trang này.");
    } catch(e){setToken(null);setConnection("error");setError(errorText(e));}
    finally{setBusy(false);}
  };

  const retryPairAck = async() => {
    if(!pendingAck)return;
    setBusy(true);setError("");setNotice("");
    try {
      await request("/pair/ack",{method:"POST",body:JSON.stringify({requestId:pendingAck.requestId})},true,pendingAck.token);
      setToken(pendingAck.token);
      setExpiry(new Date(Date.now()+pendingAck.expiresInSeconds*1000).toISOString());
      setPendingAck(null);
      setConnection("paired");
      setNotice("Desktop đã xác nhận lại phiên ghép đôi.");
    } catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };

  const revoke = async() => {
    setBusy(true);setError("");setNotice("");
    try { setToken(null);setExpiry("");setTasks([]);setActiveCount(0);setConnection(host?"online":"not-configured");setNotice("Đã xóa token khỏi trang này. Để thu hồi phiên ở Desktop, hãy dùng mục Thu hồi tất cả phiên."); }
    catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };

  const submit = async() => {
    const value=prompt.trim();
    if(!TASK_API_ENABLED){setError("API nhiệm vụ từ xa chưa được mở trong giai đoạn bảo mật này.");return;}
    if(!value||value.length>12000){setError("Nội dung phải từ 1 đến 12.000 ký tự.");return;}
    if(connection!=="paired"||!token){setError("Cần ghép đôi với Desktop trước khi gửi.");return;}
    setBusy(true);setError("");setNotice("");
    try { const requestId=pendingSubmissionId||crypto.randomUUID();setPendingSubmissionId(requestId);await request("/tasks",{method:"POST",headers:{"Idempotency-Key":requestId},body:JSON.stringify({prompt:value,clientRequestId:requestId})},true);setPrompt("");setPendingSubmissionId(null);await refresh();setNotice("Đã gửi yêu cầu tới Desktop. Trạng thái sẽ hiển thị theo xác nhận từ máy chủ."); }
    catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };

  const taskAction = async(task:RemoteTask,action:"priority"|"cancel") => {
    setBusy(true);setError("");setNotice("");
    try { await request("/tasks/"+encodeURIComponent(task.id)+"/"+action,{method:"POST",body:JSON.stringify({})},true);await refresh();setNotice(action==="priority"?"Đã gửi yêu cầu ưu tiên.":"Đã gửi yêu cầu hủy."); }
    catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };

  const active = useMemo(()=>tasks.filter(t=>t.status==="queued"||t.status==="running"),[tasks]);
  const paired = connection==="paired";
  const label = paired?"ĐÃ GHÉP ĐÔI":connection==="session-expired"?"PHIÊN HẾT HẠN / BỊ THU HỒI":connection==="online"?"DESKTOP ĐANG MỞ":connection==="checking"?"ĐANG KIỂM TRA":connection==="offline"?"DESKTOP NGOẠI TUYẾN":"CHƯA KẾT NỐI";

  return <section className="phone-control-shell" role="dialog" aria-modal="true" aria-label="AVP Mobile Control">
    <div className="phone-control-frame">
      <header className="phone-control-header">
        <button className="pc-icon-button" onClick={onClose} aria-label="Đóng bảng điều khiển">←</button>
        <div className="pc-brand"><span>AVP</span><div><b>AI OFFICE</b><small>MOBILE CONTROL</small></div></div>
        <span className={"pc-status-dot "+(paired?"is-online":"")} title={label}/>
      </header>
      <div className="pc-connection-banner"><div><small>DESKTOP HOST</small><b>{desktopName||"Chưa nhận diện máy chủ"}</b><span className={"pc-state-pill "+(paired?"good":connection==="online"?"warn":"muted")}>{label}</span></div><button onClick={()=>void refresh()} disabled={!host||busy}>LÀM MỚI</button></div>
      <nav className="pc-tabs">
        <button className={tab==="overview"?"active":""} onClick={()=>setTab("overview")}>TỔNG QUAN</button>
        <button className={tab==="tasks"?"active":""} onClick={()=>setTab("tasks")}>NHIỆM VỤ <i>{active.length}</i></button>
        <button className={tab==="connection"?"active":""} onClick={()=>setTab("connection")}>KẾT NỐI</button>
      </nav>
      <div className="pc-content">
        {tab==="overview"&&<>
          <div className="pc-welcome"><small>PRIVATE DESKTOP LINK</small><h1>Điều khiển văn phòng<br/><em>từ mọi nơi.</em></h1><p>iPhone là bảng điều khiển. Máy tính ở nhà vẫn là nơi chạy AI và giữ dữ liệu nhiệm vụ.</p></div>
          <div className="pc-metrics"><article><small>ĐANG XỬ LÝ</small><b>{paired?activeCount:"—"}<i>/{limit}</i></b></article><article><small>AI RUNTIME</small><b className="pc-runtime-value">{paired?runtimeStatus:"—"}</b></article></div>
          <div className="pc-runtime-card"><span className={paired?"pc-live-indicator":""}/><div><b>{paired?runtimeStatus:"CHƯA CÓ KẾT NỐI RUNTIME"}</b><p>{paired?(runtimeMessage||"Trạng thái do Desktop báo cáo."):"Kết nối mạng chưa đồng nghĩa AI đã sẵn sàng. Cần Desktop và runtime cùng hoạt động."}</p></div></div>
          <div className="pc-section-heading"><b>GỬI YÊU CẦU MỚI</b><span>{paired?active.length+"/"+limit+" TASK":"OFFLINE"}</span></div>
          <textarea className="pc-prompt" value={prompt} onChange={e=>{setPrompt(e.target.value);setPendingSubmissionId(null);}} placeholder="Mô tả nhiệm vụ cần Boss xử lý…" maxLength={12000} disabled={!paired||!TASK_API_ENABLED||active.length>=limit||busy}/>
          <button className="pc-primary-button" onClick={()=>void submit()} disabled={!paired||!TASK_API_ENABLED||!prompt.trim()||active.length>=limit||busy}>{busy?"ĐANG XỬ LÝ…":"GỬI NHIỆM VỤ ↗"}</button>
          <p className="pc-hint">Không lưu lệnh khi Offline. Chỉ gửi khi Desktop xác nhận kết nối và phiên ghép đôi hợp lệ.</p>
        </>}
        {tab==="tasks"&&<>
          <div className="pc-section-heading"><b>HÀNG ĐỢI DESKTOP</b><span>{paired?active.length+"/"+limit:"CHƯA ĐỒNG BỘ"}</span></div>
          {!paired&&<div className="pc-empty-state">Ghép đôi với Desktop để xem dữ liệu nhiệm vụ thật.</div>}
          {paired&&!TASK_API_ENABLED&&<div className="pc-empty-state">Ghép đôi đã xác thực. API đọc và điều khiển nhiệm vụ sẽ được mở sau kiểm thử bảo mật.</div>}
          {paired&&TASK_API_ENABLED&&tasks.length===0&&<div className="pc-empty-state">Desktop chưa có nhiệm vụ.</div>}
          {paired&&tasks.map(task=><article className="pc-task-card" key={task.id}><div className="pc-task-head"><b>{task.title||task.prompt||task.id}</b><span>{statusLabel(task.status)}</span></div>{task.summary&&<p>{task.summary}</p>}<small>{task.id}</small>{(task.status==="queued"||task.status==="running")&&<div className="pc-task-actions"><button onClick={()=>void taskAction(task,"priority")} disabled={busy}>ƯU TIÊN</button><button onClick={()=>void taskAction(task,"cancel")} disabled={busy}>HỦY</button></div>}</article>)}
        </>}
        {tab==="connection"&&<>
          <div className="pc-welcome pc-welcome-small"><small>SECURE REMOTE ACCESS</small><h1>Thiết lập<br/><em>kết nối riêng.</em></h1><p>Chỉ dùng HTTPS Tailscale Serve trong tailnet riêng. Không dùng IP công cộng hoặc mở port router.</p></div>
          <label className="pc-field-label">TAILSCALE HTTPS HOSTNAME</label>
          <input className="pc-text-input" value={hostInput} onChange={e=>setHostInput(e.target.value)} placeholder="https://ten-may.ten-tailnet.ts.net" inputMode="url" autoCapitalize="none" autoCorrect="off"/>
          <button className="pc-secondary-button" onClick={()=>void configure()} disabled={busy}>LƯU VÀ KIỂM TRA DESKTOP</button>
          <div className="pc-divider"/>
          <label className="pc-field-label">MÃ GHÉP ĐÔI DO DESKTOP HIỂN THỊ</label>
          <input className="pc-text-input pc-code-input" value={pairCode} onChange={e=>setPairCode(e.target.value.replace(/\D/g,"").slice(0,8))} placeholder="000000" inputMode="numeric" autoComplete="one-time-code"/>
          <button className="pc-primary-button" onClick={()=>void pair()} disabled={!host||busy||connection==="offline"}>GHÉP ĐÔI IPHONE</button>
          <p className="pc-hint">Mã ngắn hạn phải được chấp thuận tại Desktop. Không gửi mã qua chat và không đưa mã vào URL.</p>
          {pendingAck&&<div className="pc-session-card"><b>ĐANG CHỜ XÁC NHẬN PHIÊN</b><span>Token đã nhận; Desktop chưa xác nhận phản hồi cuối cùng.</span><button onClick={()=>void retryPairAck()} disabled={busy}>THỬ XÁC NHẬN LẠI</button></div>}
          {paired&&<div className="pc-session-card"><b>PHIÊN ĐANG HOẠT ĐỘNG</b><span>{desktopName}</span><small>{expiry?"Hết hạn: "+new Date(expiry).toLocaleString("vi-VN"):"Thời hạn do Desktop quản lý"}</small><button onClick={()=>void revoke()} disabled={busy}>XÓA TOKEN TRÊN IPHONE</button></div>}
        </>}
        {error&&<div className="pc-alert error">{error}</div>}
        {notice&&<div className="pc-alert notice">{notice}</div>}
        {paired&&lastSync&&<p className="pc-last-sync">ĐỒNG BỘ LẦN CUỐI · {new Date(lastSync).toLocaleTimeString("vi-VN")}</p>}
        {!paired&&connection==="offline"&&<p className="pc-last-sync">OFFLINE · Không có lệnh nào được lưu hoặc gửi ngầm.</p>}
      </div>
      <footer className="pc-footer"><span>AVP AI OFFICE</span><span>PRIVATE TAILNET · NO PUBLIC PORTS</span></footer>
    </div>
  </section>;
}

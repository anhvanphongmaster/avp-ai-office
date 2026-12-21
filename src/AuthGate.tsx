import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

const OWNER_EMAIL = "anhvanphongmaster@gmail.com";

export type SharedBrainDocument = {
  id: string;
  source_path: string;
  source_sha: string;
  title: string;
  document_type: string;
  evidence_status: string;
  visibility: string;
  content: string;
  updated_at: string;
};
const SharedBrainContext = createContext<SharedBrainDocument[]>([]);
export const useSharedBrain = () => useContext(SharedBrainContext);

type GateState = "checking" | "signed-out" | "checking-owner" | "denied" | "ready";

export default function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>("checking");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [brainDocuments, setBrainDocuments] = useState<SharedBrainDocument[]>([]);

  const verifyOwner = useCallback(async (activeSession: Session | null) => {
    if (!activeSession) {
      setState("signed-out");
      return;
    }
    if ((activeSession.user.email ?? "").toLowerCase() !== OWNER_EMAIL) {
      await supabase.auth.signOut();
      setState("denied");
      setMessage("Email này không có quyền truy cập AVP AI Office.");
      return;
    }
    setState("checking-owner");
    const { data: allowed, error: accessError } = await supabase.rpc("avp_owner_can_access");
    if (accessError || allowed !== true) {
      setState("denied");
      setMessage(accessError?.message ?? "Tài khoản chưa được cấp quyền Owner trong Shared Brain.");
      return;
    }
    const { data: documents, error: brainError } = await supabase.rpc("avp_get_brain_documents");
    if (brainError) {
      setState("denied");
      setMessage("Đăng nhập thành công nhưng chưa tải được Shared Brain: " + brainError.message);
      return;
    }
    setBrainDocuments(Array.isArray(documents) ? documents as SharedBrainDocument[] : []);
    setState("ready");
    setMessage("");
  }, []);

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setState("signed-out");
        setMessage(error.message);
      } else {
        void verifyOwner(data.session);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) {
        window.setTimeout(() => {
          if (alive) void verifyOwner(nextSession);
        }, 0);
      }
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [verifyOwner]);

  const requestLink = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: OWNER_EMAIL,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
        shouldCreateUser: true,
      },
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else setMessage("Đã gửi liên kết đăng nhập. Hãy kiểm tra hộp thư và thư mục Spam.");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setState("signed-out");
  };

  if (state === "ready") {
    return <>
      <SharedBrainContext.Provider value={brainDocuments}>
        {children}
      </SharedBrainContext.Provider>
      <div className="avp-auth-status">
        <span><i /> OWNER · {brainDocuments.length} TÀI LIỆU SHARED BRAIN</span>
        <button onClick={() => void signOut()}>ĐĂNG XUẤT</button>
      </div>
    </>;
  }

  return <main className="avp-auth-shell">
    <section className="avp-auth-card">
      <div className="avp-auth-mark">AVP</div>
      <p className="avp-auth-eyebrow">ANH VĂN PHÒNG · PRIVATE WORKSPACE</p>
      <h1>AI OFFICE</h1>
      {state === "checking" || state === "checking-owner" ? (
        <p className="avp-auth-copy">Đang xác minh phiên đăng nhập và quyền Owner…</p>
      ) : (
        <>
          <p className="avp-auth-copy">Không gian làm việc riêng. Đăng nhập bằng liên kết bảo mật gửi đến email chủ sở hữu.</p>
          <div className="avp-auth-email">{OWNER_EMAIL}</div>
          <form onSubmit={requestLink}>
            <button className="avp-auth-submit" type="submit" disabled={busy}>
              {busy ? "ĐANG GỬI LIÊN KẾT…" : "GỬI MAGIC LINK"}
            </button>
          </form>
          {state === "denied" && <button className="avp-auth-secondary" onClick={() => { setMessage(""); setState("signed-out"); }}>THỬ LẠI</button>}
        </>
      )}
      {message && <p className="avp-auth-message" role="status">{message}</p>}
      <small className="avp-auth-foot">SUPABASE AUTH · OWNER ACCESS ONLY</small>
    </section>
  </main>;
}

import { useMemo, useRef, useState } from "react";

type EntryKind = "task" | "output" | "issue" | "video" | "note";
type Entry = { id: string; kind: EntryKind; title: string; detail: string; status: string; createdAt: string };
const STORAGE_KEY = "avp-office-workspace-v1";
const kindNames: Record<EntryKind, string> = { task: "Công việc", output: "Đầu ra", issue: "Trục trặc", video: "Video", note: "Ghi chú" };
const readEntries = (): Entry[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && typeof item.id === "string")
      .map((item) => ({
        id: String(item.id),
        kind: item.kind === "training" ? "note" : (["task", "output", "issue", "video", "note"].includes(String(item.kind)) ? item.kind as EntryKind : "note"),
        title: String(item.title ?? ""),
        detail: String(item.detail ?? ""),
        status: String(item.status ?? "Đã lưu"),
        createdAt: String(item.createdAt ?? new Date(0).toISOString()),
      }));
  } catch { return []; }
};

export default function ReportsWorkspace({ page }: { page: "reports" | "knowledge" }) {
  const [entries, setEntries] = useState<Entry[]>(readEntries);
  const [kind, setKind] = useState<EntryKind>(page === "knowledge" ? "video" : "task");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [status, setStatus] = useState("Đang chờ");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const tasks = useMemo(() => entries.filter((item) => item.kind === "task"), [entries]);
  const values = [
    { label: "Đang xử lý", value: tasks.filter((item) => item.status === "Đang làm").length, tone: "mint" },
    { label: "Tồn đọng", value: tasks.filter((item) => item.status === "Đang chờ").length, tone: "blue" },
    { label: "Trễ hạn", value: tasks.filter((item) => item.status === "Trễ hạn").length, tone: "amber" },
    { label: "Trục trặc", value: entries.filter((item) => item.kind === "issue").length, tone: "rose" },
  ];
  const save = (next: Entry[]) => { setEntries(next); localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); };
  const addEntry = () => {
    if (!title.trim()) { setNotice("Nhập tên hoặc tiêu đề trước nhé."); return; }
    const entry: Entry = { id: crypto.randomUUID(), kind, title: title.trim(), detail: detail.trim(), status: kind === "task" ? status : "Đã lưu", createdAt: new Date().toISOString() };
    save([entry, ...entries]); setTitle(""); setDetail(""); setNotice("Đã lưu cục bộ trên máy này.");
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const content = await file.text();
      let rows: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed: unknown = JSON.parse(content);
        rows = Array.isArray(parsed) ? parsed as Record<string, unknown>[] : [parsed as Record<string, unknown>];
      } else {
        const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
        const headers = lines.shift()?.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "")) ?? [];
        rows = lines.map((line) => { const cells = line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)?.map((cell) => cell.replace(/,$/, "").trim().replace(/^"|"$/g, "").replace(/""/g, '"')) ?? []; return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])); });
      }
      const imported = rows.map((row, index): Entry => {
        const rawKind = String(row.kind ?? row.type ?? "video").toLowerCase();
        const normalizedKind: EntryKind = rawKind.includes("issue") || rawKind.includes("trục") ? "issue" : rawKind.includes("train") || rawKind.includes("đào") || rawKind.includes("note") || rawKind.includes("ghi chú") ? "note" : rawKind.includes("task") || rawKind.includes("công") ? "task" : rawKind.includes("output") || rawKind.includes("đầu ra") ? "output" : "video";
        return { id: crypto.randomUUID() + index, kind: normalizedKind, title: String(row.title ?? row.name ?? row.video ?? `Dòng dữ liệu ${index + 1}`), detail: String(row.detail ?? row.description ?? row.notes ?? row.url ?? ""), status: String(row.status ?? (normalizedKind === "task" ? "Đang chờ" : "Đã lưu")), createdAt: new Date().toISOString() };
      });
      save([...imported, ...entries]); setNotice(`Đã nạp ${imported.length} dòng từ ${file.name}.`);
    } catch { setNotice("Không đọc được file. Hãy dùng CSV hoặc JSON hợp lệ."); }
    if (fileRef.current) fileRef.current.value = "";
  };
  const removeEntry = (id: string) => save(entries.filter((item) => item.id !== id));
  const formatDate = (value: string) => new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

  return <section className="workspace-page">
    <div className="workspace-heading"><div><div className="workspace-eyebrow">AVP · ĐIỀU HÀNH</div><h1>{page === "reports" ? "Báo cáo hoạt động" : "Kho tri thức"}</h1><p>{page === "reports" ? "Theo dõi công việc, vấn đề phát sinh, đầu ra và lịch sử." : "Lưu trữ video, tài liệu và ghi chú tham khảo."}</p></div><div className="local-badge"><i /> LƯU TRÊN MÁY NÀY</div></div>
    {page === "reports" && <div className="report-cards">{values.map((item) => <article className={`report-card ${item.tone}`} key={item.label}><span>{item.label}</span><strong>{item.value}</strong><small>{tasks.length ? "Từ dữ liệu đã nhập" : "Chưa có dữ liệu công việc"}</small></article>)}<article className="report-card violet"><span>Đầu ra đã ghi</span><strong>{entries.filter((item) => item.kind === "output").length}</strong><small>Video, tài liệu hoặc kết quả</small></article></div>}
    <div className="workspace-columns">
      <section className="workspace-card entry-card"><div className="section-title"><div><span className="workspace-eyebrow">{page === "reports" ? "CẬP NHẬT BẢNG THEO DÕI" : "THÊM VÀO KHO"}</span><h2>{page === "reports" ? "Ghi nhận một mục" : "Thêm nội dung vào kho"}</h2></div><button className="import-button" onClick={() => fileRef.current?.click()}>Nạp CSV / JSON</button><input ref={fileRef} type="file" accept=".csv,.json,application/json,text/csv" hidden onChange={(event) => void importFile(event.target.files?.[0])} /></div>
        <label>Loại thông tin<select value={kind} onChange={(event) => setKind(event.target.value as EntryKind)}>{Object.entries(kindNames).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>
        <label>Tiêu đề<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={kind === "video" ? "Ví dụ: 5 hàm Excel tiết kiệm thời gian" : "Tên việc, vấn đề hoặc nội dung"} /></label>
        <label>Ghi chú / dữ liệu<textarea value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Link video, kết quả, yêu cầu, bài học hoặc hướng dẫn…" rows={4} /></label>
        <div className="form-row">{kind === "task" && <label>Trạng thái<select value={status} onChange={(event) => setStatus(event.target.value)}>{["Đang chờ", "Đang làm", "Trễ hạn", "Hoàn tất"].map((name) => <option key={name}>{name}</option>)}</select></label>}</div>
        <div className="form-actions"><button className="save-button" onClick={addEntry}>Lưu mục</button>{notice && <small>{notice}</small>}</div>
        <p className="format-hint">CSV dùng cột <code>title,detail,kind,status</code>. JSON dùng danh sách object cùng các tên trường này.</p>
      </section>
      <section className="workspace-card history-card"><div className="section-title"><div><span className="workspace-eyebrow">{page === "reports" ? "NHẬT KÝ" : "DỮ LIỆU ĐÃ NẠP"}</span><h2>{page === "reports" ? "Lịch sử & đầu ra" : "Kho nội dung"}</h2></div><span className="entry-count">{entries.length} mục</span></div>
        <div className="entry-list">{entries.length === 0 ? <div className="empty-state"><span>◷</span><b>Chưa có dữ liệu</b><small>Thêm mục hoặc nạp file CSV / JSON để bắt đầu.</small></div> : entries.map((item) => <article className="entry-row" key={item.id}><div className={`entry-kind kind-${item.kind}`}>{kindNames[item.kind]}</div><div className="entry-copy"><div className="entry-heading"><b>{item.title}</b><time>{formatDate(item.createdAt)}</time></div><p>{item.detail || "Không có ghi chú"}</p><small>{item.status}</small></div><button className="delete-entry" title="Xóa mục" onClick={() => removeEntry(item.id)}>×</button></article>)}</div>
      </section>
    </div>
    <div className="workspace-footnote"><span>ⓘ</span> Dữ liệu được lưu cục bộ trong trình duyệt trên thiết bị này; chưa kết nối nguồn runtime bên ngoài.</div>
  </section>;
}

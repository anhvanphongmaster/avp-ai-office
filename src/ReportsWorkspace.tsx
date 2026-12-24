export default function ReportsWorkspace({ page }: { page: "reports" | "knowledge" }) {
  const isReports = page === "reports";
  const title = isReports ? "Báo cáo hoạt động" : "Kho tri thức & đào tạo";
  const description = isReports
    ? "Khung hiển thị báo cáo sẽ được kết nối với nguồn dữ liệu thực tế sau này."
    : "Khung quản lý tài liệu và nội dung đào tạo. Chưa có dữ liệu nào được nạp cho Agent.";
  return <section className="workspace-page">
    <div className="workspace-heading"><div><div className="workspace-eyebrow">AVP · WORKSPACE</div><h1>{title}</h1><p>{description}</p></div><div className="local-badge"><i /> CHƯA KẾT NỐI</div></div>
    {isReports && <div className="report-cards">{["Đang xử lý","Tồn đọng","Trễ hạn","Trục trặc","Đầu ra"].map(label => <article className="report-card" key={label}><span>{label}</span><strong>—</strong><small>Chưa có nguồn dữ liệu</small></article>)}</div>}
    <div className="workspace-columns">
      <section className="workspace-card entry-card"><div className="section-title"><div><span className="workspace-eyebrow">{isReports ? "BÁO CÁO" : "KHO TRI THỨC"}</span><h2>{isReports ? "Bộ lọc báo cáo" : "Nguồn tài liệu"}</h2></div></div>
        <label>Phân loại<select disabled defaultValue=""><option value="">Chưa cấu hình</option></select></label>
        <label>Tìm kiếm<input disabled placeholder="Chưa kết nối nguồn dữ liệu" /></label>
        <label>Ghi chú / truy vấn<textarea disabled placeholder="Chức năng sẽ được mở sau khi hoàn tất thiết kế quyền và quy tắc Agent." rows={4} /></label>
        <div className="form-actions"><button className="save-button" disabled>CHƯA KẾT NỐI</button><small>Chưa có thao tác lưu hoặc nhập dữ liệu.</small></div>
      </section>
      <section className="workspace-card history-card"><div className="section-title"><div><span className="workspace-eyebrow">{isReports ? "DỮ LIỆU BÁO CÁO" : "TÀI LIỆU"}</span><h2>{isReports ? "Lịch sử & đầu ra" : "Kho nội dung"}</h2></div><span className="entry-count">0 mục</span></div>
        <div className="entry-list"><div className="empty-state"><span>◷</span><b>CHƯA CÓ DỮ LIỆU</b><small>Giao diện sẵn sàng; nguồn dữ liệu chưa được kết nối.</small></div></div>
      </section>
    </div>
    <div className="workspace-footnote"><span>ⓘ</span> Đây là giao diện tĩnh. Agent chưa đọc, ghi, nhập hoặc sử dụng dữ liệu từ khu vực này.</div>
  </section>;
}
import { createElement } from "react";
import { ArrowRight, BookOpen, ChartNoAxesColumn, CheckCircle2, Clock3, Languages, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { actions, textbooks } from "./dashboardLinks";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const dayFormat = new Intl.DateTimeFormat("vi-VN", { weekday: "short" });

export function WelcomeBanner({ resume }) {
  const progress = resume?.answered != null ? `${resume.answered}/${resume.total} câu đã trả lời`
    : Number.isInteger(resume?.remaining) ? `${resume.remaining} thẻ còn lại`
    : Number.isInteger(resume?.index) ? `Câu ${Math.min(resume.index + 1, resume.total)}/${resume.total}`
    : resume ? `${resume.total} ${resume.mode === "Flashcard" ? "thẻ" : "câu"}` : "";
  return <section className="dashboard-banner relative isolate overflow-hidden rounded-2xl p-5 sm:p-7">
    <span aria-hidden="true" lang="ja" className="dashboard-kanji">学</span>
    <h2 lang="ja" className="text-xl font-bold sm:text-3xl">今日も頑張りましょう！</h2>
    <p className="theme-muted mt-2">Cùng cố gắng học tiếng Nhật mỗi ngày.</p>
    {resume && <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <strong>{resume.name}</strong>
      <span className="theme-muted">{resume.mode} · {progress}</span>
      {Number.isFinite(resume.deadline) && <span className="theme-muted">Hạn nộp {date.format(resume.deadline)}</span>}
    </div>}
    <Link to={resume ? "/review-session" : "/vocabulary"} state={resume?.state}
      className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
      {resume ? "Tiếp tục học" : "Bắt đầu học"} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  </section>;
}

export function LearningLinks() {
  return <>
    <section aria-labelledby="dashboard-actions">
      <h2 id="dashboard-actions" className="mb-3 text-xl font-bold">Luyện tập nhanh</h2>
      <div className="dashboard-link-grid">
        {actions.map(({ label, description, to, icon: Icon, tone }) => <Link key={label}
          to={to} className="dashboard-card dashboard-action flex items-start gap-3 rounded-xl p-4">
          <span data-tone={tone} className="dashboard-icon">{createElement(Icon, { size: 20, "aria-hidden": true })}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{label}</span>
            <span className="theme-muted mt-1 block text-sm">{description}</span>
          </span>
          <ArrowRight size={16} className="theme-muted mt-1 shrink-0" aria-hidden="true" />
        </Link>)}
      </div>
    </section>
    <section aria-labelledby="dashboard-textbooks">
      <h2 id="dashboard-textbooks" className="mb-3 text-xl font-bold">Giáo trình</h2>
      <div className="dashboard-book-grid">
        {textbooks.map(({ label, description, to, detail, cover, tone }) => <Link key={label}
          to={to} className="dashboard-card dashboard-action flex h-full flex-col overflow-hidden rounded-xl">
          <span data-tone={tone} className="dashboard-cover" lang="ja" aria-hidden="true">{cover}</span>
          <span className="flex flex-1 items-start justify-between gap-2 p-4">
            <span className="min-w-0">
              <span className="theme-muted block text-xs font-semibold">{detail}</span>
              <span className="mt-1 block font-bold">{label}</span>
              <span className="theme-muted mt-1 block text-sm">{description}</span>
            </span>
            <ArrowRight size={16} className="theme-muted mt-1 shrink-0" aria-hidden="true" />
          </span>
        </Link>)}
      </div>
    </section>
  </>;
}

export function LearningStats({ dashboard }) {
  const stats = [
    ["Từ vựng đã học", null, BookOpen],
    ["Kanji đã học", null, Languages],
    ["Từ cần ôn lại", null, RotateCcw],
    ["Độ chính xác", dashboard.accuracy == null ? null : dashboard.accuracy + "%", ChartNoAxesColumn],
    ["Phiên đã hoàn thành", dashboard.activity.length || null, CheckCircle2],
  ];
  return <section aria-labelledby="dashboard-stats">
    <h2 id="dashboard-stats" className="mb-3 text-xl font-bold">Thống kê học tập</h2>
    <dl className="dashboard-stat-grid">
      {stats.map(([label, value, Icon]) => <div key={label} className="dashboard-card min-w-0 rounded-xl p-4">
        <dt className="theme-muted flex items-start gap-2 text-sm">{createElement(Icon, { size: 16, className: "mt-0.5 shrink-0", "aria-hidden": true })}{label}</dt>
        <dd className="mt-2 font-semibold">{value ?? <span className="theme-muted text-sm font-normal">Chưa có dữ liệu</span>}</dd>
      </div>)}
    </dl>
    {dashboard.activity.length > 0 && <p className="theme-muted mt-2 text-xs">Thống kê từ các phiên lưu trên thiết bị này. Độ chính xác tính từ Quiz và bài kiểm tra.</p>}
  </section>;
}

function WeeklyActivity({ activity }) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - 6 + index);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    return { day, count: activity.filter(({ time }) => time >= +day && time < +next).length };
  });
  const max = Math.max(...days.map(({ count }) => count));
  if (!max) return null;
  return <figure className="dashboard-card rounded-xl p-4">
    <figcaption className="font-semibold">Phiên hoàn thành trong 7 ngày</figcaption>
    <ol className="mt-3 grid grid-cols-7 gap-1.5">
      {days.map(({ day, count }) => <li key={+day} className="text-center text-xs"
        title={day.toLocaleDateString("vi-VN") + " · " + count + " phiên"}>
        <span className="theme-muted block tabular-nums">{count}</span>
        <div className="dashboard-chart-track my-1 flex h-16 items-end rounded" aria-hidden="true">
          <span className="block w-full rounded bg-blue-600" style={{ height: (count * 100 / max) + "%" }} />
        </div>
        <span className="theme-muted">{dayFormat.format(day)}</span>
      </li>)}
    </ol>
  </figure>;
}

export function RecentActivity({ activity }) {
  return <section aria-labelledby="dashboard-recent">
    <h2 id="dashboard-recent" className="mb-3 text-xl font-bold">Hoạt động gần đây</h2>
    {!activity.length ? <p className="dashboard-card theme-muted flex items-center gap-2 rounded-xl p-4 text-sm">
      <Clock3 size={17} aria-hidden="true" /> Chưa có kết quả học tập được lưu.
    </p> : <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
      <ul className="dashboard-card divide-y rounded-xl">
        {activity.slice(0, 5).map(({ id, name, mode, time, total, correct }) => <li key={id ?? time + name}
          className="flex flex-wrap justify-between gap-x-4 gap-y-1 p-4">
          <div className="min-w-0">
            <p className="font-semibold">{name}</p>
            <p className="theme-muted text-sm">{mode} · {total} câu{correct != null && ` · ${correct}/${total} đúng`}</p>
          </div>
          <div className="theme-muted text-xs">
            <p>Đã hoàn thành</p><time dateTime={new Date(time).toISOString()}>{date.format(time)}</time>
          </div>
        </li>)}
      </ul>
      <WeeklyActivity activity={activity} />
    </div>}
  </section>;
}

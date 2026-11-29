import { useState } from "react";
import { readDashboard } from "./Home/dashboardData";
import { WelcomeBanner, LearningLinks, LearningStats, RecentActivity } from "./Home/DashboardSections";
import "./Home/dashboard.css";

export default function Home() {
  const [dashboard] = useState(readDashboard);

  return <div className="learning-dashboard mx-auto max-w-6xl space-y-7 pb-6">
    <header>
      <h1 className="text-3xl font-bold tracking-tight">Trang chủ</h1>
      <p className="theme-muted mt-1 text-sm"><span lang="ja">日本語学習</span> · Không gian học tiếng Nhật</p>
    </header>
    <WelcomeBanner resume={dashboard.resume} />
    <LearningLinks />
    <LearningStats dashboard={dashboard} />
    <RecentActivity activity={dashboard.activity} />
  </div>;
}

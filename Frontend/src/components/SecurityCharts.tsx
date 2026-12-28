import type { AnalyticsData } from "../types/auth";

export function SecurityCharts({ data }: { data: AnalyticsData }) {
  const maxDaily = Math.max(
    1,
    ...data.daily.map((d) => Math.max(d.success, d.failed, d.denied))
  );

  const userCount = data.roles.USER ?? 0;
  const adminCount = data.roles.ADMIN ?? 0;
  const superCount = data.roles.SUPERADMIN ?? 0;
  const totalRoles = Math.max(1, userCount + adminCount + superCount);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const userLen = (userCount / totalRoles) * circumference;
  const adminLen = (adminCount / totalRoles) * circumference;
  const superLen = (superCount / totalRoles) * circumference;

  return (
    <div className="charts-grid">
      <section className="card chart-card">
        <div className="chart-head">
          <div>
            <h3 className="card-title">Security Activity (Last 7 Days)</h3>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Daily logins, failed attempts, and 403 blocks
            </p>
          </div>
          <div className="chart-legend">
            <span><i className="legend-dot success" />Success</span>
            <span><i className="legend-dot warn" />Failed</span>
            <span><i className="legend-dot danger" />403</span>
          </div>
        </div>

        <div className="bar-chart">
          {data.daily.map((d) => (
            <div key={d.date} className="bar-group">
              <div className="bar-track">
                <div
                  className="bar-col success"
                  style={{ height: `${Math.max(d.success > 0 ? 8 : 0, (d.success / maxDaily) * 100)}%` }}
                  title={`${d.label}: ${d.success} successful logins`}
                />
                <div
                  className="bar-col warn"
                  style={{ height: `${Math.max(d.failed > 0 ? 8 : 0, (d.failed / maxDaily) * 100)}%` }}
                  title={`${d.label}: ${d.failed} failed/locked logins`}
                />
                <div
                  className="bar-col danger"
                  style={{ height: `${Math.max(d.denied > 0 ? 8 : 0, (d.denied / maxDaily) * 100)}%` }}
                  title={`${d.label}: ${d.denied} 403 blocked attempts`}
                />
              </div>
              <span className="bar-label">{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card chart-card">
        <h3 className="card-title">Role Distribution</h3>
        <p className="card-subtitle">Accounts grouped by assigned RBAC role</p>

        <div className="donut-wrap">
          <svg width="150" height="150" viewBox="0 0 150 150" aria-label="Role distribution chart">
            <circle cx="75" cy="75" r={radius} fill="none" stroke="var(--border)" strokeWidth="20" />
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="20"
              strokeDasharray={`${userLen} ${circumference}`}
              strokeDashoffset={0}
              transform="rotate(-90 75 75)"
            />
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="20"
              strokeDasharray={`${adminLen} ${circumference}`}
              strokeDashoffset={-userLen}
              transform="rotate(-90 75 75)"
            />
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#ef4444"
              strokeWidth="20"
              strokeDasharray={`${superLen} ${circumference}`}
              strokeDashoffset={-(userLen + adminLen)}
              transform="rotate(-90 75 75)"
            />
            <text x="75" y="72" textAnchor="middle" className="donut-total">
              {userCount + adminCount + superCount}
            </text>
            <text x="75" y="90" textAnchor="middle" className="donut-sub">
              USERS
            </text>
          </svg>

          <div className="donut-legend">
            <div className="donut-legend-row">
              <span><i className="legend-dot role-u" />USER</span>
              <strong>{userCount}</strong>
            </div>
            <div className="donut-legend-row">
              <span><i className="legend-dot role-a" />ADMIN</span>
              <strong>{adminCount}</strong>
            </div>
            <div className="donut-legend-row">
              <span><i className="legend-dot role-s" />SUPERADMIN</span>
              <strong>{superCount}</strong>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

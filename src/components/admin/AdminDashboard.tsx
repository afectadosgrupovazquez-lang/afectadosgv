import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Company, Invoice, UserAccount, WorkerProfile } from '../../types/domain';
import { formatPYG, toDate } from '../../utils/formatters';

interface Props {
  users: UserAccount[];
  profiles: WorkerProfile[];
  invoices: Invoice[];
  companies: Company[];
}

const CHART_COLORS = ['#1e3a8a', '#1d4ed8', '#0284c7', '#0f766e', '#b45309', '#b91c1c', '#475569'];

function formatShortPYG(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return String(value);
}

export function AdminDashboard({ users, profiles, invoices, companies }: Props) {
  const kpis = useMemo(() => {
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const workersCount = profiles.filter((p) => p.affectedType === 'Trabajador').length;
    const outsourcedCount = profiles.filter((p) => p.affectedType === 'Tercerizado').length;
    const validInvoices = invoices.filter((i) => i.status !== 'Rechazada');
    const totalDeclared = validInvoices.reduce((s, i) => s + i.amount, 0);
    const totalVerified = invoices
      .filter((i) => i.status === 'Verificada')
      .reduce((s, i) => s + i.amount, 0);
    const totalPendingReview = invoices
      .filter((i) => i.status === 'Pendiente de revisión' || i.status === 'En verificación')
      .reduce((s, i) => s + i.amount, 0);
    const observedCount = invoices.filter((i) => i.status === 'Observada').length;
    const rejectedCount = invoices.filter((i) => i.status === 'Rechazada').length;
    const affectedWithDebt = new Set(validInvoices.map((i) => i.uid)).size;
    const avgDebt = affectedWithDebt > 0 ? Math.round(totalDeclared / affectedWithDebt) : 0;

    return {
      totalUsers: users.length,
      activeUsers,
      workersCount,
      outsourcedCount,
      companiesCount: companies.filter((c) => c.status === 'active').length,
      totalCompanies: companies.length,
      totalInvoices: invoices.length,
      totalDeclared,
      totalVerified,
      totalPendingReview,
      observedCount,
      rejectedCount,
      avgDebt,
    };
  }, [companies, invoices, profiles, users]);

  const charts = useMemo(() => {
    const profileByUid = new Map(profiles.map((p) => [p.uid, p]));
    const validInvoices = invoices.filter((i) => i.status !== 'Rechazada');

    const deptMap = new Map<string, { name: string; amount: number; users: Set<string> }>();
    for (const p of profiles) {
      const entry = deptMap.get(p.departmentName) || {
        name: p.departmentName,
        amount: 0,
        users: new Set<string>(),
      };
      entry.users.add(p.uid);
      deptMap.set(p.departmentName, entry);
    }
    for (const inv of validInvoices) {
      const prof = profileByUid.get(inv.uid);
      const deptName = prof?.departmentName || 'Sin ficha';
      const entry = deptMap.get(deptName) || {
        name: deptName,
        amount: 0,
        users: new Set<string>(),
      };
      entry.amount += inv.amount;
      deptMap.set(deptName, entry);
    }
    const byDept = Array.from(deptMap.values())
      .map((d) => ({
        name: d.name,
        monto: d.amount,
        afectados: d.users.size,
      }))
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 10);

    const companyMap = new Map<string, { name: string; declarado: number; verificado: number }>();
    for (const inv of validInvoices) {
      const entry = companyMap.get(inv.companyName) || {
        name: inv.companyName,
        declarado: 0,
        verificado: 0,
      };
      entry.declarado += inv.amount;
      if (inv.status === 'Verificada') entry.verificado += inv.amount;
      companyMap.set(inv.companyName, entry);
    }
    const byCompany = Array.from(companyMap.values()).sort(
      (a, b) => b.declarado - a.declarado
    );

    const monthMap = new Map<string, number>();
    for (const inv of validInvoices) {
      const ym = inv.periodStart.slice(0, 7);
      monthMap.set(ym, (monthMap.get(ym) || 0) + inv.amount);
    }
    const sortedMonths = Array.from(monthMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    let running = 0;
    const byMonth = sortedMonths.map(([month, monto]) => {
      running += monto;
      return { month, monto, acumulado: running };
    });

    const typeCounts = new Map<string, number>();
    for (const p of profiles) {
      typeCounts.set(p.affectedType, (typeCounts.get(p.affectedType) || 0) + 1);
    }
    const byType = Array.from(typeCounts.entries()).map(([name, value]) => ({
      name,
      value,
    }));

    const statusCounts = new Map<string, number>();
    for (const inv of invoices) {
      statusCounts.set(inv.status, (statusCounts.get(inv.status) || 0) + 1);
    }
    const byStatus = Array.from(statusCounts.entries()).map(([name, value]) => ({
      name,
      value,
    }));

    const regMap = new Map<string, number>();
    for (const u of users) {
      const d = toDate(u.createdAt);
      if (d) {
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        regMap.set(ym, (regMap.get(ym) || 0) + 1);
      }
    }
    const userEvolution = Array.from(regMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([mes, registros]) => ({ mes, registros }));

    return { byDept, byCompany, byMonth, byType, byStatus, userEvolution };
  }, [invoices, profiles, users]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Dashboard Ejecutivo de Administración
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Indicadores globales en tiempo real. Las facturas rechazadas se excluyen de los montos
          pendientes válidos.
        </p>
      </div>

      {/* 12 Indicadores principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total usuarios registrados', val: kpis.totalUsers, sub: `${kpis.activeUsers} activos` },
          { label: 'Trabajadores / Tercerizados', val: `${kpis.workersCount} / ${kpis.outsourcedCount}`, sub: `${profiles.length} fichas completas` },
          { label: 'Empresas registradas', val: kpis.companiesCount, sub: `${kpis.totalCompanies} totales en catálogo` },
          { label: 'Total facturas cargadas', val: kpis.totalInvoices, sub: `${kpis.observedCount} observadas · ${kpis.rejectedCount} rechazadas` },
          { label: 'Monto declarado pendiente', val: formatPYG(kpis.totalDeclared), sub: 'Válido (excluye rechazadas)' },
          { label: 'Monto total verificado', val: formatPYG(kpis.totalVerified), sub: 'Revisión documental aprobada' },
          { label: 'Monto pendiente de revisión', val: formatPYG(kpis.totalPendingReview), sub: 'Pendientes o en verificación' },
          { label: 'Promedio deuda por afectado', val: formatPYG(kpis.avgDebt), sub: 'Sobre declarantes activos' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-xl p-5"
          >
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {item.val}
            </p>
            <p className="text-xs text-slate-500 mt-1">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* 8 Gráficos estadísticos */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Monto adeudado por departamento (Gs.)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byDept}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={formatShortPYG} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatPYG(Number(v))} />
                <Bar dataKey="monto" name="Declarado" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Cantidad de afectados por departamento
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byDept}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="afectados" name="Afectados" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Montos declarados vs. verificados por empresa
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byCompany}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={formatShortPYG} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatPYG(Number(v))} />
                <Legend />
                <Bar dataKey="declarado" name="Declarado" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="verificado" name="Verificado" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Montos por año y mes (periodo adeudado)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={formatShortPYG} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatPYG(Number(v))} />
                <Bar dataKey="monto" name="Monto mensual" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Distribución por tipo de afectado
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.byType}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={80}
                  label
                >
                  {charts.byType.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Estado de las facturas
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.byStatus}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={80}
                  label
                >
                  {charts.byStatus.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Evolución de registros de usuarios
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.userEvolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="registros"
                  name="Altas"
                  stroke="#1e3a8a"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Evolución acumulada de montos declarados
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={formatShortPYG} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatPYG(Number(v))} />
                <Area
                  type="monotone"
                  dataKey="acumulado"
                  name="Acumulado PYG"
                  stroke="#1d4ed8"
                  fill="#dbeafe"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

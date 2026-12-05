import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getAllCompanies,
  getAllInvoices,
  getAllProfiles,
  getAllUsers,
  getAuditLogs,
  getNotificationsForUser,
  getReportHistory,
  getSystemSettings,
  getUserInvoices,
} from '../services/firestoreService';
import {
  AuditLog,
  Company,
  Invoice,
  NotificationItem,
  ReportRecord,
  SystemSettings,
  UserAccount,
  WorkerProfile,
} from '../types/domain';
import { ChangePasswordView } from './ChangePasswordView';
import { InvoiceForm } from './InvoiceForm';
import { MyInvoicesTable } from './MyInvoicesTable';
import { ProfileForm } from './ProfileForm';
import { RoleLabel } from './StatusBadge';
import { UserDashboard } from './UserDashboard';
import { AdminAuditSettingsPanel } from './admin/AdminAuditSettingsPanel';
import { AdminCompaniesPanel } from './admin/AdminCompaniesPanel';
import { AdminDashboard } from './admin/AdminDashboard';
import { AdminInvoicesPanel } from './admin/AdminInvoicesPanel';
import { AdminReportsPanel } from './admin/AdminReportsPanel';
import { AdminUsersPanel } from './admin/AdminUsersPanel';

type NavTab =
  | 'dashboard'
  | 'new-invoice'
  | 'my-invoices'
  | 'profile'
  | 'change-password'
  | 'admin-dashboard'
  | 'admin-companies'
  | 'admin-invoices'
  | 'admin-users'
  | 'admin-reports'
  | 'admin-settings';

export function WorkspaceShell() {
  const { userAccount, profile, setProfileDirect, logout } = useAuth();

  const isStaff =
    userAccount?.role === 'superadmin' ||
    userAccount?.role === 'admin' ||
    userAccount?.role === 'verifier';
  const isAdmin =
    userAccount?.role === 'superadmin' || userAccount?.role === 'admin';

  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (isStaff && !profile) return 'admin-dashboard';
    return profile ? 'dashboard' : 'profile';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [userInvoices, setUserInvoices] = useState<Invoice[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);

  // Admin datasets
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [allProfiles, setAllProfiles] = useState<WorkerProfile[]>([]);
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);
  const [allCompanies, setAllCompanies] = useState<Company[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [reportsHistory, setReportsHistory] = useState<ReportRecord[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);

  const [loadingData, setLoadingData] = useState(true);

  const loadWorkspaceData = useCallback(async () => {
    if (!userAccount) return;
    setLoadingData(true);
    try {
      const [uInvoices, notifs] = await Promise.all([
        getUserInvoices(userAccount.uid),
        getNotificationsForUser(userAccount.uid),
      ]);
      setUserInvoices(uInvoices);
      setNotifications(notifs);

      if (isStaff) {
        const [usrs, profs, invs, cos, reps, sets] = await Promise.all([
          getAllUsers(),
          getAllProfiles(),
          getAllInvoices(),
          getAllCompanies(),
          getReportHistory(userAccount.uid, isAdmin),
          getSystemSettings(),
        ]);
        setAllUsers(usrs);
        setAllProfiles(profs);
        setAllInvoices(invs);
        setAllCompanies(cos);
        setReportsHistory(reps);
        setSystemSettings(sets);
        if (isAdmin) {
          const logs = await getAuditLogs();
          setAuditLogs(logs);
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, isStaff, userAccount]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!profile && !isStaff && activeTab !== 'profile' && activeTab !== 'change-password') {
      setActiveTab('profile');
    }
  }, [activeTab, isStaff, profile]);

  if (!userAccount) return null;

  const userNav: { id: NavTab; label: string; icon: typeof LayoutDashboard; disabled?: boolean }[] = [
    { id: 'dashboard', label: 'Mi Panel', icon: LayoutDashboard, disabled: !profile },
    { id: 'new-invoice', label: 'Cargar factura', icon: PlusCircle, disabled: !profile },
    { id: 'my-invoices', label: 'Mis facturas', icon: FileText, disabled: !profile },
    { id: 'profile', label: 'Mis datos personales', icon: UserCheck },
    { id: 'change-password', label: 'Seguridad y clave', icon: KeyRound },
  ];

  const adminNav: { id: NavTab; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }[] = [
    { id: 'admin-dashboard', label: 'Dashboard general', icon: BarChart3 },
    { id: 'admin-invoices', label: 'Verificar facturas', icon: CheckSquare },
    { id: 'admin-companies', label: 'Empresas / Empleadores', icon: Building2, adminOnly: true },
    { id: 'admin-users', label: 'Usuarios y fichas', icon: Users, adminOnly: true },
    { id: 'admin-reports', label: 'Reportes PDF/Excel', icon: FileSpreadsheet, adminOnly: true },
    { id: 'admin-settings', label: 'Auditoría y ajustes', icon: Settings, adminOnly: true },
  ];

  const selectTab = (tab: NavTab) => {
    setEditingInvoice(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <div className="px-5 py-5 border-b border-slate-800">
        <p className="text-sm font-bold text-white tracking-tight">
          Registro Ex Grupo Vázquez
        </p>
        <p className="text-xs text-slate-400 mt-1 truncate">{userAccount.email}</p>
        <div className="mt-2.5">
          <RoleLabel role={userAccount.role} />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-3 text-xs font-medium text-slate-400 mb-2">
            Área del Afectado
          </p>
          <div className="space-y-1">
            {userNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white'
                      : item.disabled
                        ? 'text-slate-600 cursor-not-allowed'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isStaff && (
          <div>
            <p className="px-3 text-xs font-medium text-slate-400 mb-2">
              Administración y Control
            </p>
            <div className="space-y-1">
              {adminNav
                .filter((i) => !i.adminOnly || isAdmin)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-slate-800">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <span className="text-sm font-bold truncate">Registro Ex Grupo Vázquez</span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Abrir menú"
          className="p-2 rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full relative">
            {renderSidebarContent()}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Cerrar menú"
              className="absolute top-4 right-3 p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {systemSettings?.institutionalNotice && (
          <div className="mb-6 p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-950">
            {systemSettings.institutionalNotice}
          </div>
        )}

        {loadingData && !profile && !isStaff ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
            Cargando datos de la plataforma...
          </div>
        ) : (
          <>
            {activeTab === 'profile' && (
              <ProfileForm
                uid={userAccount.uid}
                email={userAccount.email}
                existingProfile={profile}
                onSaved={(saved) => {
                  setProfileDirect(saved);
                  void loadWorkspaceData();
                  setActiveTab('dashboard');
                }}
              />
            )}

            {activeTab === 'dashboard' && profile && (
              <UserDashboard
                profile={profile}
                invoices={userInvoices}
                notifications={notifications}
                onRefreshNotifications={() => void loadWorkspaceData()}
                onNavigate={(tab) => setActiveTab(tab)}
                onLogout={logout}
              />
            )}

            {activeTab === 'new-invoice' && profile && (
              <InvoiceForm
                profile={profile}
                existingInvoices={userInvoices}
                editingInvoice={editingInvoice}
                onSaved={() => {
                  setEditingInvoice(null);
                  void loadWorkspaceData();
                  setActiveTab('my-invoices');
                }}
                onCancel={
                  editingInvoice
                    ? () => {
                        setEditingInvoice(null);
                        setActiveTab('my-invoices');
                      }
                    : undefined
                }
              />
            )}

            {activeTab === 'my-invoices' && profile && (
              <MyInvoicesTable
                invoices={userInvoices}
                userEmail={userAccount.email}
                onNewInvoice={() => {
                  setEditingInvoice(null);
                  setActiveTab('new-invoice');
                }}
                onEditInvoice={(inv) => {
                  setEditingInvoice(inv);
                  setActiveTab('new-invoice');
                }}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}

            {activeTab === 'change-password' && <ChangePasswordView />}

            {activeTab === 'admin-dashboard' && isStaff && (
              <AdminDashboard
                users={allUsers}
                profiles={allProfiles}
                invoices={allInvoices}
                companies={allCompanies}
              />
            )}

            {activeTab === 'admin-invoices' && isStaff && (
              <AdminInvoicesPanel
                invoices={allInvoices}
                profiles={allProfiles}
                companies={allCompanies}
                reviewer={userAccount}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}

            {activeTab === 'admin-companies' && isAdmin && (
              <AdminCompaniesPanel
                companies={allCompanies}
                profiles={allProfiles}
                invoices={allInvoices}
                adminUser={userAccount}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}

            {activeTab === 'admin-users' && isAdmin && (
              <AdminUsersPanel
                users={allUsers}
                profiles={allProfiles}
                companies={allCompanies}
                adminUser={userAccount}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}

            {activeTab === 'admin-reports' && isAdmin && (
              <AdminReportsPanel
                profiles={allProfiles}
                invoices={allInvoices}
                companies={allCompanies}
                reportsHistory={reportsHistory}
                adminUser={userAccount}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}

            {activeTab === 'admin-settings' && isAdmin && (
              <AdminAuditSettingsPanel
                auditLogs={auditLogs}
                settings={systemSettings}
                adminUser={userAccount}
                onRefresh={() => void loadWorkspaceData()}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

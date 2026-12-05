import React, { useState } from 'react';
import { Bell, Database, Save, ShieldCheck } from 'lucide-react';
import {
  createNotification,
  syncParaguayGeographyToFirestore,
  updateSystemSettings,
} from '../../services/firestoreService';
import { AuditLog, SystemSettings, UserAccount } from '../../types/domain';
import { formatDateTimePY } from '../../utils/formatters';

interface Props {
  auditLogs: AuditLog[];
  settings: SystemSettings | null;
  adminUser: UserAccount;
  onRefresh: () => void;
}

export function AdminAuditSettingsPanel({
  auditLogs,
  settings,
  adminUser,
  onRefresh,
}: Props) {
  const [systemName, setSystemName] = useState(
    settings?.systemName || 'Registro de Trabajadores/Tercerizados Ex Grupo Vázquez'
  );
  const [supportEmail, setSupportEmail] = useState(
    settings?.supportEmail || 'afectadosgrupovazquez@gmail.com'
  );
  const [maxAttachmentMb, setMaxAttachmentMb] = useState(
    settings?.maxAttachmentSizeMb || 5
  );
  const [retentionDays, setRetentionDays] = useState(
    settings?.retentionPolicyDays || 1825
  );
  const [institutionalNotice, setInstitutionalNotice] = useState(
    settings?.institutionalNotice || ''
  );
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingGeo, setSyncingGeo] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await updateSystemSettings(
        {
          systemName,
          supportEmail,
          maxAttachmentSizeMb: Number(maxAttachmentMb),
          retentionPolicyDays: Number(retentionDays),
          institutionalNotice,
        },
        adminUser
      );
      setFeedback('Parámetros generales guardados en Firestore.');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    await createNotification({
      targetUid: 'ALL',
      title: broadcastTitle.trim(),
      message: broadcastMsg.trim(),
      type: 'info',
      createdByUid: adminUser.uid,
    });
    setBroadcastTitle('');
    setBroadcastMsg('');
    setFeedback('Notificación institucional enviada a todos los usuarios.');
  };

  const handleSyncGeo = async () => {
    setSyncingGeo(true);
    setFeedback(null);
    try {
      const res = await syncParaguayGeographyToFirestore(adminUser);
      setFeedback(
        `Catálogo geográfico ANR sincronizado en Firestore: ${res.departments} departamentos y ${res.districts} distritos.`
      );
      onRefresh();
    } finally {
      setSyncingGeo(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Configuración, Catálogo Geográfico y Auditoría
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Parámetros institucionales, comunicados globales y trazabilidad inmutable de operaciones.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Parámetros del Sistema
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nombre del sistema
            </label>
            <input
              type="text"
              value={systemName}
              onChange={(e) => setSystemName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Correo de soporte institucional
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Límite adjunto (MB)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={maxAttachmentMb}
                onChange={(e) => setMaxAttachmentMb(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Retención documental (días)
              </label>
              <input
                type="number"
                min={30}
                max={3650}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Aviso institucional vigente
            </label>
            <textarea
              rows={2}
              value={institutionalNotice}
              onChange={(e) => setInstitutionalNotice(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={syncingGeo}
              onClick={handleSyncGeo}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {syncingGeo ? 'Sincronizando...' : 'Sincronizar Departamentos/Distritos ANR'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando...' : 'Guardar configuración'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleSendBroadcast}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Emitir Notificación Institucional Global
            </h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Título del comunicado
            </label>
            <input
              type="text"
              required
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="Ej. Plazo de verificación documental"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mensaje para todos los registrados
            </label>
            <textarea
              rows={4}
              required
              value={broadcastMsg}
              onChange={(e) => setBroadcastMsg(e.target.value)}
              placeholder="Redacte la actualización institucional..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Publicar notificación
            </button>
          </div>
        </form>
      </div>

      {/* Registros de auditoría */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Registro Inmutable de Auditoría (últimos 200 eventos)
          </h2>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Fecha / Hora (PYT)</th>
                <th className="py-2.5 px-4">Usuario Actor</th>
                <th className="py-2.5 px-4">Acción</th>
                <th className="py-2.5 px-4">Entidad</th>
                <th className="py-2.5 px-4">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatDateTimePY(log.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800">{log.actorEmail}</td>
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {log.targetCollection}/{log.targetId}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

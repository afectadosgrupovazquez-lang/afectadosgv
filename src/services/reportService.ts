import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Invoice, WorkerProfile } from '../types/domain';
import {
  formatDatePY,
  formatDateTimePY,
  formatPYG,
  generateReportCode,
} from '../utils/formatters';
import { recordReportGeneration } from './firestoreService';

export interface ConsolidatedColumnOption {
  key:
    | 'order'
    | 'fullName'
    | 'ci'
    | 'ruc'
    | 'affectedType'
    | 'employerName'
    | 'location'
    | 'invoiceCount'
    | 'periods'
    | 'declaredAmount'
    | 'verifiedAmount';
  label: string;
}

export const CONSOLIDATED_COLUMNS: ConsolidatedColumnOption[] = [
  { key: 'order', label: 'N° Orden' },
  { key: 'fullName', label: 'Afectado / Razón Social' },
  { key: 'ci', label: 'Cédula' },
  { key: 'ruc', label: 'RUC' },
  { key: 'affectedType', label: 'Tipo' },
  { key: 'employerName', label: 'Empresa / Empleador' },
  { key: 'location', label: 'Departamento / Distrito' },
  { key: 'invoiceCount', label: 'Facturas' },
  { key: 'periods', label: 'Periodos Adeudados' },
  { key: 'declaredAmount', label: 'Monto Declarado (Gs.)' },
  { key: 'verifiedAmount', label: 'Monto Verificado (Gs.)' },
];

export async function exportIndividualPDF(
  profile: WorkerProfile,
  invoices: Invoice[],
  actorEmail: string
): Promise<string> {
  const reportCode = generateReportCode();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const nowStr = formatDateTimePY(new Date());

  const validInvoices = invoices.filter((i) => i.status !== 'Rechazada');
  const totalDeclared = validInvoices.reduce((acc, i) => acc + i.amount, 0);
  const totalVerified = invoices
    .filter((i) => i.status === 'Verificada')
    .reduce((acc, i) => acc + i.amount, 0);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text('REGISTRO DE TRABAJADORES / TERCERIZADOS EX GRUPO VÁZQUEZ', 14, 12);
  doc.setFontSize(9);
  doc.text('INFORME INDIVIDUAL DE FACTURAS PENDIENTES DE COBRO (PYG)', 14, 19);
  doc.text(`Código: ${reportCode}  |  Emisión: ${nowStr} (PYT)`, 14, 24);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text('Datos del Afectado', 14, 36);
  doc.setFontSize(9);
  doc.text(`Nombre y Apellido: ${profile.firstName} ${profile.lastName}`, 14, 42);
  doc.text(`Cédula de Identidad: ${profile.ci}`, 14, 47);
  doc.text(`RUC: ${profile.ruc || 'No declarado'}`, 105, 47);
  doc.text(`Razón Social: ${profile.businessName || 'No declarada'}`, 14, 52);
  doc.text(`Tipo de Afectado: ${profile.affectedType}`, 105, 52);
  doc.text(`Empresa/Empleador: ${profile.employerName}`, 14, 57);
  doc.text(
    `Ubicación: ${profile.departmentName} / ${profile.districtName}`,
    105,
    57
  );
  doc.text(`Teléfono: ${profile.phone}  |  Correo: ${profile.email}`, 14, 62);

  const sorted = [...invoices].sort((a, b) =>
    a.periodStart.localeCompare(b.periodStart)
  );

  autoTable(doc, {
    startY: 68,
    head: [
      [
        'N°',
        'Factura',
        'Empresa',
        'Periodo Desde',
        'Periodo Hasta',
        'Estado',
        'Monto (Gs.)',
      ],
    ],
    body: sorted.map((inv, idx) => [
      String(idx + 1),
      inv.invoiceNumber,
      inv.companyName,
      formatDatePY(inv.periodStart),
      formatDatePY(inv.periodEnd),
      inv.status,
      formatPYG(inv.amount),
    ]),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 6: { halign: 'right' } },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 120) + 8;

  doc.setFontSize(9.5);
  doc.text(`Cantidad total de facturas registradas: ${invoices.length}`, 14, finalY);
  doc.text(
    `Monto total declarado válido (excluye rechazadas): ${formatPYG(totalDeclared)}`,
    14,
    finalY + 6
  );
  doc.text(`Monto total verificado: ${formatPYG(totalVerified)}`, 14, finalY + 12);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Nota institucional: La verificación en plataforma representa una revisión documental y no constituye reconocimiento legal de deuda.',
    14,
    285
  );

  doc.save(`Informe_Individual_${profile.ci}_${reportCode}.pdf`);

  await recordReportGeneration({
    reportCode,
    reportType: 'individual',
    format: 'PDF',
    generatedByUid: profile.uid,
    generatedByEmail: actorEmail,
    filtersSummary: `CI ${profile.ci}`,
    totalInvoices: invoices.length,
    totalAmount: totalDeclared,
  });

  return reportCode;
}

export async function exportIndividualExcel(
  profile: WorkerProfile,
  invoices: Invoice[],
  actorEmail: string
): Promise<string> {
  const reportCode = generateReportCode();
  const validInvoices = invoices.filter((i) => i.status !== 'Rechazada');
  const totalDeclared = validInvoices.reduce((acc, i) => acc + i.amount, 0);
  const totalVerified = invoices
    .filter((i) => i.status === 'Verificada')
    .reduce((acc, i) => acc + i.amount, 0);

  const summaryRows = [
    ['REGISTRO DE TRABAJADORES / TERCERIZADOS EX GRUPO VÁZQUEZ'],
    ['INFORME INDIVIDUAL DE FACTURAS PENDIENTES'],
    ['Código de Informe', reportCode, 'Fecha de Emisión', formatDateTimePY(new Date())],
    ['Titular', `${profile.firstName} ${profile.lastName}`, 'Cédula', profile.ci],
    ['RUC', profile.ruc || '-', 'Razón Social', profile.businessName || '-'],
    ['Departamento', profile.departmentName, 'Distrito', profile.districtName],
    ['Teléfono', profile.phone, 'Empresa Principal', profile.employerName],
    ['Total Facturas', invoices.length, 'Total Declarado Válido (PYG)', totalDeclared],
    ['Total Verificado (PYG)', totalVerified],
    [],
    [
      'N° Orden',
      'N° Factura',
      'Empresa',
      'Concepto',
      'Periodo Desde',
      'Periodo Hasta',
      'Fecha Emisión',
      'Estado',
      'Monto (Gs.)',
      'Observación / Motivo',
    ],
    ...invoices.map((inv, idx) => [
      idx + 1,
      inv.invoiceNumber,
      inv.companyName,
      inv.concept || '',
      formatDatePY(inv.periodStart),
      formatDatePY(inv.periodEnd),
      inv.issueDate ? formatDatePY(inv.issueDate) : '',
      inv.status,
      inv.amount,
      inv.statusReason || inv.observations || '',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(summaryRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Informe Individual');
  XLSX.writeFile(wb, `Informe_Individual_${profile.ci}_${reportCode}.xlsx`);

  await recordReportGeneration({
    reportCode,
    reportType: 'individual',
    format: 'EXCEL',
    generatedByUid: profile.uid,
    generatedByEmail: actorEmail,
    filtersSummary: `CI ${profile.ci}`,
    totalInvoices: invoices.length,
    totalAmount: totalDeclared,
  });

  return reportCode;
}

export interface ConsolidatedRow {
  order: number;
  fullName: string;
  ci: string;
  ruc: string;
  affectedType: string;
  employerName: string;
  location: string;
  invoiceCount: number;
  periods: string;
  declaredAmount: number;
  verifiedAmount: number;
}

export function buildConsolidatedRows(
  profiles: WorkerProfile[],
  invoices: Invoice[]
): ConsolidatedRow[] {
  const byUid = new Map<string, Invoice[]>();
  for (const inv of invoices) {
    const arr = byUid.get(inv.uid) || [];
    arr.push(inv);
    byUid.set(inv.uid, arr);
  }

  return profiles
    .map((p) => {
      const userInvoices = byUid.get(p.uid) || [];
      const valid = userInvoices.filter((i) => i.status !== 'Rechazada');
      const declaredAmount = valid.reduce((sum, i) => sum + i.amount, 0);
      const verifiedAmount = userInvoices
        .filter((i) => i.status === 'Verificada')
        .reduce((sum, i) => sum + i.amount, 0);
      const sortedDates = valid
        .map((i) => i.periodStart)
        .concat(valid.map((i) => i.periodEnd))
        .sort();
      const periods =
        sortedDates.length >= 2
          ? `${formatDatePY(sortedDates[0])} al ${formatDatePY(sortedDates[sortedDates.length - 1])}`
          : 'Sin facturas activas';

      return {
        order: 0,
        fullName: `${p.firstName} ${p.lastName}${p.businessName ? ` (${p.businessName})` : ''}`,
        ci: p.ci,
        ruc: p.ruc || '-',
        affectedType: p.affectedType,
        employerName: p.employerName,
        location: `${p.departmentName} / ${p.districtName}`,
        invoiceCount: userInvoices.length,
        periods,
        declaredAmount,
        verifiedAmount,
      };
    })
    .filter((r) => r.invoiceCount > 0 || profiles.length > 0)
    .sort((a, b) => b.declaredAmount - a.declaredAmount)
    .map((row, idx) => ({ ...row, order: idx + 1 }));
}

export async function exportConsolidatedReport(params: {
  format: 'PDF' | 'EXCEL';
  rows: ConsolidatedRow[];
  selectedColumns: ConsolidatedColumnOption['key'][];
  filtersSummary: string;
  actorUid: string;
  actorEmail: string;
  reportType: 'consolidado' | 'especifico';
}): Promise<string> {
  const reportCode = generateReportCode();
  const cols = CONSOLIDATED_COLUMNS.filter((c) =>
    params.selectedColumns.includes(c.key)
  );
  const totalInvoices = params.rows.reduce((s, r) => s + r.invoiceCount, 0);
  const totalDeclared = params.rows.reduce((s, r) => s + r.declaredAmount, 0);
  const totalVerified = params.rows.reduce((s, r) => s + r.verifiedAmount, 0);

  if (params.format === 'PDF') {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 297, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text('REGISTRO DE TRABAJADORES / TERCERIZADOS EX GRUPO VÁZQUEZ', 14, 11);
    doc.setFontSize(9);
    doc.text(
      `REPORTE ${params.reportType.toUpperCase()}  |  Código: ${reportCode}  |  Emisión: ${formatDateTimePY(new Date())} (PYT)`,
      14,
      18
    );
    doc.text(`Filtros: ${params.filtersSummary}`, 14, 23);

    autoTable(doc, {
      startY: 31,
      head: [cols.map((c) => c.label)],
      body: params.rows.map((r) =>
        cols.map((c) => {
          const val = r[c.key];
          if (c.key === 'declaredAmount' || c.key === 'verifiedAmount') {
            return formatPYG(Number(val));
          }
          return String(val);
        })
      ),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    });

    const finalY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? 150) + 8;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text(
      `Afectados incluidos: ${params.rows.length}  |  Total facturas: ${totalInvoices}  |  Total Declarado Válido: ${formatPYG(totalDeclared)}  |  Total Verificado: ${formatPYG(totalVerified)}`,
      14,
      finalY
    );

    doc.save(`Reporte_Consolidado_${reportCode}.pdf`);
  } else {
    const sheetRows = [
      ['REGISTRO DE TRABAJADORES / TERCERIZADOS EX GRUPO VÁZQUEZ'],
      ['Código de Informe', reportCode, 'Emisión', formatDateTimePY(new Date())],
      ['Filtros Aplicados', params.filtersSummary],
      ['Afectados', params.rows.length, 'Total Facturas', totalInvoices],
      ['Total Declarado (PYG)', totalDeclared, 'Total Verificado (PYG)', totalVerified],
      [],
      cols.map((c) => c.label),
      ...params.rows.map((r) => cols.map((c) => r[c.key])),
    ];
    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Consolidado');
    XLSX.writeFile(wb, `Reporte_Consolidado_${reportCode}.xlsx`);
  }

  await recordReportGeneration({
    reportCode,
    reportType: params.reportType,
    format: params.format,
    generatedByUid: params.actorUid,
    generatedByEmail: params.actorEmail,
    filtersSummary: params.filtersSummary,
    totalInvoices,
    totalAmount: totalDeclared,
  });

  return reportCode;
}

export function exportUserManualPDF(): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  let y = 0;

  const drawHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 34, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13.5);
      doc.setFont('helvetica', 'bold');
      doc.text('MANUAL PASO A PASO DEL USUARIO', marginX, 13);
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'normal');
      doc.text(
        'Registro y Acceso al Portal de ex Empleados/Tercerizados del Grupo Vázquez (Monchis y MUV)',
        marginX,
        20
      );
      doc.setFontSize(8);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Plataforma de uso exclusivo y gratuito  |  República del Paraguay  |  Emisión: ${formatDateTimePY(new Date())}`,
        marginX,
        27
      );
      y = 43;
    } else {
      doc.setFillColor(248, 250, 252);
      doc.rect(0, 0, pageWidth, 14, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text(
        'Manual de Uso · Portal Ex Empleados y Tercerizados Ex Grupo Vázquez (Monchis y MUV)',
        marginX,
        9
      );
      y = 22;
    }
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 18) {
      doc.addPage();
      drawHeader(false);
    }
  };

  const addSectionTitle = (num: string, title: string) => {
    ensureSpace(14);
    doc.setFillColor(239, 246, 255);
    doc.roundedRect(marginX, y, contentWidth, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 64, 175);
    doc.text(`${num}. ${title}`, marginX + 3, y + 5.8);
    y += 12;
  };

  const addParagraph = (text: string, boldPrefix?: string) => {
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    const fullText = boldPrefix ? `${boldPrefix} ${text}` : text;
    const lines = doc.splitTextToSize(fullText, contentWidth) as string[];
    ensureSpace(lines.length * 4.5 + 2);
    if (boldPrefix) {
      doc.setFont('helvetica', 'bold');
      const prefixWidth = doc.getTextWidth(`${boldPrefix} `);
      const firstLine = lines[0] || '';
      if (firstLine.startsWith(boldPrefix)) {
        doc.text(boldPrefix, marginX, y);
        doc.setFont('helvetica', 'normal');
        doc.text(firstLine.slice(boldPrefix.length).trimStart(), marginX + prefixWidth, y);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.text(firstLine, marginX, y);
      }
      for (let i = 1; i < lines.length; i++) {
        y += 4.5;
        doc.text(lines[i], marginX, y);
      }
    } else {
      doc.setFont('helvetica', 'normal');
      for (let i = 0; i < lines.length; i++) {
        if (i > 0) y += 4.5;
        doc.text(lines[i], marginX, y);
      }
    }
    y += 6.2;
  };

  const addBullet = (title: string, description: string) => {
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(`• ${title}: ${description}`, contentWidth - 3) as string[];
    ensureSpace(lines.length * 4.5 + 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    for (let i = 0; i < lines.length; i++) {
      doc.text(lines[i], marginX + 2, y);
      y += 4.4;
    }
    y += 1.2;
  };

  drawHeader(true);

  addParagraph(
    'Esta guía explica de manera sencilla cómo acceder al portal, completar su ficha de datos personales y cargar los datos de sus facturas pendientes de cobro del ex Grupo Vázquez (Monchis, MUV y empresas vinculadas). El uso del sistema es 100% gratuito y confidencial.',
    'Propósito del portal:'
  );

  // Sección 1
  addSectionTitle('1', 'Cómo ingresar al portal paso a paso');
  addParagraph(
    'El portal permite ingreso directo e inmediato sin necesidad de validar su correo electrónico antes de entrar.'
  );
  addBullet(
    'Paso 1 — Abrir la pantalla de Acceso al Portal',
    'Al ingresar al sitio web verá directamente el recuadro de acceso con tres pestañas: "Iniciar sesión", "Registrarme" y "Recuperar clave".'
  );
  addBullet(
    'Paso 2A — Ingresar con Google (opción más rápida)',
    'Haga clic en el botón oscuro "Ingresar con cuenta de Google", elija su correo de Gmail y confirme el acceso. Entrará directamente sin crear otra contraseña.'
  );
  addBullet(
    'Paso 2B — Registrarse con correo y contraseña',
    'Si prefiere usar otro correo, seleccione "Registrarme", complete su Nombre y apellido, correo electrónico y una contraseña segura (mínimo 8 caracteres, 1 mayúscula, 1 minúscula, 1 número y 1 símbolo como !@#), repita la clave y presione "Crear cuenta e ingresar".'
  );
  addBullet(
    'Paso 2C — Ingresar si ya tiene cuenta',
    'En la pestaña "Iniciar sesión", ingrese su correo y contraseña registrados y pulse "Ingresar al portal". Si olvidó su clave, use "Recuperar clave" para recibir un enlace por correo.'
  );

  // Sección 2
  addSectionTitle('2', 'Cómo completar sus datos personales (Ficha Obligatoria)');
  addParagraph(
    'Al ingresar por primera vez, se abrirá la pantalla "Completar Ficha Obligatoria de Registro". La carga de facturas se habilita únicamente después de guardar esta ficha.'
  );

  ensureSpace(62);
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Campo del formulario', 'Obligatorio', 'Cómo completarlo correctamente']],
    body: [
      ['Nombres y Apellidos', 'Sí', 'Escriba sus nombres y apellidos completos tal como figuran en su documento.'],
      ['Cédula de identidad', 'Sí', 'Solo números entre 5 y 12 dígitos, sin puntos (ej. 4521890). Se valida para evitar duplicados.'],
      ['Teléfono celular', 'Sí', 'Número celular de Paraguay válido (ej. 0981123456 o +595981123456).'],
      ['Departamento y Distrito', 'Sí', 'Seleccione primero el departamento (00 Asunción a 17 Alto Paraguay) y luego su distrito/ciudad.'],
      ['Tipo de afectado', 'Sí', 'Indique si es Trabajador, Tercerizado, Prestador de servicios, Empresa u Otro.'],
      ['Empresa / Empleador', 'Sí', 'Seleccione MONCHIS, MUV u otra empresa habilitada en la lista desplegable.'],
      ['RUC y Razón social', 'Condicional', 'Obligatorio para Empresa o Prestador de servicios (RUC con dígito verificador, ej. 80012345-6).'],
      ['Política de Privacidad', 'Sí', 'Marque la casilla de aceptación y luego presione "Guardar datos personales".'],
    ],
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' }, 1: { cellWidth: 22, halign: 'center' } },
  });

  y =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? y + 55) + 7;

  addParagraph(
    'Al guardar la ficha, el sistema confirmará en pantalla que todos sus datos fueron cargados satisfactoriamente y le enviará un comprobante al correo de su cuenta.'
  );

  // Sección 3
  addSectionTitle('3', 'Cómo cargar sus facturas pendientes');
  addParagraph(
    'No debe subir fotos ni archivos PDF de sus facturas. Únicamente complete los datos de cada comprobante pendiente en Guaraníes (PYG).'
  );
  addBullet(
    'Paso 1 — Ir a Cargar factura',
    'Desde "Mi Panel" presione el botón azul "Cargar nueva factura" o elija "Cargar factura" en el menú lateral.'
  );
  addBullet(
    'Paso 2 — Número de factura y monto',
    'Ingrese el número de factura completo (ej. 001-001-0001234) y el monto total en Guaraníes enteros, sin puntos ni decimales (ej. 4500000).'
  );
  addBullet(
    'Paso 3 — Periodo adeudado',
    'Complete "Periodo desde" y "Periodo hasta" (formato DD/MM/AAAA). La fecha final debe ser igual o posterior a la inicial.'
  );
  addBullet(
    'Paso 4 — Empresa y detalles opcionales',
    'Verifique la Empresa del grupo (por defecto aparece su empleador principal) y agregue opcionalmente fecha de emisión, timbrado, concepto del servicio y observaciones.'
  );
  addBullet(
    'Paso 5 — Guardar',
    'Presione "Guardar datos de factura". El comprobante quedará registrado en estado "Pendiente de revisión" y recibirá un correo de confirmación.'
  );

  // Sección 4
  addSectionTitle('4', 'Seguimiento, edición y descarga de su informe');
  addBullet(
    'Consultar y corregir facturas',
    'En "Mis facturas" puede filtrar por estado o fechas. Mientras una factura esté "Pendiente de revisión" u "Observada", podrá editarla con el ícono de lápiz.'
  );
  addBullet(
    'Descargar informe propio',
    'En "Mi Panel" dispone de botones para descargar su resumen individual en PDF o Excel con código único.'
  );
  addBullet(
    'Consultas y soporte',
    'Ante cualquier inconveniente escriba a afectadosgrupovazquez@gmail.com. La información registrada es confidencial y no se publica en internet.'
  );

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Portal Ex Grupo Vázquez (Monchis y MUV) · Uso exclusivo y gratuito · afectadosgrupovazquez@gmail.com',
      marginX,
      pageHeight - 8
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX - 18, pageHeight - 8);
  }

  doc.save('Manual_Paso_a_Paso_Portal_Ex_Grupo_Vazquez.pdf');
}


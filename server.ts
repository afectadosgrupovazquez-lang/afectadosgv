import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  apiKey: string;
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  if (!idToken || !firebaseConfig.apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: { localId?: string; email?: string }[];
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/send-confirmation-email', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser) {
      res.status(401).json({
        ok: false,
        error: 'Sesión no autorizada para enviar confirmación por correo.',
      });
      return;
    }

    const body = (req.body || {}) as {
      fullName?: string;
      ci?: string;
      employerName?: string;
      departmentName?: string;
      districtName?: string;
      eventType?: 'profile' | 'invoice';
      invoiceNumber?: string;
      amountFormatted?: string;
    };

    const fullName = escapeHtml(String(body.fullName || 'Ex colaborador').slice(0, 140));
    const ci = escapeHtml(String(body.ci || '').slice(0, 20));
    const employerName = escapeHtml(String(body.employerName || '').slice(0, 140));
    const location = escapeHtml(
      [body.departmentName, body.districtName].filter(Boolean).join(' / ').slice(0, 160)
    );
    const eventType = body.eventType === 'invoice' ? 'invoice' : 'profile';
    const invoiceNumber = escapeHtml(String(body.invoiceNumber || '').slice(0, 40));
    const amountFormatted = escapeHtml(String(body.amountFormatted || '').slice(0, 40));

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpFrom =
      process.env.SMTP_FROM?.trim() ||
      (smtpUser ? `Registro Ex Grupo Vázquez <${smtpUser}>` : 'afectadosgrupovazquez@gmail.com');

    if (!smtpUser || !smtpPass) {
      res.json({
        ok: true,
        sent: false,
        configured: false,
        recipient: verifiedUser.email,
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const subject =
        eventType === 'invoice'
          ? `Confirmación de carga de factura N° ${invoiceNumber} - Ex Grupo Vázquez`
          : 'Confirmación de registro - Todos sus datos fueron cargados satisfactoriamente';

      const detailLines =
        eventType === 'invoice'
          ? `<p><strong>Factura registrada:</strong> ${invoiceNumber}</p>
             <p><strong>Monto declarado:</strong> ${amountFormatted}</p>
             <p><strong>Empresa:</strong> ${employerName}</p>`
          : `<p><strong>Titular:</strong> ${fullName}</p>
             <p><strong>Cédula de Identidad:</strong> ${ci}</p>
             <p><strong>Empresa / Empleador:</strong> ${employerName}</p>
             <p><strong>Ubicación:</strong> ${location}</p>`;

      const html = `
        <div style="font-family: Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
          <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
            <h2 style="margin: 0; font-size: 18px;">Registro de Ex Empleados y Tercerizados Ex Grupo Vázquez</h2>
            <p style="margin: 6px 0 0; font-size: 12px; color: #cbd5e1;">Plataforma de uso exclusivo y gratuito para ex empleados del ex Grupo Vázquez</p>
          </div>
          <div style="padding: 24px;">
            <p style="font-size: 15px; font-weight: 600; color: #15803d;">
              Todos sus datos fueron cargados satisfactoriamente.
            </p>
            <p style="font-size: 14px; color: #334155; line-height: 1.5;">
              Estimado/a ${fullName}, confirmamos la recepción correcta de su registro en la plataforma institucional. Sus datos permanecen resguardados bajo confidencialidad.
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; font-size: 13px; color: #1e293b; margin: 16px 0;">
              ${detailLines}
            </div>
            <p style="font-size: 12px; color: #64748b;">
              Este es un comprobante automático generado por el sistema. Ante consultas, escriba a afectadosgrupovazquez@gmail.com.
            </p>
          </div>
        </div>
      `;

      const text = `Registro Ex Grupo Vázquez (Uso exclusivo y gratuito para ex empleados)\n\nTodos sus datos fueron cargados satisfactoriamente.\nTitular: ${fullName}\nCI: ${ci}\nEmpresa: ${employerName}\n`;

      await transporter.sendMail({
        from: smtpFrom,
        to: verifiedUser.email,
        subject,
        text,
        html,
      });

      res.json({
        ok: true,
        sent: true,
        configured: true,
        recipient: verifiedUser.email,
      });
    } catch (err) {
      console.error('Error enviando correo SMTP:', err);
      res.status(500).json({
        ok: false,
        sent: false,
        error: 'No se pudo enviar el correo de confirmación en este momento.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        forwardConsole: false,
      },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-websocket',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return {
                code: code.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* WebSocket HMR disabled in preview runtime */'
                ),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Servidor ejecutándose en http://0.0.0.0:${port}`);
  });
}

void startServer();

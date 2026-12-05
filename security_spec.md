# Especificación de Seguridad y Pruebas Adversariales (Phase 0)

## 1. Invariantes de Datos
1. **Propiedad estricta de perfil y facturas**: Un usuario autenticado solo puede leer, crear o modificar su propio `profiles/{uid}` e `invoices/{invoiceId}` donde `uid == request.auth.uid`.
2. **Prevención de escalamiento de privilegios**: Ningún usuario puede escribir `role: 'admin'`, `'superadmin'` o `'verifier'` en `users/{uid}` ni desbloquear su propia cuenta (`status: 'blocked'` -> `'active'`).
3. **Unicidad de Cédula de Identidad**: `identity_registry/{ci}` solo puede crearse una vez para una CI no registrada y debe apuntar a `request.auth.uid`, bloqueando listados públicos (`allow list: if false`).
4. **Catálogo dinámico de empresas**: Solo administradores autorizados (`admin`, `superadmin`) pueden crear, editar, activar o inactivar documentos en `companies`. Los usuarios autenticados verificados solo pueden consultar empresas con `status == 'active'`.
5. **Integridad referencial de facturas**: No se permite crear una factura sin un perfil previo en `profiles/{uid}` y sin una empresa existente y activa en `companies/{companyId}`.
6. **Inmutabilidad de facturas verificadas**: Un usuario no puede editar ni eliminar una factura en estado `'Verificada'` o `'Rechazada'` salvo habilitación administrativa explícita (`modificationAuthorized == true`).
7. **Inmutabilidad de auditoría**: Los documentos en `audit_logs` nunca pueden actualizarse ni eliminarse (`allow update, delete: if false`).
8. **Aislamiento PII**: Ningún usuario no administrativo puede listar `users`, `profiles`, `audit_logs` ni leer documentos de otros UIDs.
9. **Integridad temporal y numérica**: Los montos deben ser enteros mayores a 0 (`amount is int && amount > 0`), y las marcas de tiempo `createdAt` / `updatedAt` se validan contra `request.time`.

## 2. "Dirty Dozen" — Payloads de Ataque
1. **Shadow Update en usuario**: `UPDATE /users/{uid}` con `{ role: 'superadmin', lastLoginAt: request.time }` por un usuario normal -> **DENIED**.
2. **Auto-desbloqueo**: `UPDATE /users/{uid}` cambiando `status: 'blocked'` a `'active'` -> **DENIED**.
3. **Acceso a factura ajena**: `GET /invoices/inv_other` o `LIST /invoices` sin filtro `where('uid', '==', uid)` -> **DENIED**.
4. **Suplantación de creador de factura**: `CREATE /invoices/inv_spoof` con `uid: 'victim_uid'` -> **DENIED**.
5. **Auto-verificación de factura**: `CREATE /invoices/inv_1` con `status: 'Verificada'` o `UPDATE` cambiando `status` a `'Verificada'` por el dueño -> **DENIED**.
6. **Edición de factura verificada sin autorización**: `UPDATE /invoices/inv_verified` con `amount: 99999999` cuando `modificationAuthorized == false` -> **DENIED**.
7. **Eliminación de factura verificada**: `DELETE /invoices/inv_verified` por el dueño -> **DENIED**.
8. **Empresa inactiva o inexistente**: `CREATE /invoices/inv_1` con `companyId: 'inactive_company'` -> **DENIED**.
9. **Creación de empresa por usuario común**: `CREATE /companies/fake_co` por usuario con rol `'user'` -> **DENIED**.
10. **Lectura de empresa inactiva por usuario común**: `GET /companies/inactive_co` por usuario con rol `'user'` -> **DENIED**.
11. **Enumeración de cédulas**: `LIST /identity_registry` por cualquier usuario no admin -> **DENIED**.
12. **Manipulación de auditoría o spoof de email no verificado**: `UPDATE /audit_logs/log_1` o acceso con `email_verified == false` -> **DENIED**.

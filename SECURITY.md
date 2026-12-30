# Seguridad de Recurivo

## Reportar vulnerabilidades

No publiques credenciales, información de usuarios ni detalles explotables en Issues públicos. Comunícate con Sara Camacho mediante su [perfil profesional](https://www.linkedin.com/in/sara-camacho-albarracin-b267b915a/) para coordinar un reporte privado. Si los reportes privados de seguridad están habilitados, utiliza la pestaña Security de GitHub.

## Gestión de secretos

- Guarda los secretos exclusivamente en variables privadas del backend en Railway. El identificador OAuth público y la URL de API son configuración del frontend, no credenciales.
- Usa una clave de Brevo restringida a correo transaccional; no incorpores claves de SMTP, Neon, Google o JWT en archivos, commits, documentación o logs.
- No guardes recibos, capturas reales de usuarios, documentos con credenciales o dumps de producción en el repositorio.
- Revisa cambios con `node scripts/check-secrets.mjs --history` y GitHub Actions. Este análisis por patrones es complementario; no detecta todos los secretos, datos personales ni binarios comprimidos.
- Si se filtra una credencial, revócala o rótala inmediatamente en el proveedor, reemplázala en Railway y verifica su nuevo funcionamiento. Borrar un archivo de la rama principal no elimina sus versiones históricas; la limpieza de historial requiere coordinación y no borra copias de terceros.

Recurivo está en beta. El repositorio es público; los datos de las cuentas pertenecen a la base de datos privada, no a GitHub.

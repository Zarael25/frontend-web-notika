# Notika · Administrador web

Inicia la API y abre http://127.0.0.1:3000. Usa tu cuenta web. Next.js consulta el rol en la API y protege cada sección. El navegador guarda la sesión en la cookie HttpOnly `notika_panel`. El servidor la presenta a la API como `notika_web`. Cerrar sesión revoca el acceso en la API.

Las variables de servidor `NOTIKA_API_URL` y `NOTIKA_WEB_ORIGIN` tienen valores locales predeterminados `http://127.0.0.1:4000/api/v1` y `http://127.0.0.1:3000`. En producción usa HTTPS. Las clases, los datos académicos y el editor de permisos siguen siendo simulaciones. Usa datos ficticios.

La [galería de identidad visual](http://127.0.0.1:3000/diseno) permanece en `/diseno`. El proyecto se ejecuta independientemente de la aplicación móvil.

Los componentes están en `src/shared/ui/`. Usa las variables de `src/app/globals.css` para que las nuevas pantallas respeten los temas claro y oscuro. El selector recuerda la preferencia en la cookie `notika-theme`. Al abrir la web por primera vez se usa la apariencia del sistema.

## Desarrollo local

Con Node.js 24 y pnpm 10.26.0, abre la terminal en esta carpeta. En una copia nueva, instala las dependencias antes de iniciar el servidor.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Abre [Notika](http://127.0.0.1:3000). Si el puerto está ocupado, usa la dirección indicada por Next.js. Detén el servidor con Ctrl + C.

## Comprobaciones

| Comando | Función |
| --- | --- |
| `pnpm typecheck` | Genera los tipos de rutas y comprueba TypeScript |
| `pnpm lint` | Ejecuta ESLint sin admitir advertencias |
| `pnpm build` | Compila la aplicación para producción |
| `pnpm start` | Sirve la compilación localmente |

Las rutas están en `src/app/`. El alias `@/` apunta a `src/`. El logotipo y el icono son copias locales de los recursos de marca. Las fuentes se sirven desde el proyecto.

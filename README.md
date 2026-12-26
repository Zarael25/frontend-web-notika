# Notika · Administrador web

Selecciona Administrador o Luzmin en la ruta principal y pulsa Ingresar. La demo abre `/dashboard`. El perfil de prueba y los filtros de consulta se mantienen al recargar la pestaña y se eliminan al cerrar sesión. La preferencia del menú plegado se guarda en el navegador.

Las rutas y los perfiles visibles se definen en `src/modules/navigation/routes.ts`. El menú y las vistas consultan la misma lista. El perfil simulado en `sessionStorage` solo controla la interfaz. Usa exclusivamente datos ficticios. La API deberá autenticar al usuario y verificar cada operación por rol, clase y matrícula.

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

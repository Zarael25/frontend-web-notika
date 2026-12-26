# Notika · Administrador web

M02.01 incluye la pantalla de arranque y los recursos de marca. El acceso por rol y la conexión a la API están pendientes. El proyecto se ejecuta independientemente de la aplicación móvil.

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

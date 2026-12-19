---
description: Reglas de flujo de trabajo para el repositorio Mates Río
---

# Reglas del proyecto Mates Río

## Git: Commit y Push automáticos

- Después de completar y verificar cualquier cambio en el repositorio, hacer automáticamente `git add` de los archivos modificados/creados, `git commit` con un mensaje descriptivo y `git push` a la rama remota correspondiente sin esperar confirmación adicional.
- Nunca incluir secretos (`.env`, credenciales o claves privadas) ni archivos temporales de prueba en los commits.

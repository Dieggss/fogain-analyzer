# Analizador de Expedientes FOGAIN / CORFO

Herramienta web para revisar solicitudes de pago de cobertura del programa **FOGAIN/CORFO**. Permite cargar los documentos del expediente, extraer automáticamente los campos mediante visión por IA, editarlos y verificarlos manualmente, y ejecutar las 30 validaciones cruzadas reglamentarias antes de emitir el informe.

---

## ¿Cómo funciona?

```
1. Ingresar datos del expediente
   (N° expediente · fecha recepción CORFO · nombre del revisor)
          ↓
2. Subir documentos (PDF o imagen) — uno por tipo
          ↓
3. La IA extrae los campos automáticamente por documento
          ↓
4. Revisar y editar campos en la tabla interactiva
   (verificar · corregir · agregar notas · ver documento original)
          ↓
5. El Comparador de Campos detecta discrepancias entre documentos
          ↓
6. Ejecutar validación cruzada V01–V30
          ↓
7. Editar las observaciones sugeridas y exportar el informe PDF
```

---

## Funcionalidades

| Funcionalidad | Descripción |
|---|---|
| **Extracción por IA** | GPT-4.1-mini lee cada documento y extrae los campos según las reglas FOGAIN/CORFO |
| **Tabla editable** | Edición inline con navegación por Tab, nivel de confianza (alto/medio/bajo) y checkbox de verificación |
| **Vista previa** | Botón "Ver doc." que muestra las páginas del documento original junto a los campos extraídos |
| **Comparador de campos** | Tabla paralela con los campos críticos de todos los documentos — resalta discrepancias en amarillo antes de validar |
| **Validaciones V01–V30** | 30 validaciones cruzadas con resultado OK / REVISAR / ERROR y observaciones en español |
| **Validación de RUT** | Verifica automáticamente el dígito verificador de cada campo RUT — borde rojo si es inválido |
| **Guardar / Cargar expediente** | Exporta e importa el expediente completo como `.json` para retomar el trabajo en otra sesión |
| **Exportar informe PDF** | Genera un informe con campos extraídos, resultados de validación, observaciones editadas y firma del revisor |

---

## Documentos soportados

| Documento | Campos clave extraídos |
|---|---|
| Pagaré | N° IFE, N° CORFO, monto, tasa, cuotas, fecha emisión, vencimiento |
| Anexo 1 – Carta Oferta | Condiciones del crédito, datos de la institución financiera |
| Anexo 2 – Declaración Jurada | Declaraciones del beneficiario, RUT, firmas |
| Anexo 5 – Solicitud de Pago | Montos solicitados, mora, cobertura FOGAIN |
| Cartola / Plan de Pago | Saldo insoluto, cuotas pagadas, cuotas en mora |
| Demanda Judicial | Fecha presentación, monto demandado, tribunal |
| Liquidación del Crédito | Saldo capital, intereses, gastos |
| Carta Conductora | Fecha, institución financiera, referencia |

**Formatos aceptados:** PDF, PNG, JPEG, TIFF — máximo 10 MB por archivo.

---

## Stack técnico

| Capa | Tecnología |
|---|---|
| Backend | Python 3.10+ · FastAPI · Uvicorn |
| IA | OpenAI GPT-4.1-mini (visión) |
| Conversión PDF→imagen | pdf2image + Poppler |
| Frontend | React 18 · Vite · TypeScript |
| Estilos | CSS plano (sin librerías UI externas) |
| Almacenamiento | En memoria (sesiones) + sistema de archivos local |

---

## Requisitos previos

- **Python 3.10 o superior**
- **Node.js 18 o superior**
- **Poppler** (para soporte de PDFs)
  - Windows: descargar desde [poppler-windows](https://github.com/oschwartz10612/poppler-windows/releases) y agregar la carpeta `bin/` al PATH del sistema
  - macOS: `brew install poppler`
  - Linux: `sudo apt install poppler-utils`
- **API Key de OpenAI** con acceso a modelos de visión (`gpt-4.1-mini` o superior)

---

## Instalación y puesta en marcha

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/fogain-analyzer.git
cd fogain-analyzer
```

### 2. Variables de entorno

Crea el archivo `.env` en la **raíz del proyecto**:

```env
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-4.1-mini
MAX_FILE_SIZE_MB=10
ALLOWED_ORIGINS=http://localhost:5173
```

Crea el archivo `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

### 3. Backend

```bash
# Crear y activar entorno virtual
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1

# macOS / Linux
source venv/bin/activate

# Instalar dependencias
pip install -r backend/requirements.txt

# Iniciar servidor (desde la raíz del proyecto)
uvicorn backend.main:app --reload --port 8000
```

- API disponible en: `http://localhost:8000`
- Documentación interactiva: `http://localhost:8000/docs`

### 4. Frontend

En una **segunda terminal**:

```bash
cd frontend
npm install
npm run dev
```

- App disponible en: `http://localhost:5173`

---

## Endpoints de la API

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/documents/session` | Crear nueva sesión |
| GET | `/documents/session/{id}` | Obtener estado de la sesión |
| GET | `/documents/session/{id}/export` | Exportar sesión como JSON |
| POST | `/documents/session/import` | Importar sesión desde JSON |
| POST | `/documents/upload` | Subir documento + extracción IA |
| PUT | `/documents/fields` | Guardar campos editados |
| DELETE | `/documents/{id}` | Eliminar documento |
| GET | `/documents/{id}/preview` | Obtener imágenes del documento |
| POST | `/validations/run` | Ejecutar validaciones cruzadas V01–V30 |

---

## Estructura del proyecto

```
fogain-analyzer/
├── backend/
│   ├── main.py                        # Punto de entrada FastAPI
│   ├── models/schemas.py              # Modelos Pydantic
│   ├── routers/
│   │   ├── documents.py               # Sesiones, carga, preview, export/import
│   │   └── validations.py             # Validación cruzada
│   ├── services/
│   │   ├── openai_service.py          # Prompts expertos FOGAIN + llamadas OpenAI
│   │   └── file_service.py            # Guardado de archivos y PDF→PNG
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.tsx                    # Componente raíz y lógica principal
│       ├── components/
│       │   ├── ExpedienteMetadata.tsx # Panel de datos del expediente + guardar/cargar
│       │   ├── DocumentUploader.tsx   # Selector y carga de archivos
│       │   ├── EditableFieldsPanel.tsx # Tabla editable + vista previa
│       │   ├── FieldsComparator.tsx   # Comparador de campos en paralelo
│       │   ├── ValidationResults.tsx  # Resultados V01–V30 + observaciones
│       │   ├── SummaryCards.tsx       # Tarjetas de resumen
│       │   └── Icons.tsx              # Íconos SVG
│       ├── services/api.ts            # Cliente HTTP
│       ├── types/index.ts             # Tipos TypeScript
│       ├── utils/rut.ts               # Validación de RUT chileno
│       └── styles.css                 # Estilos globales
├── .env                               # ⚠ No subir a git
└── README.md
```

---

## Notas importantes

- **La API Key nunca debe subirse a GitHub.** Agrega `.env` a tu `.gitignore`.
- **Sesiones en memoria:** si el backend se reinicia, los datos se pierden. Usa **"Guardar expediente"** para persistir el trabajo como JSON.
- **Vista previa post-importación:** al cargar un expediente `.json` guardado, los campos se restauran pero la vista previa del documento original no estará disponible (el archivo ya no está en disco).
- **Mínimo 2 documentos** procesados para ejecutar la validación cruzada.
- La **fecha de recepción CORFO** es requerida para calcular correctamente la validación **V16** (plazo de 425 días desde la mora).

---

## Licencia

Uso interno. Este software fue desarrollado para apoyar el proceso de revisión de expedientes FOGAIN/CORFO y no debe distribuirse sin autorización.

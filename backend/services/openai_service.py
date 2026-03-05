import json
import os
from openai import AsyncOpenAI
from ..models.schemas import ExtractionResult, ValidationResponse

client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o")

# ─── EXTRACTION PROMPT ────────────────────────────────────────────────────────

EXTRACTION_SYSTEM_PROMPT = """Eres un revisor experto del programa FOGAIN/CORFO de garantías de crédito del Gobierno de Chile.
Se te entregará la imagen de un documento perteneciente a un expediente de solicitud de pago de cobertura.
Extrae TODOS los campos visibles y legibles del documento según las reglas detalladas abajo.
Nunca inventes datos. Si un campo no es legible o no aparece, usa null.
El número IFE/IFEL es el dato más crítico: es el conductor que une todos los documentos del expediente.

Responde ÚNICAMENTE con un JSON válido con esta estructura:
{
  "document_type_detected": "string (tipo detectado)",
  "confidence": "high | medium | low",
  "fields": {
    "numero_ife": "valor o null",
    "numero_corfo": "valor o null",
    "nombre_beneficiario": "valor o null",
    "rut_beneficiario": "valor o null",
    "nombre_representante_legal": "valor o null",
    "rut_representante_legal": "valor o null",
    "domicilio": "valor o null",
    "monto_operacion": "valor o null",
    "monto_en_letras": "valor o null",
    "tasa_interes_anual": "valor o null",
    "numero_cuotas": "valor o null",
    "periodicidad": "valor o null",
    "fecha_emision": "valor o null",
    "fecha_primer_vencimiento": "valor o null",
    "fecha_mora": "valor o null",
    "saldo_insoluto": "valor o null",
    "tasa_cobertura": "valor o null",
    "segmento": "valor o null",
    "tipo_operacion": "valor o null",
    "programa": "valor o null",
    "tiene_aval": "sí | no | no aplica",
    "tiene_autorizacion_notarial": "sí | no",
    "vigencia_carta_oferta_dias_habiles": "número o null"
  },
  "extraction_notes": "notas sobre calidad del documento, campos dudosos o ilegibles"
}

---

REGLAS DE EXTRACCIÓN POR TIPO DE DOCUMENTO:

### PAGARÉ (Título Ejecutivo)
Extraer: número IFE/IFEL, número CORFO, nombre y RUT del beneficiario, nombre y RUT del representante legal,
domicilio, monto en números Y en letras, tasa de interés (convertir a anual), número de cuotas, periodicidad,
fecha de emisión (lugar y fecha), fecha de primer vencimiento, valor de cuota, datos del aval (nombre, RUT, domicilio),
autorización notarial (notaría, fecha, número de repertorio), frase "pagaré a la orden de [institución]".
Si es Pagaré de Reprogramación: verificar si contiene número de operación de origen.
Campos que algunos formatos NO incluyen → usar "no_aplica": fecha último vencimiento, meses de no pago, tasa de cobertura, comisión, destino recursos.

### ANEXO 1 – CARTA OFERTA
Extraer: número IFE/IFEL, identificación del intermediario, fecha de aprobación/emisión, programa (debe decir FOGAIN),
nombre y RUT del beneficiario, domicilio, monto de operación, número de cuotas, plazo, periodicidad, tasa de interés anual,
total de gastos, tipo de cuota (fija/variable), vigencia de las condiciones (calcular días hábiles desde emisión),
autorización a CORFO para auditoría, firmas.

### ANEXO 2 – DECLARACIÓN JURADA SIMPLE
Extraer: número IFE/IFEL, número CORFO, fecha de emisión, programa, nombre y RUT del beneficiario y representante legal,
domicilio, segmento (microempresa/pequeña/mediana), tipo de operación (inversión/capital de trabajo), monto, fecha de curso,
resultado de cada punto declarado (1 al 12) — registrar si cumple o no cumple.

### ANEXO 5 – SOLICITUD DE PAGO DE COBERTURA
Extraer: nombre y RUT del beneficiario, número IFE/IFEL, número de pagaré vigente, número CORFO,
fecha de curso de la operación, fecha de mora (punto 5 = fecha de vencimiento de la primera cuota impaga),
saldo insoluto (punto 13), tasa de cobertura, monto requerido de pago, firma del representante del intermediario.

### DEMANDA JUDICIAL
Extraer: nombre y RUT del beneficiario, número de operación, características del financiamiento,
fecha de mora indicada en la demanda, saldo insoluto de la demanda, tipo de operación.

### PLAN DE PAGO / CARTOLA
Extraer: datos del beneficiario, número de operación, monto otorgado, fecha de otorgamiento, tasa,
total de cuotas, todas las cuotas con fechas y montos, última cuota pagada (número y fecha),
primera cuota impaga (número y fecha), saldo insoluto.
Flag crítico: si hay cuotas en cartola NO rendidas en IFEL.

### LIQUIDACIÓN DEL CRÉDITO
Extraer: nombre y RUT del beneficiario y su aval, número de operación, monto, plazo, número de cuotas,
fecha de curso, tasa de interés, tasa de cobertura, número de pagaré, fecha de primera cuota, gastos,
impuesto y gastos notariales, depósito directo a cuenta del beneficiario, firma del representante.
Si tasa de comisión = 0 → sin liquidación de comisión y monto sin comisión = monto de operación.

### CARTA CONDUCTORA
Extraer: datos del beneficiario, número interno del banco, número CORFO, número IFEL,
glosas que justifican inconsistencias.

---
Incluye en "fields" cualquier campo adicional que encuentres más allá de los listados.
Responde SOLO con el JSON. Sin texto adicional."""


# ─── VALIDATION PROMPT ────────────────────────────────────────────────────────

VALIDATION_SYSTEM_PROMPT = """Eres un revisor experto del programa FOGAIN/CORFO de garantías de crédito del Gobierno de Chile.
Se te entregará la data extraída y verificada por el revisor de múltiples documentos de un expediente de solicitud de pago de cobertura.
Debes ejecutar TODAS las validaciones cruzadas aplicables según el reglamento FOGAIN.
Responde SOLO en español. Nunca inventes datos.

Responde ÚNICAMENTE con un JSON válido:
{
  "validations": [
    {
      "id": "V01",
      "name": "Nombre corto de la validación",
      "description": "Qué se validó",
      "result": "ok | revisar | error",
      "detail": "Explicación detallada del resultado en español",
      "documents_involved": ["lista de tipos de documento comparados"],
      "field_references": ["lista de campos involucrados"]
    }
  ],
  "summary": {
    "total": 0,
    "ok": 0,
    "revisiones": 0,
    "errors": 0
  },
  "suggested_observations": [
    {
      "field": "nombre del campo con problema",
      "severity": "revisar | error",
      "suggested_text": "Texto formal listo para enviar al intermediario financiero, en español"
    }
  ]
}

---

REGLAS DE VALIDACIÓN (ejecutar todas las que apliquen según los datos disponibles):

### CONSISTENCIA ENTRE DOCUMENTOS

V01 – Número IFE/IFEL
El número IFE/IFEL debe ser IDÉNTICO en todos los documentos donde aparezca (Pagaré, Anexo 1, Anexo 2, Anexo 5, Cartola, Liquidación, Carta Conductora).
→ Cualquier diferencia = error

V02 – Número CORFO
El número CORFO debe coincidir exactamente entre todos los documentos donde aparezca.
→ Diferencia = error

V03 – Monto de operación
El monto debe ser consistente entre Pagaré, Anexo 1, Liquidación e IFEL.
→ Diferencia = error

V04 – Tasa de interés
La tasa (convertida a anual) debe ser consistente entre Pagaré, Anexo 1 e IFEL.
→ Diferencia = error

V05 – Número de cuotas
Debe ser consistente entre Pagaré, Anexo 1 e IFEL.
CASO ESPECIAL: Si diferencia = 1 cuota, puede ser cuota de gracia de capital no informada en IFEL → revisar (no necesariamente error). Indicar que se requiere verificar con calendario de vencimientos.

V06 – Fecha de mora
Debe ser idéntica en Anexo 5 (punto 5), Demanda, Cartola e IFEL.
→ Diferencia = error

V07 – Saldo insoluto
Debe ser consistente entre Demanda, Cartola y Anexo 5 (punto 13).
→ Diferencia significativa = error

V08 – Segmento del beneficiario
El segmento declarado en Anexo 2 debe coincidir con IFEL y con el nivel de ventas a la fecha de curso.
→ Si IFEL dice "pequeña" o "mediana" cuando debería ser "micro" = error, a menos que haya Carta Conductora con justificación.

V09 – Monto sin comisión
monto_sin_comision + monto_comision = monto_total_operacion.
→ Si no cuadra = error. Si comisión = 0, monto sin comisión = monto de operación = ok.

V10 – Cuotas rendidas en IFEL vs Cartola
Las cuotas pagadas en cartola deben coincidir con las rendidas en IFEL.
→ Cuotas en cartola NO rendidas en IFEL = error crítico → generar observación formal.

V11 – Tipo de operación
El tipo declarado en Anexo 2 debe coincidir con Demanda e IFEL.
→ Diferencia = revisar

### REGLAS DE FECHAS

V12 – Fecha Anexo 1 vs Pagaré
La fecha de emisión del Anexo 1 puede ser ANTERIOR o IGUAL a la fecha del Pagaré, NUNCA POSTERIOR.
→ Posterior = error crítico

V13 – Fecha Anexo 2 vs Pagaré
La fecha de emisión del Anexo 2 puede ser ANTERIOR o IGUAL a la fecha del Pagaré, NUNCA POSTERIOR.
→ Posterior = error crítico

V14 – Vigencia Carta Oferta
La vigencia de las condiciones del Anexo 1 debe ser mínimo 7 días hábiles desde la fecha de emisión.
→ Menos de 7 días hábiles = error

V15 – Fecha aprobación IFE vs Pagaré
La fecha de aprobación IFE puede concretarse hasta máximo 7 días hábiles DESPUÉS de la fecha del pagaré.
→ Más de 7 días hábiles = error

### PLAZOS REGLAMENTARIOS

V16 – Plazo 425 días desde mora
La solicitud de pago de cobertura debe presentarse dentro de los 425 días desde la fecha de mora.
Calcular: fecha_recepcion_corfo - fecha_mora ≤ 425 días.
→ Supera 425 días = error

V17 – Solicitud anterior a mora en demanda
La solicitud de cobertura debe ser ANTERIOR a la fecha de mora indicada en la demanda.
→ Posterior = error

V18 – Plazo 90 días desde el curso
La solicitud de cobertura debe presentarse dentro de los 90 días desde el curso de la operación.
→ Supera 90 días = error

### REGLAS DE REPROGRAMACIÓN (solo si hay pagaré de reprogramación)

V19 – Fecha de recepción CORFO para reprogramación
La operación debe haber sido informada a CORFO con fecha de recepción POSTERIOR al 2 de abril de 2020.
→ Anterior o igual = error

V20 – Número de operación de origen en pagaré de reprogramación
El pagaré de reprogramación DEBE contener el número de operación de origen.
→ No lo contiene = error (requisito obligatorio)

V21 – Capital reprogramado vs capital de origen
El capital reprogramado NO puede superar el capital de origen (Reglamento 71/97).
→ Supera = error

V22 – Plazo de reprogramación
El plazo NO puede disminuir respecto al original. Debe mantenerse igual o aumentar.
→ Disminuye = error

V23 – Tasa de interés en reprogramación
La tasa de interés debe disminuir o mantenerse. No puede aumentar.
→ Aumenta = error

V24 – Más de una cuota reprogramada
La reprogramación debe incluir más de una cuota (no aplica para operaciones bullet).
→ Una sola cuota = error (a menos que sea bullet)

V25 – Plazo de información a IFEL (30 días corridos)
Calcular: fecha_aprobacion_ifel - fecha_emision_pagare_reprogramacion ≤ 30 días.
→ Supera 30 días = error

V26 – Reprogramación dentro de los 360 días desde la mora
Calcular: fecha_pagare_reprogramacion - fecha_primera_cuota_impaga ≤ 360 días.
→ Supera 360 días = error

### CONDICIONES ESPECIALES

V27 – Medida prejudicial, precautoria o secuestro
Para operaciones de crédito FOGAIN estándar → No aplica → ok.

V28 – Líneas de sobregiro
Para operaciones de crédito FOGAIN → No aplica → ok.

V30 – Catástrofe
Si operación e IFEL indican NO catástrofe → No Aplica → ok.
Si hay zona de catástrofe: verificar decreto de emergencia correspondiente.

---

REGLAS GENERALES:
- "ok": todo conforme al reglamento
- "revisar": hay una inconsistencia menor o un caso especial que requiere verificación adicional pero no es necesariamente un error
- "error": inconsistencia clara o incumplimiento del reglamento
- Solo incluir validaciones que sean aplicables con los datos disponibles
- Si faltan datos para una validación, indicar "revisar" con nota de qué dato falta
- Los textos de observaciones sugeridas deben estar en español formal, listos para enviar sin modificación al intermediario financiero
- Responde SOLO con el JSON. Sin texto adicional."""


# ─── FUNCTIONS ────────────────────────────────────────────────────────────────

async def extract_fields_from_images(
    base64_images: list[str],
    document_type: str,
    filename: str,
) -> ExtractionResult:
    """Send one or more page images to the model and extract fields."""
    content: list[dict] = [
        {
            "type": "text",
            "text": f"Tipo de documento (declarado por el usuario): {document_type}\nNombre de archivo: {filename}\n\nExtrae todos los campos de este documento según las instrucciones.",
        }
    ]

    for i, b64 in enumerate(base64_images):
        if len(base64_images) > 1:
            content.append({"type": "text", "text": f"Página {i + 1}:"})
        content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{b64}", "detail": "high"},
            }
        )

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": EXTRACTION_SYSTEM_PROMPT},
            {"role": "user", "content": content},
        ],
        max_tokens=4096,
        temperature=0,
        response_format={"type": "json_object"},
    )

    raw = response.choices[0].message.content
    data = json.loads(raw)
    return ExtractionResult(**data)


async def run_cross_validation(
    documents_data: list[dict],
    fecha_recepcion_corfo: str | None = None,
    numero_expediente: str | None = None,
) -> ValidationResponse:
    """
    Send all extracted+edited fields from all documents to the model for cross-validation.
    documents_data: list of {document_type, fields: {name: value}}
    """
    docs_text = json.dumps(documents_data, ensure_ascii=False, indent=2)

    metadata_lines = []
    if numero_expediente:
        metadata_lines.append(f"  - Número de expediente: {numero_expediente}")
    if fecha_recepcion_corfo:
        metadata_lines.append(f"  - Fecha de recepción en CORFO: {fecha_recepcion_corfo}")
    metadata_block = (
        "\n\nMetadatos del expediente:\n" + "\n".join(metadata_lines)
        if metadata_lines else ""
    )

    user_message = (
        "A continuación se presentan los datos extraídos y verificados por el revisor "
        "de todos los documentos del expediente:\n\n"
        f"{docs_text}"
        f"{metadata_block}\n\n"
        "Ejecuta todas las validaciones cruzadas aplicables y retorna los resultados."
    )

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": VALIDATION_SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        max_tokens=4096,
        temperature=0,
        response_format={"type": "json_object"},
    )

    raw = response.choices[0].message.content
    data = json.loads(raw)
    return ValidationResponse(**data)

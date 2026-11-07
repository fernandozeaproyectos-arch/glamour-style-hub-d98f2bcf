export function modelSubmissionError(stage: "schema" | "upload" | "save", code: string) {
  if (["42703", "42P01", "PGRST204", "PGRST205"].includes(code))
    return {
      error:
        "El formulario necesita una actualización de la base de datos. Contacta a contacto@glamouryestilo.com e indica el código MODEL_SCHEMA.",
      code: "MODEL_SCHEMA",
    };
  if (stage === "upload")
    return {
      error:
        "No se pudo guardar uno de los archivos. Revisa su formato y tamaño. Si persiste, contacta a contacto@glamouryestilo.com e indica MODEL_UPLOAD.",
      code: "MODEL_UPLOAD",
    };
  return {
    error:
      "No se pudo guardar la solicitud. Conserva tus archivos y vuelve a intentarlo. Si persiste, indica MODEL_DATABASE a contacto@glamouryestilo.com.",
    code: "MODEL_DATABASE",
  };
}

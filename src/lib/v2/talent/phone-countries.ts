export const PHONE_COUNTRIES = [
  ["MX", "México", "+52"],
  ["AR", "Argentina", "+54"],
  ["BO", "Bolivia", "+591"],
  ["BR", "Brasil", "+55"],
  ["CL", "Chile", "+56"],
  ["CO", "Colombia", "+57"],
  ["CR", "Costa Rica", "+506"],
  ["CU", "Cuba", "+53"],
  ["EC", "Ecuador", "+593"],
  ["SV", "El Salvador", "+503"],
  ["GT", "Guatemala", "+502"],
  ["HN", "Honduras", "+504"],
  ["NI", "Nicaragua", "+505"],
  ["PA", "Panamá", "+507"],
  ["PY", "Paraguay", "+595"],
  ["PE", "Perú", "+51"],
  ["PR", "Puerto Rico", "+1"],
  ["DO", "República Dominicana", "+1"],
  ["UY", "Uruguay", "+598"],
  ["VE", "Venezuela", "+58"],
  ["BZ", "Belice", "+501"],
  ["HT", "Haití", "+509"],
  ["US", "Estados Unidos", "+1"],
  ["CA", "Canadá", "+1"],
  ["ES", "España", "+34"],
  ["FR", "Francia", "+33"],
  ["IT", "Italia", "+39"],
  ["GB", "Reino Unido", "+44"],
  ["DE", "Alemania", "+49"],
  ["PT", "Portugal", "+351"],
  ["AU", "Australia", "+61"],
  ["JP", "Japón", "+81"],
  ["KR", "Corea del Sur", "+82"],
  ["CN", "China", "+86"],
  ["IN", "India", "+91"],
  ["OTHER", "Otro país", ""],
] as const;
export function whatsappNumber(raw: string, country?: string, customCode?: string): string {
  const prefix = country
    ? country === "OTHER"
      ? customCode?.trim()
      : PHONE_COUNTRIES.find((c) => c[0] === country)?.[2]
    : undefined;
  let full = raw.trim();
  if (country) {
    if (!prefix || !/^\+[1-9]\d{0,2}$/.test(prefix))
      throw new Error("Selecciona el país del número de WhatsApp y su código válido.");
    if (!/^[\d\s().-]+$/.test(full))
      throw new Error(
        "Escribe solo el número de WhatsApp; el código se añade desde el selector de país.",
      );
    full = prefix + full.replace(/\D/g, "");
  }
  if (!/^\+[\d\s().-]+$/.test(full))
    throw new Error("Indica tu WhatsApp con código de país, por ejemplo +52 477 123 4567.");
  full = "+" + full.slice(1).replace(/\D/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(full))
    throw new Error("Revisa el número de WhatsApp y su código de país.");
  return full;
}
